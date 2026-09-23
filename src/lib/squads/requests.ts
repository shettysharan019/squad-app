import { and, asc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";

/**
 * Read models for join requests. The owner sees who is asking (name and email, so a
 * look-alike name can be told apart); the person asking sees only which squads they are
 * waiting on — the same name they saw on the invite page.
 */

export type JoinRequestView = { squadId: string; squadName: string; userId: string; name: string; email: string };

/** Requests waiting in every squad this user owns, oldest first. */
export async function requestsForOwner(userId: string): Promise<JoinRequestView[]> {
  const owned = db()
    .select({ id: schema.squadMembers.squadId })
    .from(schema.squadMembers)
    .where(and(eq(schema.squadMembers.userId, userId), eq(schema.squadMembers.role, "owner")));
  return db()
    .select({
      squadId: schema.joinRequests.squadId,
      squadName: schema.squads.name,
      userId: schema.joinRequests.userId,
      name: schema.users.name,
      email: schema.users.email,
    })
    .from(schema.joinRequests)
    .innerJoin(schema.squads, eq(schema.squads.id, schema.joinRequests.squadId))
    .innerJoin(schema.users, eq(schema.users.id, schema.joinRequests.userId))
    .where(inArray(schema.joinRequests.squadId, owned))
    .orderBy(asc(schema.joinRequests.createdAt));
}

/** Squads this user has asked to join and is still waiting on. */
export async function myPendingRequests(userId: string): Promise<{ squadId: string; squadName: string }[]> {
  return db()
    .select({ squadId: schema.joinRequests.squadId, squadName: schema.squads.name })
    .from(schema.joinRequests)
    .innerJoin(schema.squads, eq(schema.squads.id, schema.joinRequests.squadId))
    .where(eq(schema.joinRequests.userId, userId))
    .orderBy(asc(schema.joinRequests.createdAt));
}
