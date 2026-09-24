import { NextResponse } from "next/server";
import { deleteStaleDrafts } from "@/lib/checkins/cleanup";

/**
 * Daily at 03:00 IST, called by Vercel Cron (see `vercel.json`): deletes check-in drafts
 * abandoned for over a week, photos included. Vercel sends `Authorization: Bearer $CRON_SECRET`.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  return NextResponse.json(await deleteStaleDrafts());
}
