# squad.

Weekly body check-ins with your friends. Every Sunday, same spot, same light: front, side and
back photos, an optional weight and a note — posted to your squad, who react and keep you honest.

It is a Progressive Web App: one Next.js codebase that installs on iPhone and Android straight
from the browser. No app store, no developer accounts, no cost.

| Welcome | Home | Check-in | Squad board | Progress |
| --- | --- | --- | --- | --- |
| ![Welcome screen: better together](docs/screenshots/welcome.webp) | ![Home: next check-in countdown and the squad's status](docs/screenshots/home.webp) | ![Weekly check-in: front, side and back photo guides](docs/screenshots/checkin.webp) | ![Squad board: each member's check-in for the week, with reactions](docs/screenshots/board.webp) | ![Progress: compare two check-ins side by side](docs/screenshots/progress.webp) |

Names and weights are blurred in these screenshots.

- Architecture: [`docs/arch-overview.md`](docs/arch-overview.md)
- Design system: [`docs/design-system.md`](docs/design-system.md)

## Run it locally

```bash
npm install
cp .env.example .env.local   # fill in — see below
npm run db:migrate           # create the tables in Neon
npm run dev                  # http://localhost:3000
```

`npm run verify` runs lint, typecheck, tests and a production build.
`npm run verify:isolation` proves against the real database that squads cannot see each other.

## One-time setup (all free tiers)

### 1. Neon

Create a project and put its **pooled** connection string in `DATABASE_URL`, then run
`npm run db:migrate`.

### 2. Google sign-in

1. [Google Cloud Console](https://console.cloud.google.com/) → new project → **APIs & Services → OAuth consent screen**:
   External, app name "squad.", your email. Scopes: the defaults (email, profile, openid).
2. **Audience**: either add each friend's Gmail as a **test user**, or press **Publish app** —
   with only the default scopes Google does not require verification.
3. **Credentials → Create OAuth client ID → Web application**. Authorised redirect URIs:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://<your-app>.vercel.app/api/auth/callback/google`
4. Copy the client ID and secret into `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`.
   `npx auth secret` generates `AUTH_SECRET`.

### 3. Cloudflare R2

1. Cloudflare dashboard → **R2** → create bucket `squad-app`. Leave public access **off**.
2. **R2 → Manage API tokens → Create token**: *Object Read & Write*, scoped to that bucket.
3. Fill `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`.

No CORS rule is needed — photos are uploaded through the app's own server.

### 4. Push notifications (optional)

`npx web-push generate-vapid-keys` → `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`.
Set `VAPID_SUBJECT` to `mailto:` plus your email. Without these, the app works and push is off.

### 5. Deploy to Vercel

Import the repo, add every variable from `.env.example` (plus a random `CRON_SECRET`) in
**Settings → Environment Variables**, and deploy. `vercel.json` pins functions to Singapore
(next to Neon) and schedules the two Sunday reminders and the daily clean-up of abandoned drafts.

## Sharing it with friends

Send them the Vercel URL, or create a squad and tap **Invite friends** to share a join link.
The link only lets them ask: you let each person in from Home, so a forwarded link lets nobody in.

- **iPhone**: open in **Safari** → Share → **Add to Home Screen**. Open it from the Home Screen,
  then turn on notifications in Profile (iOS 16.4+).
- **Android**: open in **Chrome** → ⋮ → **Install app**.

Want an actual APK for Android? Paste the URL into [PWABuilder](https://www.pwabuilder.com/),
choose **Android → Generate package**, and share the `.apk`. It wraps the same site, so every
deploy updates it too.

## Commands

| Command | Does |
| --- | --- |
| `npm run dev` | Local server |
| `npm run verify` | Lint + typecheck + tests + build |
| `npm run verify:isolation` | Cross-squad refusal checks (rolled back) |
| `npm run db:generate` | Migration from `src/lib/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run icons` | Re-render app icons |
