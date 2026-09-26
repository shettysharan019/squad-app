import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { SquadScope } from "@/lib/squads/access";
import { photoUrl } from "@/lib/checkins/queries";

/**
 * Goal photos — what a member is working toward. Like check-ins, a goal belongs to one squad
 * and every read takes a `SquadScope`, so a goal set in another squad never comes back.
 */

export type GoalView = { id: string; url: string; caption: string | null };

export const MAX_CAPTION = 80;

/** A member's goal in this squad, or null if they haven't set one here. */
export async function goalFor(scope: SquadScope, memberId: string): Promise<GoalView | null> {
  const row = await db().query.goals.findFirst({
    columns: { id: true, caption: true },
    where: and(eq(schema.goals.squadId, scope.squadId), eq(schema.goals.userId, memberId)),
  });
  return row ? { id: row.id, url: photoUrl(row.id), caption: row.caption } : null;
}

/**
 * For the photo route, which only has an id. The inner join on the viewer's own membership row
 * in the goal's squad is the access check: no membership there, no row.
 */
export async function goalPhotoForViewer(goalId: string, viewerId: string): Promise<{ key: string } | null> {
  const [row] = await db()
    .select({ key: schema.goals.r2Key })
    .from(schema.goals)
    .innerJoin(
      schema.squadMembers,
      and(eq(schema.squadMembers.squadId, schema.goals.squadId), eq(schema.squadMembers.userId, viewerId)),
    )
    .where(eq(schema.goals.id, goalId))
    .limit(1);
  return row ?? null;
}
