# Squad — Architecture overview

Squad is a private accountability app for a few friends: every Sunday each person posts
front / side / back photos, an optional weight and a note to their squad, and the squad
reacts. It is a Next.js Progressive Web App — installed from the browser on iPhone and
Android, with no app store.

> Related: [arch-squads-and-isolation.md](./arch-squads-and-isolation.md) (how squads are kept apart) ·
> [arch-checkins-and-photos.md](./arch-checkins-and-photos.md) (the weekly check-in) ·
> [arch-goals.md](./arch-goals.md) (goal photos) ·
> [arch-notifications.md](./arch-notifications.md) (push and Sunday reminders) ·
> [arch-accounts-and-sessions.md](./arch-accounts-and-sessions.md) (sign-out, sign out everywhere, delete account) ·
> [design-system.md](./design-system.md)

---

## 1. The shape

```
 phone (installed PWA)                         Vercel (sin1)                    storage
┌──────────────────────────┐   HTTPS   ┌───────────────────────────────┐
│ React UI                 │──────────▶│ proxy.ts  (JWT cookie check)  │
│ sw.js  (push only)       │           │ pages / server actions        │──▶ Neon Postgres (Singapore)
│                          │           │ /api/{checkins/photos,goals}  │      users, squads, check-ins, goals, avatars
│                          │◀── push ──│ /api/photos/[id]  (302 →)     │──▶ Cloudflare R2 (private bucket)
│                          │           │ /api/avatars/[userId] (bytes) │      squads/<squad>/<user>/…
└──────────────────────────┘           │ /api/cron/*  (Vercel Cron)    │
                                       └───────────────────────────────┘
```

## 2. Stack

| Concern | Choice | Why |
| --- | --- | --- |
| App | Next.js 16 (App Router), React 19, TypeScript | Same stack as Nebula; one codebase for iOS and Android |
| Styling | Tailwind CSS 4, tokens in `src/app/globals.css` | See `design-system.md` |
| Auth | Auth.js v5, Google only, JWT sessions | No passwords; nobody sees anything until they join a squad |
| Database | Neon Postgres + Drizzle ORM (WebSocket driver) | Transactions for squad creation; free tier |
| Photos | Cloudflare R2 via the S3 API | 10 GB free, no egress fees |
| Push | Web Push (VAPID) via `web-push` | iOS 16.4+ once installed, Android, desktop |
| Schedules | Vercel Cron | Two Sunday reminders and a daily draft clean-up, free on Hobby |
| Tests | Vitest, plus `scripts/verify-isolation.ts` against the real database | |

## 3. Directory map

| Path | Owns |
| --- | --- |
| `src/app/page.tsx` | Onboarding + Google sign-in |
| `src/lib/auth/actions.ts` | Switch Google account (forces Google's account chooser) — from Find your squad, Profile and invite links |
| `src/lib/auth/account.ts`, `src/app/api/session/signout/` | Delete account; sign out and sign out everywhere — see `arch-accounts-and-sessions.md` |
| `src/lib/auth/profile.ts` | Change your display name from Profile |
| `src/app/(app)/` | Home, Progress, Squad, Profile — the bottom-nav shell |
| `src/app/(flow)/` | Check-in — a focused screen with a back bar |
| `src/app/welcome`, `src/app/join/[code]` | Create / join a squad; invite links |
| `src/app/api/` | Auth, sign-out, photo and goal upload, photo read, profile pictures, Sunday reminders and draft clean-up crons |
| `src/lib/squads/access.ts` | **The gate**: `SquadScope`, `appContext`, `requireScope` |
| `src/lib/squads/actions.ts` | Create, ask to join, let in / decline, switch, leave, remove, delete, rename, new code |
| `src/lib/squads/requests.ts` | Join requests: the owner's queue, and the squads you are waiting on |
| `src/lib/checkins/` | Queries (`queries.ts`), writes (`write.ts`), actions (`actions.ts`) |
| `src/lib/goals/` | Goal photos: read (`goalFor`), the photo route's access check, set and remove — see `arch-goals.md` |
| `src/lib/avatars/` | Profile pictures: read access check, set, remove |
| `src/lib/client/` | On-phone photo work before upload: editing (crop, turn, emoji) and compression |
| `src/lib/storage/` | R2 client, key layout, image sniffing |
| `src/lib/push/` | Sending and subscription actions |
| `src/lib/dates.ts` | IST calendar and week keys — every date goes through here |
| `src/lib/db/` | Drizzle schema and migrations |
| `src/components/ui/` | Primitives from the design system |
| `public/sw.js` | Service worker (push + notification clicks) |
| `scripts/` | Icon generator, isolation check |

## 4. Environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon pooled connection string |
| `AUTH_SECRET` | Signs the session JWT |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Google OAuth client |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` | Photo storage |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web Push; optional — without them push is off |
| `CRON_SECRET` | Bearer token Vercel Cron sends to `/api/cron/sunday` and `/api/cron/cleanup` |

## 5. Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Local server |
| `npm run verify` | Lint, typecheck, unit tests, production build |
| `npm run verify:isolation` | Proves cross-squad rows are refused, inside a rolled-back transaction |
| `npm run db:generate` / `db:migrate` | New migration from `schema.ts` / apply it |
| `npm run icons` | Re-render the app icons |

## 6. Limits, honestly

- **One Google account per browser at a time.** "Switch account" sends you back through Google
  with its account chooser (`prompt=select_account`); without it Google silently reuses the
  account already signed in. Before you are in any squad, Profile is out of reach, so Find your
  squad shows who you are signed in as and offers both.
- **Your name is Google's until you change it.** The first sign-in copies it into `users.name`;
  later sign-ins refresh email and picture but leave the name, so an edit on Profile (pencil next
  to your name, 1–40 characters) sticks. Every squad you are in sees the same name.
- **Timezone is IST for everyone.** Weeks, "today" and reminders are Asia/Kolkata. A friend
  abroad still gets the 09:00 IST reminder.
- **No offline mode.** The service worker does not cache pages; opening the app offline shows
  the browser's offline page.
- **Vercel Hobby cron fires within the hour**, not on the minute.
- **You stay signed in for 30 days after you last opened the app.** "Sign out everywhere" on
  Profile ends every session at once, for a lost phone. Signing out also wipes the app's cache
  on this phone.
- **A copied photo link works for up to 10 minutes.** Photos are served by redirect to a signed
  R2 URL so they cost no Vercel bandwidth; the URL is kept short-lived instead. See `arch-accounts-and-sessions.md`.
- **iOS push needs the app on the Home Screen** (iOS 16.4+). In Safari tabs it cannot work.
