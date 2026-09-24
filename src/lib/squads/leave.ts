import { and, asc, eq, ne } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { memberPrefix, squadPrefix } from "@/lib/storage/keys";
import { deletePrefix } from "@/lib/storage/r2";
import { AccessError, type SquadScope } from "./access";

/**
 * Leave a squad, used by the Leave button and by deleting your account. It deletes everything
 * you posted in that squad — photos from R2 first, then the membership row, whose cascade
 * removes your check-ins and reactions there. Your check-ins in other squads are separate
 * rows and objects and are not touched.
 *
 * The squad itself stays for everyone else. If the owner leaves, ownership passes to
 * `successorId` (or, if that person is gone, whoever joined longest ago) in the same
 * transaction. Only the last person out takes the squad with them — an empty squad has no
 * one left to see it.
 */
export async function leave(scope: SquadScope, successorId?: string): Promise<void> {
  const others = await db()
    .select({ userId: schema.squadMembers.userId })
    .from(schema.squadMembers)
    .where(and(eq(schema.squadMembers.squadId, scope.squadId), ne(schema.squadMembers.userId, scope.userId)))
    .orderBy(asc(schema.squadMembers.joinedAt));

  if (others.length === 0) {
    await deletePrefix(squadPrefix(scope.squadId));
    await db().delete(schema.squads).where(eq(schema.squads.id, scope.squadId));
  } else {
    const heir = others.find((m) => m.userId === successorId)?.userId ?? others[0].userId;
    await deletePrefix(memberPrefix(scope.squadId, scope.userId));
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
        .where(and(eq(schema.squadMembers.squadId, scope.squadId), eq(schema.squadMembers.userId, scope.userId)));
    });
  }
}
