"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireUser } from "@/lib/squads/access";

export type ProfileActionResult = { ok: true } | { ok: false; error: string };

const nameSchema = z
  .string()
  .trim()
  .transform((s) => s.replace(/\s+/g, " "))
  .pipe(z.string().min(1, "Add a name so the squad knows it's you.").max(40, "Keep your name under 40 characters."));

/**
 * Your name as the squad sees it. It starts as your Google name; once changed here it stays —
 * signing in again does not overwrite it (see `src/auth.ts`).
 */
export async function renameMe(name: string): Promise<ProfileActionResult> {
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  try {
    const user = await requireUser();
    await db().update(schema.users).set({ name: parsed.data }).where(eq(schema.users.id, user.id));
  } catch (err) {
    unstable_rethrow(err);
    console.error(err);
    return { ok: false, error: "Couldn't save your name. Try again in a moment." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
