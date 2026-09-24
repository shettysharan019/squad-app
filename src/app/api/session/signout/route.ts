import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { signOut } from "@/auth";
import { db, schema } from "@/lib/db";
import { currentUser } from "@/lib/squads/access";

/**
 * Sign out, as a plain form POST rather than a server action so the answer is a real page
 * load the browser applies `Clear-Site-Data` to: every photo it cached is wiped from this
 * phone, so the next person to pick it up can't find them.
 *
 * `everywhere=1` also bumps `users.session_epoch`, which ends every other session of this
 * account on its next request — a lost phone included.
 */
export async function POST(req: Request) {
  // Only our own pages post here; a cross-site form must not be able to sign you out.
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return new NextResponse(null, { status: 403 });

  const form = await req.formData().catch(() => null);
  if (form?.get("everywhere") === "1") {
    const user = await currentUser();
    if (user) {
      await db()
        .update(schema.users)
        .set({ sessionEpoch: sql`${schema.users.sessionEpoch} + 1` })
        .where(eq(schema.users.id, user.id));
    }
  }

  await signOut({ redirect: false });
  return NextResponse.redirect(new URL("/", req.url), {
    status: 303,
    headers: { "Clear-Site-Data": '"cache"' },
  });
}
