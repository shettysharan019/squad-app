# Squad — Accounts and sessions

How you stay signed in, how you get signed out (from one phone or all of them), and how an
account is deleted with everything in it. Body photos live on these phones, so a lost or
shared phone is the case this is built around.

> Related: [arch-squads-and-isolation.md](./arch-squads-and-isolation.md) (what leaving a squad deletes) ·
> [arch-checkins-and-photos.md](./arch-checkins-and-photos.md) (how photos are served and cached)

---

## 1. The shape

```
sign in (Google) ─▶ jwt callback upserts users row ─▶ cookie carries { uid, epoch = users.session_epoch }

every request ─▶ proxy.ts: is the JWT valid?            (no database)
             └─▶ currentUser(): row exists AND row.session_epoch == cookie epoch?   (else: signed out)

Sign out              ─POST─▶ /api/session/signout ─▶ clear cookie ─▶ 303 / + Clear-Site-Data: "cache"
Sign out everywhere   ─POST─▶ same, with everywhere=1 ─▶ session_epoch + 1 first
Delete account        ─action─▶ leave() every squad ─▶ delete users row ─▶ then POST sign out
                                 └─▶ after the response: purge each squad's photos from R2
```

## 2. Where the data lives

| Concern | File |
| --- | --- |
| Session length, what the cookie carries | `src/lib/auth/auth.config.ts`, `src/auth.ts` |
| The epoch check | `currentUser` in `src/lib/squads/access.ts` |
| Sign out, sign out everywhere | `src/app/api/session/signout/route.ts` |
| Delete account | `src/lib/auth/account.ts` |
| Leaving one squad (shared with delete) | `src/lib/squads/leave.ts` |
| Profile controls | `src/components/profile/account-actions.tsx` |

## 3. How it behaves

- **A session lasts 30 days since you last opened the app.** Auth.js re-issues the cookie at most
  once a day while you use it, so only a phone left unused for a month signs itself out.
- **A valid cookie is not enough.** `currentUser` also needs the user row to exist and its
  `session_epoch` to match the epoch stamped into the cookie at sign-in. Cookies from before the
  column existed count as epoch 0. Onboarding (`/`) uses the same check, so a stale cookie can't
  bounce between `/` and `/home`.
- **"Sign out everywhere" bumps the epoch.** Every existing session, this phone's included, fails
  the check on its next request. It is the answer to a lost phone. The JWT itself stays valid
  until it expires, but it opens nothing: `proxy.ts` only lets the request reach a page, and every
  page, action and route goes through `currentUser`.
- **Signing out wipes this phone's cache.** Both sign-outs are plain form POSTs, not server
  actions, so the answer is a real page load carrying `Clear-Site-Data: "cache"`, and the browser
  drops the app's cached pages and photo redirects. The photos themselves come from R2's origin,
  which the header can't reach, so they are only ever cached for 5 minutes (see
  [arch-checkins-and-photos.md](./arch-checkins-and-photos.md)). Local storage (only the camera's
  front/back choice) and the push subscription are left alone.
- **The sign-out route only takes same-origin posts** (`Sec-Fetch-Site`), so another site can't
  sign you out. It is reachable signed out, so a stale cookie can always be cleared.
- **Deleting an account leaves every squad the way Leave does:** ownership passes to whoever
  joined longest ago, and a squad with only you in it is deleted. Then the `users` row goes, and
  its cascade takes your profile picture, join requests and push subscriptions. Your photos go
  from R2 after the response (`purgeLater`), so the sign-out doesn't wait on them. It asks you to type "delete" first. If it fails partway, running it again
  finishes the job, because every step only deletes what is still there.
- **Deleted is deleted from the app, not from backups yet.** Neon keeps a restore history, so
  deleted rows can be restored until that window (set in the Neon console) passes. R2 has no
  versioning on this bucket, so a deleted photo is gone.

## 4. Extending it

Anything new that belongs to a person must go when the account does: give it
`user_id … REFERENCES users(id) ON DELETE CASCADE`, or delete it inside a squad's R2 prefix
through `leave`. Anything that should end sessions (a password change, if there ever is one)
bumps `session_epoch`.
