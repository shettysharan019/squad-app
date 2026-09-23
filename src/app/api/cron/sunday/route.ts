import { NextResponse } from "next/server";
import { and, eq, isNotNull } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { todayIST, weekday, weekKeyFor } from "@/lib/dates";
import { sendToUsers } from "@/lib/push/send";

/**
 * Sunday reminders, called by Vercel Cron (see `vercel.json`):
 *
 *   ?slot=morning  09:00 IST — everyone in a squad: "It's check-in day"
 *   ?slot=evening  19:00 IST — only people who haven't checked in, per squad, with the count
 *
 * Vercel sends `Authorization: Bearer $CRON_SECRET`. The IST weekday is re-checked here so a
 * manual or mistimed call on another day sends nothing.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  const today = todayIST();
  if (weekday(today) !== 0) return NextResponse.json({ skipped: "not Sunday in IST" });

  const slot = new URL(req.url).searchParams.get("slot");
  const week = weekKeyFor(today);

  const members = await db()
    .select({ userId: schema.squadMembers.userId, squadId: schema.squadMembers.squadId, squadName: schema.squads.name })
    .from(schema.squadMembers)
    .innerJoin(schema.squads, eq(schema.squads.id, schema.squadMembers.squadId));

  if (slot === "morning") {
    const everyone = [...new Set(members.map((m) => m.userId))];
    const sent = await sendToUsers(everyone, {
      title: "It's check-in Sunday 📸",
      body: "Same spot. Same light. A better you.",
      url: "/checkin",
      tag: `sunday-${week}`,
    });
    return NextResponse.json({ slot, sent });
  }

  if (slot === "evening") {
    const done = await db()
      .select({ userId: schema.checkIns.userId, squadId: schema.checkIns.squadId })
      .from(schema.checkIns)
      .where(and(eq(schema.checkIns.weekOf, week), isNotNull(schema.checkIns.submittedAt)));
    const doneSet = new Set(done.map((d) => `${d.squadId}:${d.userId}`));

    let sent = 0;
    const bySquad = Map.groupBy(members, (m) => m.squadId);
    for (const [squadId, list] of bySquad) {
      const checkedIn = list.filter((m) => doneSet.has(`${squadId}:${m.userId}`)).length;
      const waiting = list.filter((m) => !doneSet.has(`${squadId}:${m.userId}`)).map((m) => m.userId);
      if (waiting.length === 0) continue;
      sent += await sendToUsers(waiting, {
        title: `${list[0].squadName} is waiting on you`,
        body:
          checkedIn > 0
            ? `${checkedIn} of ${list.length} have checked in today. Your turn.`
            : "Nobody's checked in yet. Be the first.",
        url: `/checkin?squad=${squadId}`,
        tag: `sunday-evening-${squadId}-${week}`,
      });
    }
    return NextResponse.json({ slot, sent });
  }

  return NextResponse.json({ error: "slot must be morning or evening" }, { status: 400 });
}
