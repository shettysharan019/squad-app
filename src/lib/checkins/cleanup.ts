import { and, inArray, isNull, lt } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { deleteKeys } from "@/lib/storage/r2";

/** A draft nobody has touched for this long is abandoned. */
export const DRAFT_TTL_DAYS = 7;

/**
 * Delete abandoned drafts: check-ins never saved (`submitted_at` null) whose last photo upload
 * (`updated_at`) is over a week old. Their photos were uploaded the moment they were taken and
 * only their owner could ever see them — this makes sure they don't stay in R2 for good.
 *
 * A system job, not a request, so it is not scoped to a squad: it touches only unsaved rows
 * by age. Objects go first, then the rows, whose cascade removes the photo rows. The row delete
 * re-checks the age, so a draft someone uploads to mid-run is left alone.
 */
export async function deleteStaleDrafts(now = new Date()): Promise<{ drafts: number; photos: number }> {
  const cutoff = new Date(now.getTime() - DRAFT_TTL_DAYS * 24 * 60 * 60 * 1000);
  const stale = and(isNull(schema.checkIns.submittedAt), lt(schema.checkIns.updatedAt, cutoff));

  const drafts = await db().select({ id: schema.checkIns.id }).from(schema.checkIns).where(stale);
  if (drafts.length === 0) return { drafts: 0, photos: 0 };
  const ids = drafts.map((d) => d.id);

  const photos = await db()
    .select({ key: schema.checkInPhotos.r2Key })
    .from(schema.checkInPhotos)
    .where(inArray(schema.checkInPhotos.checkInId, ids));
  await deleteKeys(photos.map((p) => p.key));

  const deleted = await db()
    .delete(schema.checkIns)
    .where(and(inArray(schema.checkIns.id, ids), stale))
    .returning({ id: schema.checkIns.id });
  return { drafts: deleted.length, photos: photos.length };
}
