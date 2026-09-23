"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { after } from "next/server";
import { and, asc, eq, ne } from "drizzle-orm";
import { customAlphabet } from "nanoid";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { ACTIVE_SQUAD_COOKIE, AccessError, isUuid, requireScope, requireUser, scopeFor } from "./access";
import { memberPrefix, squadPrefix } from "@/lib/storage/keys";
import { deletePrefix } from "@/lib/storage/r2";
import { sendToUsers } from "@/lib/push/send";

export type SquadActionResult = { ok: true } | { ok: false; error: string };

/** No 0/O or 1/I/L, so a code read aloud or typed from a screenshot survives. */
const makeCode = customAlphabet("ABCDEFGHJKMNPQRSTUVWXYZ23456789", 8);

const nameSchema = z.string().trim().min(2, "Give the squad a name.").max(40, "Keep the name under 40 characters.");

async function setActiveCookie(squadId: string) {
  (await cookies()).set(ACTIVE_SQUAD_COOKIE, squadId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function createSquad(_: unknown, form: FormData): Promise<SquadActionResult> {
  const parsed = nameSchema.safeParse(form.get("name"));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const user = await requireUser();

  const squadId = await db().transaction(async (tx) => {
    const [squad] = await tx
      .insert(schema.squads)
      .values({ name: parsed.data, inviteCode: makeCode(), ownerId: user.id })
      .returning({ id: schema.squads.id });
    await tx.insert(schema.squadMembers).values({ squadId: squad.id, userId: user.id, role: "owner" });
    return squad.id;
  });
  await setActiveCookie(squadId);
  redirect("/squad?welcome=1");
}

export async function joinSquad(_: unknown, form: FormData): Promise<SquadActionResult> {
  const code = String(form.get("code") ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (code.length !== 8) return { ok: false, error: "Invite codes are 8 letters and numbers." };
  const user = await requireUser();

  const squad = await db().query.squads.findFirst({ where: eq(schema.squads.inviteCode, code) });
  if (!squad) return { ok: false, error: "That code didn't match a squad. Ask for a fresh one." };

  // Already in: the code just takes you there.
  if (await scopeFor(user.id, squad.id)) {
    await setActiveCookie(squad.id);
    redirect("/home");
  }

  // The code only lets you ask. The owner decides; until then you see nothing but the name.
  const inserted = await db()
    .insert(schema.joinRequests)
    .values({ squadId: squad.id, userId: user.id })
    .onConflictDoNothing()
    .returning({ userId: schema.joinRequests.userId });
  if (inserted.length > 0) {
    after(() => sendToUsers([squad.ownerId], {
      title: `${firstName(user.name)} wants to join`,
      body: `They asked to join ${squad.name}. Let them in or decline from Home.`,
      url: "/home",
      tag: `join-${squad.id}-${user.id}`,
    }));
  }
  redirect(`/join/${code}`);
}

/** Owner only. Turns a request into a membership — from here they see every check-in. */
export async function approveJoinRequest(squadId: string, userId: string): Promise<SquadActionResult> {
  try {
    const user = await requireUser();
    const scope = await requireScope(user.id, squadId);
    if (scope.role !== "owner") throw new AccessError("Only the squad owner can let people in.");
    if (!isUuid(userId)) throw new AccessError("That request is gone.");
    const squad = await db().transaction(async (tx) => {
      const removed = await tx
        .delete(schema.joinRequests)
        .where(and(eq(schema.joinRequests.squadId, scope.squadId), eq(schema.joinRequests.userId, userId)))
        .returning({ userId: schema.joinRequests.userId });
      if (removed.length === 0) throw new AccessError("That request is gone — they may have cancelled it.");
      await tx.insert(schema.squadMembers).values({ squadId: scope.squadId, userId, role: "member" }).onConflictDoNothing();
      const [row] = await tx.select({ name: schema.squads.name }).from(schema.squads).where(eq(schema.squads.id, scope.squadId));
      return row;
    });
    after(() => sendToUsers([userId], {
      title: "You're in 🎉",
      body: `Welcome to ${squad.name}. Your first check-in is waiting.`,
      url: "/home",
      tag: `joined-${scope.squadId}`,
    }));
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Owner only. Quietly removes the request; they can ask again while they hold the code. */
export async function declineJoinRequest(squadId: string, userId: string): Promise<SquadActionResult> {
  try {
    const user = await requireUser();
    const scope = await requireScope(user.id, squadId);
    if (scope.role !== "owner") throw new AccessError("Only the squad owner can decline requests.");
    if (!isUuid(userId)) throw new AccessError("That request is gone.");
    await db()
      .delete(schema.joinRequests)
      .where(and(eq(schema.joinRequests.squadId, scope.squadId), eq(schema.joinRequests.userId, userId)));
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Withdraw your own request. */
export async function cancelJoinRequest(squadId: string): Promise<SquadActionResult> {
  try {
    const user = await requireUser();
    if (!isUuid(squadId)) throw new AccessError("That request is gone.");
    await db()
      .delete(schema.joinRequests)
      .where(and(eq(schema.joinRequests.squadId, squadId), eq(schema.joinRequests.userId, user.id)));
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function switchSquad(squadId: string): Promise<void> {
  const user = await requireUser();
  await requireScope(user.id, squadId);
  await setActiveCookie(squadId);
  revalidatePath("/", "layout");
}

/**
 * Leaving deletes everything you posted in that squad — photos from R2 first, then the
 * membership row, whose cascade removes your check-ins and reactions there. Your check-ins
 * in other squads are separate rows and objects and are not touched.
 *
 * The squad itself stays for everyone else. If the owner leaves, ownership passes to
 * `successorId` (or, if that person is gone, whoever joined longest ago) in the same
 * transaction. Only the last person out takes the squad with them — an empty squad has no
 * one left to see it.
 */
export async function leaveSquad(squadId: string, successorId?: string): Promise<SquadActionResult> {
  try {
    const user = await requireUser();
    const scope = await requireScope(user.id, squadId);
    const others = await db()
      .select({ userId: schema.squadMembers.userId })
      .from(schema.squadMembers)
      .where(and(eq(schema.squadMembers.squadId, scope.squadId), ne(schema.squadMembers.userId, user.id)))
      .orderBy(asc(schema.squadMembers.joinedAt));

    if (others.length === 0) {
      await deletePrefix(squadPrefix(scope.squadId));
      await db().delete(schema.squads).where(eq(schema.squads.id, scope.squadId));
    } else {
      const heir = others.find((m) => m.userId === successorId)?.userId ?? others[0].userId;
      await deletePrefix(memberPrefix(scope.squadId, user.id));
      await db().transaction(async (tx) => {
        if (scope.role === "owner") {
          const promoted = await tx
            .update(schema.squadMembers)
            .set({ role: "owner" })
            .where(and(eq(schema.squadMembers.squadId, scope.squadId), eq(schema.squadMembers.userId, heir)))
            .returning({ userId: schema.squadMembers.userId });
          if (promoted.length === 0) throw new AccessError("That person just left. Pick someone else to take over.");
          await tx.update(schema.squads).set({ ownerId: heir }).where(eq(schema.squads.id, scope.squadId));
        }
        await tx
          .delete(schema.squadMembers)
          .where(and(eq(schema.squadMembers.squadId, scope.squadId), eq(schema.squadMembers.userId, user.id)));
      });
    }
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removeMember(squadId: string, memberId: string): Promise<SquadActionResult> {
  try {
    const user = await requireUser();
    const scope = await requireScope(user.id, squadId);
    if (scope.role !== "owner") throw new AccessError("Only the squad owner can remove people.");
    if (!isUuid(memberId) || memberId === user.id) throw new AccessError("You can't remove yourself.");
    await deletePrefix(memberPrefix(scope.squadId, memberId));
    await db()
      .delete(schema.squadMembers)
      .where(and(eq(schema.squadMembers.squadId, scope.squadId), eq(schema.squadMembers.userId, memberId)));
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Deletes the squad, every check-in and reaction in it, and every photo under its prefix. */
export async function deleteSquad(squadId: string): Promise<SquadActionResult> {
  try {
    const user = await requireUser();
    const scope = await requireScope(user.id, squadId);
    if (scope.role !== "owner") throw new AccessError("Only the squad owner can delete it.");
    await deletePrefix(squadPrefix(scope.squadId));
    await db().delete(schema.squads).where(eq(schema.squads.id, scope.squadId));
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** A new code stops the old one working — for when a link was shared too widely. */
export async function regenerateInvite(squadId: string): Promise<SquadActionResult> {
  try {
    const user = await requireUser();
    const scope = await requireScope(user.id, squadId);
    if (scope.role !== "owner") throw new AccessError("Only the squad owner can change the invite code.");
    await db().update(schema.squads).set({ inviteCode: makeCode() }).where(eq(schema.squads.id, scope.squadId));
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function renameSquad(squadId: string, name: string): Promise<SquadActionResult> {
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    const user = await requireUser();
    const scope = await requireScope(user.id, squadId);
    if (scope.role !== "owner") throw new AccessError("Only the squad owner can rename it.");
    await db().update(schema.squads).set({ name: parsed.data }).where(eq(schema.squads.id, scope.squadId));
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

function firstName(name: string): string {
  return name.split(" ")[0] || name;
}

function failure(err: unknown): SquadActionResult {
  unstable_rethrow(err);
  if (err instanceof AccessError) return { ok: false, error: err.message };
  console.error(err);
  return { ok: false, error: "Something went wrong on our side. Try again in a moment." };
}
