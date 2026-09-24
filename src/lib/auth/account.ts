"use server";

import { eq } from "drizzle-orm";
import { unstable_rethrow } from "next/navigation";
import { db, schema } from "@/lib/db";
import { AccessError, mySquads, requireUser, scopeFor } from "@/lib/squads/access";
import { leave } from "@/lib/squads/leave";
import { purgeLater } from "@/lib/storage/purge";

export type AccountActionResult = { ok: true } | { ok: false; error: string };

/**
 * Delete your account and everything in it. Each squad is left exactly as the Leave button
 * would — ownership handed to whoever joined longest ago, and a squad you are alone in deleted
 * outright. Then the user row goes, and its cascade takes your profile picture, pending join
 * requests and push subscriptions with it. Your photos go from R2 after the response.
 *
 * Your session dies with the row (`currentUser` finds no one). The page then posts to
 * `/api/session/signout` to clear the cookie and this phone's cached photos.
 */
export async function deleteAccount(): Promise<AccountActionResult> {
  const prefixes: string[] = [];
  try {
    const user = await requireUser();
    for (const squad of await mySquads(user.id)) {
      const scope = await scopeFor(user.id, squad.id);
      if (scope) prefixes.push(await leave(scope));
    }
    await db().delete(schema.users).where(eq(schema.users.id, user.id));
  } catch (err) {
    unstable_rethrow(err);
    // Squads already left are gone for good, so their photos go too.
    purgeLater({ prefixes });
    if (err instanceof AccessError) return { ok: false, error: err.message };
    console.error(err);
    return { ok: false, error: "Something went wrong partway through. Try again to finish deleting your account." };
  }
  purgeLater({ prefixes });
  return { ok: true };
}
