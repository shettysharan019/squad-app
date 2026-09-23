import { and, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/lib/db";

/** Versioned by upload time, so the browser can cache it for good and a new picture still shows. */
export const avatarUrl = (userId: string, updatedAt: Date | null) =>
  updatedAt ? `/api/avatars/${userId}?v=${updatedAt.getTime()}` : null;

export const MAX_AVATAR_BYTES = 300 * 1024;

export async function myAvatarUrl(userId: string): Promise<string | null> {
  const row = await db().query.userAvatars.findFirst({
    columns: { updatedAt: true },
    where: eq(schema.userAvatars.userId, userId),
  });
  return avatarUrl(userId, row?.updatedAt ?? null);
}

/**
 * For the avatar route. You see your own picture, and the picture of anyone you share at
 * least one squad with — the join on both membership rows is the access check.
 */
export async function avatarForViewer(userId: string, viewerId: string): Promise<{ bytes: Buffer; contentType: string } | null> {
  const select = { bytes: schema.userAvatars.bytes, contentType: schema.userAvatars.contentType };
  if (userId === viewerId) {
    const [row] = await db().select(select).from(schema.userAvatars).where(eq(schema.userAvatars.userId, userId)).limit(1);
    return row ?? null;
  }
  const theirs = alias(schema.squadMembers, "theirs");
  const mine = alias(schema.squadMembers, "mine");
  const [row] = await db()
    .select(select)
    .from(schema.userAvatars)
    .innerJoin(theirs, eq(theirs.userId, schema.userAvatars.userId))
    .innerJoin(mine, and(eq(mine.squadId, theirs.squadId), eq(mine.userId, viewerId)))
    .where(eq(schema.userAvatars.userId, userId))
    .limit(1);
  return row ?? null;
}

export async function setAvatar(userId: string, bytes: Uint8Array, contentType: string): Promise<Date> {
  const updatedAt = new Date();
  const data = { bytes: Buffer.from(bytes), contentType, updatedAt };
  await db()
    .insert(schema.userAvatars)
    .values({ userId, ...data })
    .onConflictDoUpdate({ target: schema.userAvatars.userId, set: data });
  return updatedAt;
}

export async function removeAvatar(userId: string): Promise<void> {
  await db().delete(schema.userAvatars).where(eq(schema.userAvatars.userId, userId));
}
