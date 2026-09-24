"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { after } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { AccessError, isUuid, requireScope, requireUser } from "@/lib/squads/access";
import { formatDayMonth, isEditableWeek, todayIST } from "@/lib/dates";
import { keyBelongsTo, photoKey } from "@/lib/storage/keys";
import { copyObject } from "@/lib/storage/r2";
import { purgeLater } from "@/lib/storage/purge";
import { sendToUsers } from "@/lib/push/send";
import { listMembers, REACTIONS } from "./queries";
import { setPhoto, upsertDraft } from "./write";

export type ActionResult = { ok: true } | { ok: false; error: string };

const saveInput = z.object({
  squadId: z.string().refine(isUuid),
  weekOf: z.string(),
  weightKg: z.number().min(20).max(400).nullable(),
  notes: z.string().trim().max(1000).nullable(),
  shareTo: z.array(z.string().refine(isUuid)).max(20),
});

/**
 * Submit (or update) your check-in for a week. Sharing to other squads copies each photo to
 * a new object under that squad's prefix and writes separate rows there — the squads never
 * share a row or an object, so each can be left or deleted without touching the other.
 */
export async function saveCheckIn(input: z.input<typeof saveInput>): Promise<ActionResult> {
  const parsed = saveInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Check the weight — it should be a number in kg." };
  const { squadId, weekOf, weightKg, notes, shareTo } = parsed.data;
  if (!isEditableWeek(weekOf, todayIST())) return { ok: false, error: "That week can't be edited any more." };

  try {
    const user = await requireUser();
    const scope = await requireScope(user.id, squadId);

    const source = await db().query.checkIns.findFirst({
      where: and(
        eq(schema.checkIns.squadId, scope.squadId),
        eq(schema.checkIns.userId, user.id),
        eq(schema.checkIns.weekOf, weekOf),
      ),
    });
    const photos = source
      ? await db().select().from(schema.checkInPhotos).where(eq(schema.checkInPhotos.checkInId, source.id))
      : [];
    if (!source || photos.length === 0) return { ok: false, error: "Add at least one photo first." };

    const extra = [...new Set(shareTo)].filter((id) => id !== squadId);
    const targets = [scope, ...(await Promise.all(extra.map((id) => requireScope(user.id, id))))];

    for (const target of targets) {
      const checkInId = target === scope ? source.id : await upsertDraft(target, weekOf);
      const [before] = await db()
        .select({ submittedAt: schema.checkIns.submittedAt })
        .from(schema.checkIns)
        .where(eq(schema.checkIns.id, checkInId));

      if (target !== scope) {
        for (const photo of photos) {
          if (!keyBelongsTo(photo.r2Key, scope.squadId, user.id)) throw new AccessError();
          const key = photoKey(target.squadId, user.id, weekOf, photo.pose, photo.contentType);
          await copyObject(photo.r2Key, key);
          await setPhoto(target, checkInId, photo.pose, key, photo.contentType, photo.bytes);
        }
      }

      await db()
        .update(schema.checkIns)
        .set({ weightKg, notes: notes || null, submittedAt: sql`coalesce(${schema.checkIns.submittedAt}, now())`, updatedAt: sql`now()` })
        .where(and(eq(schema.checkIns.id, checkInId), eq(schema.checkIns.squadId, target.squadId)));

      if (!before?.submittedAt) {
        const others = (await listMembers(target)).filter((m) => m.userId !== user.id).map((m) => m.userId);
        after(() => sendToUsers(others, {
          title: `${firstName(user.name)} checked in 📸`,
          body: `Week of ${formatDayMonth(weekOf)}. Go see the progress.`,
          url: `/squad?week=${weekOf}&squad=${target.squadId}`,
          tag: `checkin-${target.squadId}-${weekOf}`,
        }));
      }
    }
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removePhoto(photoId: string): Promise<ActionResult> {
  try {
    const user = await requireUser();
    if (!isUuid(photoId)) throw new AccessError();
    const photo = await db().query.checkInPhotos.findFirst({
      where: and(eq(schema.checkInPhotos.id, photoId), eq(schema.checkInPhotos.userId, user.id)),
    });
    if (!photo) throw new AccessError("That photo is already gone.");
    await requireScope(user.id, photo.squadId);
    await db().delete(schema.checkInPhotos).where(eq(schema.checkInPhotos.id, photo.id));
    purgeLater({ keys: [photo.r2Key] });
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Delete your check-in for a week, photos and reactions included — say it went on the wrong
 * week. `alsoFrom` names squads it was shared to that should lose their copy too; any other
 * squad keeps its own.
 */
export async function deleteCheckIn(squadId: string, weekOf: string, alsoFrom: string[] = []): Promise<ActionResult> {
  try {
    const user = await requireUser();
    const ids = [...new Set([squadId, ...alsoFrom])];
    if (ids.length > 21 || !ids.every(isUuid)) throw new AccessError();
    const scopes = await Promise.all(ids.map((id) => requireScope(user.id, id)));

    // Rows first (the cascade takes photos and reactions), objects after the response.
    const keys = await Promise.all(
      scopes.map(async (scope) => {
        const row = await db().query.checkIns.findFirst({
          where: and(
            eq(schema.checkIns.squadId, scope.squadId),
            eq(schema.checkIns.userId, user.id),
            eq(schema.checkIns.weekOf, weekOf),
          ),
        });
        if (!row) return [];
        const photos = await db()
          .select({ key: schema.checkInPhotos.r2Key })
          .from(schema.checkInPhotos)
          .where(and(eq(schema.checkInPhotos.checkInId, row.id), eq(schema.checkInPhotos.squadId, scope.squadId)));
        await db().delete(schema.checkIns).where(and(eq(schema.checkIns.id, row.id), eq(schema.checkIns.squadId, scope.squadId)));
        return photos.map((p) => p.key);
      }),
    );
    purgeLater({ keys: keys.flat() });
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function toggleReaction(checkInId: string, emoji: string): Promise<ActionResult> {
  if (!isUuid(checkInId) || !(REACTIONS as readonly string[]).includes(emoji)) {
    return { ok: false, error: "That reaction isn't available." };
  }
  try {
    const user = await requireUser();
    const checkIn = await db().query.checkIns.findFirst({ where: eq(schema.checkIns.id, checkInId) });
    if (!checkIn?.submittedAt) throw new AccessError();
    const scope = await requireScope(user.id, checkIn.squadId);

    const removed = await db()
      .delete(schema.reactions)
      .where(
        and(
          eq(schema.reactions.checkInId, checkIn.id),
          eq(schema.reactions.userId, user.id),
          eq(schema.reactions.emoji, emoji),
        ),
      )
      .returning();
    if (removed.length === 0) {
      await db().insert(schema.reactions).values({ checkInId: checkIn.id, squadId: scope.squadId, userId: user.id, emoji });
      if (checkIn.userId !== user.id) {
        after(() => sendToUsers([checkIn.userId], {
          title: `${firstName(user.name)} reacted ${emoji}`,
          body: `On your check-in for ${formatDayMonth(checkIn.weekOf)}.`,
          url: `/squad?week=${checkIn.weekOf}&squad=${scope.squadId}`,
          tag: `reaction-${checkIn.id}`,
        }));
      }
    }
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/squad");
  return { ok: true };
}

function firstName(name: string): string {
  return name.split(" ")[0] || name;
}

function failure(err: unknown): ActionResult {
  unstable_rethrow(err);
  if (err instanceof AccessError) return { ok: false, error: err.message };
  console.error(err);
  return { ok: false, error: "Something went wrong on our side. Try again in a moment." };
}
