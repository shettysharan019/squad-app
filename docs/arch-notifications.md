# Squad — Notifications

Web Push nudges: a Sunday morning reminder, a Sunday evening reminder for anyone still
missing, and a ping when a squad-mate checks in or reacts to your check-in.

> Related: [arch-overview.md](./arch-overview.md) · [arch-checkins-and-photos.md](./arch-checkins-and-photos.md)

---

## 1. The shape

```
Profile ▸ Notifications ─▶ pushManager.subscribe(VAPID) ─▶ savePushSubscription ─▶ push_subscriptions

Vercel Cron ─▶ /api/cron/sunday?slot=morning  (Sun 09:00 IST) ─▶ everyone in a squad
            └▶ /api/cron/sunday?slot=evening  (Sun 19:00 IST) ─▶ per squad, members not yet checked in
saveCheckIn (first submit)  ─▶ after() ─▶ the rest of that squad
toggleReaction (add)        ─▶ after() ─▶ the check-in's owner
joinSquad (new request)     ─▶ after() ─▶ the squad's owner
approveJoinRequest          ─▶ after() ─▶ the person let in
                                   ▼
                         public/sw.js shows it; a tap opens the linked screen
```

## 2. Where the data lives

| Concern | File |
| --- | --- |
| Toggle and permission states | `src/components/pwa/notification-toggle.tsx` |
| Subscribe / unsubscribe / test | `src/lib/push/actions.ts` |
| Sending, pruning dead endpoints | `src/lib/push/send.ts` |
| Schedule | `vercel.json`, `src/app/api/cron/sunday/route.ts` |
| Display and click | `public/sw.js` |

## 3. How it behaves

- **Per device.** Each phone subscribes separately; one account can have several.
- **iPhone needs the Home Screen app** (iOS 16.4+). In a Safari tab the toggle explains this
  instead of offering a switch that cannot work.
- **Sending never blocks or fails an action.** Pushes run in `after()`, errors are logged, and an
  endpoint the push service reports gone (404/410) is deleted.
- **Messages carry no photos or weights** — only a name and a week. The lock screen is public.
- **The cron re-checks the IST weekday**, so a manual or mistimed call on another day sends nothing.
- **Without VAPID keys push is off** and every send is a no-op.

## 4. Testing it

| What | How |
| --- | --- |
| Device, keys, service worker | Profile ▸ Notifications, switch on. A "Notifications are on 🔔" push arrives within seconds; if not, the toggle says so. |
| Squad pings | With a second account in the same squad (another phone or browser profile), submit a check-in or react to one. The first account gets a push. |
| Sunday reminders | Vercel ▸ Project ▸ Settings ▸ Cron Jobs lists both jobs; each run's log shows `{ slot, sent }`. `sent` counts devices, not people. |

The cron sends nothing on any other day in IST, so pressing "Run" in Vercel on a weekday only
proves the endpoint and secret work (`{ skipped: "not Sunday in IST" }`). A real reminder can only
be checked on a Sunday — around 09:00 and 19:00 IST, within the hour on Hobby.

## 5. Extending it

Call `sendToUsers(userIds, { title, body, url, tag })` from a server action inside `after()`.
Give it a `tag` so a repeat replaces the earlier notification instead of stacking. Recipients
must come from a `SquadScope`-checked query. The one exception is a join request, which pings
the squad's owner on behalf of someone who is not yet a member; it carries only their first name.
