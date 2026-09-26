# Squad — Squads and isolation

A person can be in several squads. Nothing posted in one squad — a row, a photo, a
reaction — can be read from, or survive into, another. This is enforced three times over:
by the type system, by the schema, and by the storage layout.

> Related: [arch-checkins-and-photos.md](./arch-checkins-and-photos.md) · [arch-goals.md](./arch-goals.md) · [arch-overview.md](./arch-overview.md)

---

## 1. The shape

```
users ──< join_requests >── squads        (asked, not yet let in — grants nothing)
users ──< squad_members >── squads
              │  (squad_id, user_id)  ◀── composite FK, ON DELETE CASCADE
              ├──────────────▶ goals             PK (squad_id, user_id) — one per member per squad
              ▼
          check_ins (id, squad_id) ──< check_in_photos   FK (check_in_id, squad_id)
                                   ──< reactions         FK (check_in_id, squad_id)
                                                         FK (squad_id, user_id) → squad_members

R2:  squads/<squadId>/<userId>/<weekOf>/<pose>-<random>.jpg
     squads/<squadId>/<userId>/goal/goal-<random>.jpg
```

## 2. Where the rules live

| Layer | File | Guarantee |
| --- | --- | --- |
| Type | `src/lib/squads/access.ts` | Queries take a branded `SquadScope`, obtainable only from a membership check |
| Query | `src/lib/checkins/queries.ts`, `src/lib/goals/queries.ts` | Every query filters by `scope.squadId` |
| Schema | `src/lib/db/schema.ts` | Composite FKs make a cross-squad row impossible to insert |
| Storage | `src/lib/storage/keys.ts` | One prefix per squad and member; no object is shared by two squads |
| Read | `src/app/api/photos/[id]/route.ts` | Photo is served only if the viewer's own membership row joins |
| Entry | `src/lib/squads/actions.ts` (`joinSquad`, `approveJoinRequest`) | A code only creates a request; only the owner creates a membership |
| Proof | `scripts/verify-isolation.ts` | Tries each cross-squad insert against the real DB and expects refusal |

## 3. How it behaves

- **The active squad is a cookie, and only a preference.** `appContext()` re-checks it against
  membership on every request; a stale or forged id falls back to a squad you are in. Home,
  Progress, Squad and Profile each have the same switcher, the people icon at the top right
  (`SquadSwitcher`). Profile also has "Show this squad" inside each squad's card. Switching
  from any of them changes every screen. A `?squad=` deep link overrides the cookie on `/squad`,
  and the week picker adds one to the URL, so switching drops it. Otherwise the pick would not
  show until you left the page.
- **Deep links are checked too.** `?squad=` on `/squad` and `/checkin` (from notifications)
  applies only if `scopeFor` finds your membership.
- **Unknown and forbidden look the same.** Pages call `notFound()` and the photo route answers
  404, so a photo id from another squad cannot be told apart from one that doesn't exist.
- **Sharing a check-in to a second squad copies it.** New rows, new R2 objects under the other
  squad's prefix (`saveCheckIn` in `src/lib/checkins/actions.ts`). The two copies are
  independent: editing, deleting or leaving one never touches the other.
- **A squad-mate's page shows only this squad.** `/squad/member/[userId]` reads through the
  active scope, so someone you share two squads with shows only the active squad's history.
- **Leaving deletes what you posted there.** `leave` (`src/lib/squads/leave.ts`, used by the
  Leave button and by deleting your account) deletes the membership row; the composite FKs
  cascade your check-ins, photos, reactions and goal in that squad, and `squads/<squad>/<you>/` goes
  from R2 after the response (`purgeLater`). The squad itself carries on for everyone else.
  Removing a member (owner only) does the same for them. Deleting a squad deletes the squad row,
  then `squads/<squad>/`. On Profile the squad or member disappears as soon as you confirm; if
  the server refuses, it comes back and the sheet reopens with the reason.
- **Profile pictures are the one thing that crosses squads.** A picture belongs to the person,
  not a squad, so it lives in `user_avatars` (Postgres, ~20 KB, not R2) and shows in every squad
  they are in. `/api/avatars/<userId>` serves it only if the viewer is that person or shares a
  squad with them (`avatarForViewer` in `src/lib/avatars/queries.ts`), and answers 404 otherwise.
  It is deleted with the account, or from Profile ▸ Remove picture.
- **The owner can leave without deleting the squad.** They pick who takes over (default: whoever
  joined longest ago); `leaveSquad` promotes that member and moves `squads.owner_id` in the same
  transaction as the owner's membership delete, so a squad is never left without an owner. This
  replaced an earlier rule where the owner could only delete — which meant one person leaving
  took the squad away from everyone.
- **Only the last person out deletes the squad.** Leaving a squad with no one else in it deletes
  it outright, and the confirmation says so and asks for the squad's name.
- **Deleting for everyone is a separate, typed confirmation.** "Delete squad for everyone" asks for
  the squad's name and points to Leave as the gentler option.
- **Invite codes** are 8 characters without 0/O/1/I/L. "New code" invalidates the old one.
- **A code lets you ask, not join.** Anyone with the code sees the squad's name and size on
  `/join/<code>` and can ask to join; that writes a `join_requests` row and nothing else — no
  membership, so no `SquadScope` and no photos. Before this, a forwarded link let a stranger
  straight in to every body photo the squad had posted.
- **Only the owner lets people in.** Home shows the owner every request across the squads they
  own, with the person's name and email (names are easy to copy; emails are not). "Let in" asks
  first, since the new member sees past weeks too, then swaps the request for a membership in one
  transaction. "Decline" deletes the request quietly; the person can ask again while the code
  works, so a new code is the way to stop someone for good. The owner is whoever holds the
  role now — if the creator hands the squad over on leaving, the new owner gets the queue.
- **The person asking** sees "Request sent" on the invite page and "Waiting to get in" on
  `/welcome`, and can cancel. Requests go with the squad or the account (`ON DELETE CASCADE`).

## 4. Who can see what

| Data | Who can read it |
| --- | --- |
| Submitted check-in (photos, weight, note) | Members of that squad |
| Draft check-in (photos added, not yet saved) | Only you |
| Reactions | Members of that squad |
| Squad name and member count | Anyone holding the invite code |
| Your name and email, while you wait | The owner of the squad you asked to join |
| Profile picture | You, and anyone you share at least one squad with |

## 5. Extending it

A new squad-owned table must: carry `squad_id`; reference its parent with a composite
`(parent_id, squad_id)` FK and, if it has an author, `(squad_id, user_id) → squad_members`
with `ON DELETE CASCADE`; be read only through functions taking a `SquadScope`. Add a
refusal case for it to `scripts/verify-isolation.ts`.
