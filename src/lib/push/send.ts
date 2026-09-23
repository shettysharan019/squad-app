import webpush from "web-push";
import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";

export type PushPayload = { title: string; body: string; url?: string; tag?: string };

let configured = false;

/** Push is optional: without VAPID keys every send is a no-op, so the app still works. */
function configure(): boolean {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT ?? "mailto:squad@example.com", pub, priv);
  configured = true;
  return true;
}

/**
 * Sends to every device each user has subscribed. A subscription the push service reports
 * as gone (404/410 — app deleted, permission revoked) is removed so it is not retried.
 * Failures never throw: a notification is a nudge, not part of the action that caused it.
 */
export async function sendToUsers(userIds: string[], payload: PushPayload): Promise<number> {
  if (userIds.length === 0 || !configure()) return 0;
  const subs = await db()
    .select()
    .from(schema.pushSubscriptions)
    .where(inArray(schema.pushSubscriptions.userId, [...new Set(userIds)]));

  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 12 },
        );
        sent++;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await db().delete(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.id, s.id));
        } else {
          console.error("push failed", status, (err as Error).message);
        }
      }
    }),
  );
  return sent;
}
