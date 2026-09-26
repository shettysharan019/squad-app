import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { SquadScope } from "@/lib/squads/access";
import { purgeLater } from "@/lib/storage/purge";

/** Server-only writes for your own goal in one squad. Used by `/api/goals`. */

const mine = (scope: SquadScope) => and(eq(schema.goals.squadId, scope.squadId), eq(schema.goals.userId, scope.userId));

/**
 * Point your goal at a new object. The row is written first and the old object purged after
 * the response, so a failure in between leaves an orphan in R2 rather than a broken photo.
 * A fresh id comes with the new photo, so no cached redirect serves the old one.
 */
export async function setGoalPhoto(
  scope: SquadScope,
  key: string,
  contentType: string,
  bytes: number,
  caption: string | null,
): Promise<string> {
  const previous = await db().query.goals.findFirst({ columns: { r2Key: true }, where: mine(scope) });
  const [row] = await db()
    .insert(schema.goals)
    .values({ squadId: scope.squadId, userId: scope.userId, r2Key: key, contentType, bytes, caption })
    .onConflictDoUpdate({
      target: [schema.goals.squadId, schema.goals.userId],
      set: { id: sql`gen_random_uuid()`, r2Key: key, contentType, bytes, caption, updatedAt: sql`now()` },
    })
    .returning({ id: schema.goals.id });
  if (previous && previous.r2Key !== key) purgeLater({ keys: [previous.r2Key] });
  return row.id;
}

/** Change only the caption. Returns false when there is no goal to caption. */
export async function setGoalCaption(scope: SquadScope, caption: string | null): Promise<boolean> {
  const updated = await db()
    .update(schema.goals)
    .set({ caption, updatedAt: sql`now()` })
    .where(mine(scope))
    .returning({ id: schema.goals.id });
  return updated.length > 0;
}

/** Remove your goal: the row now, the object after the response. */
export async function removeGoal(scope: SquadScope): Promise<void> {
  const [row] = await db().delete(schema.goals).where(mine(scope)).returning({ key: schema.goals.r2Key });
  if (row) purgeLater({ keys: [row.key] });
}
