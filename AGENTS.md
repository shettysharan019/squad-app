<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Squad — invariants

Read `docs/arch-overview.md` first. Use the skills in `.claude/skills/` — `design-consistency`
before UI work, `document-change` before committing a capability, `commit-changes` before any commit.

1. **Squad data is read only through a `SquadScope`.** Get one from `appContext()`, `scopeFor()`
   or `requireScope()` in `src/lib/squads/access.ts`. Never query `check_ins`, `check_in_photos`,
   `reactions` or `goals` by a squad id that came straight from the request.
2. **Every squad-owned table carries `squad_id` and composite foreign keys** back to its parent and
   to `squad_members`, with `ON DELETE CASCADE`. Add a refusal case to `scripts/verify-isolation.ts`.
3. **R2 keys are `squads/<squadId>/<userId>/…`, chosen by the server.** No object is shared between
   squads; sharing copies. A delete removes the rows first, then the objects after the response
   with `purgeLater` (`src/lib/storage/purge.ts`), so the person never waits on R2.
4. **Photos — check-in and goal — reach the browser only via `/api/photos/<id>`.** Never render an R2 key or signed URL; the
   route checks membership, then redirects to a signed URL that dies within 10 minutes.
   Profile pictures reach it only via `/api/avatars/<userId>`, which checks the viewer shares a squad.
5. **Every date is IST through `src/lib/dates.ts`**; weeks are keyed by their Sunday as `YYYY-MM-DD`.
6. **Push payloads carry no photos or weights** — lock screens are public.
7. **Every request goes through `currentUser`**, which checks the account still exists and the
   session's epoch is current. Never trust `auth()` alone for anything past the proxy.
