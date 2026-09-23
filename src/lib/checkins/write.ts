import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { Pose } from "@/lib/db/schema";
import type { SquadScope } from "@/lib/squads/access";
import { deleteKeys } from "@/lib/storage/r2";

/** Server-only write helpers shared by the upload route and the check-in actions. */

export async function upsertDraft(scope: SquadScope, weekOf: string): Promise<string> {
  const [row] = await db()
    .insert(schema.checkIns)
    .values({ squadId: scope.squadId, userId: scope.userId, weekOf })
    .onConflictDoUpdate({
      target: [schema.checkIns.squadId, schema.checkIns.userId, schema.checkIns.weekOf],
      set: { updatedAt: sql`now()` },
    })
    .returning({ id: schema.checkIns.id });
  return row.id;
}

/**
 * Point a pose at a new object. The row is written first and the replaced object deleted
 * after, so a failure in between leaves an orphaned object in R2 rather than a broken photo.
 */
export async function setPhoto(
  scope: SquadScope,
  checkInId: string,
  pose: Pose,
  key: string,
  contentType: string,
  bytes: number,
): Promise<string> {
  const previous = await db().query.checkInPhotos.findFirst({
    where: and(
      eq(schema.checkInPhotos.checkInId, checkInId),
      eq(schema.checkInPhotos.squadId, scope.squadId),
      eq(schema.checkInPhotos.pose, pose),
    ),
  });
  const [row] = await db()
    .insert(schema.checkInPhotos)
    .values({ checkInId, squadId: scope.squadId, userId: scope.userId, pose, r2Key: key, contentType, bytes })
    .onConflictDoUpdate({
      target: [schema.checkInPhotos.checkInId, schema.checkInPhotos.pose],
      set: { r2Key: key, contentType, bytes, createdAt: sql`now()` },
    })
    .returning({ id: schema.checkInPhotos.id });
  if (previous && previous.r2Key !== key) await deleteKeys([previous.r2Key]);
  return row.id;
}
