"use server";

import { eq, and } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { requireUser } from "@/lib/squads/access";
import { sendToUsers } from "./send";

const subscriptionInput = z.object({
  endpoint: z.url(),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
});

export async function savePushSubscription(input: unknown): Promise<{ ok: boolean }> {
  const parsed = subscriptionInput.safeParse(input);
  if (!parsed.success) return { ok: false };
  const user = await requireUser();
  const { endpoint, keys } = parsed.data;
  // One device, one row. If a phone changes hands, the endpoint follows the new account.
  await db()
    .insert(schema.pushSubscriptions)
    .values({ userId: user.id, endpoint, p256dh: keys.p256dh, auth: keys.auth })
    .onConflictDoUpdate({
      target: schema.pushSubscriptions.endpoint,
      set: { userId: user.id, p256dh: keys.p256dh, auth: keys.auth },
    });
  return { ok: true };
}

export async function removePushSubscription(endpoint: string): Promise<{ ok: boolean }> {
  const user = await requireUser();
  await db()
    .delete(schema.pushSubscriptions)
    .where(and(eq(schema.pushSubscriptions.endpoint, endpoint), eq(schema.pushSubscriptions.userId, user.id)));
  return { ok: true };
}

export async function sendTestPush(): Promise<{ ok: boolean; sent: number }> {
  const user = await requireUser();
  const sent = await sendToUsers([user.id], {
    title: "Notifications are on 🔔",
    body: "You'll get a nudge on Sunday and when the squad checks in.",
    url: "/profile",
  });
  return { ok: sent > 0, sent };
}
