# Squad — Goals

A goal is one photo of what a member is working toward, with an optional caption: a physique
they want, or an older photo of themselves. It sits above their progress so every check-in is
measured against something, and the squad sees it so they can hold them to it.

> Related: [arch-checkins-and-photos.md](./arch-checkins-and-photos.md) (the same photo pipeline) ·
> [arch-squads-and-isolation.md](./arch-squads-and-isolation.md) (why a goal belongs to one squad)

---

## 1. The shape

```
pick from library ─▶ edit on phone ─▶ tap Save ─▶ compress ─▶ POST /api/goals ─▶ R2 put ─▶ upsert goals row
                     (crop 3:4, turn,              (1600px JPEG,                          (new id, old object
                      emoji burned in)              EXIF gone)                             purged after response)

squad_members (squad_id, user_id) ──1:0..1── goals   FK (squad_id, user_id), ON DELETE CASCADE

R2:  squads/<squadId>/<userId>/goal/goal-<random>.jpg
```

## 2. Where the data lives

| Concern | File |
| --- | --- |
| Table | `goals` in `src/lib/db/schema.ts`, migration `0004_goals.sql` |
| Key layout | `goalKey` in `src/lib/storage/keys.ts` |
| Set photo / caption, remove | `src/app/api/goals/route.ts`, `src/lib/goals/write.ts` |
| Read, and the photo route's access check | `src/lib/goals/queries.ts` (`goalFor`, `goalPhotoForViewer`) |
| Serving the photo | `src/app/api/photos/[id]/route.ts` — the same door as check-in photos |
| Card and editor sheet | `src/components/goals/goal-card.tsx` |
| Goal as a side in Compare | `src/components/progress/compare.tsx` |
| Screens | Progress (top), a squad-mate's page (top), Home (a row under the countdown) |

## 3. Who can see it

- **Everyone in the squad it was set in, and nobody else.** A goal is squad-owned like a
  check-in: it carries `squad_id`, its composite FK points at your membership row, and every
  read takes a `SquadScope`. `goalPhotoForViewer` joins the viewer's own membership in the goal's
  squad, so a goal id from another squad answers 404 like a photo that doesn't exist.
- **It is visible as soon as it is saved.** There is no draft state — the photo uploads on Save,
  not on pick, so nothing reaches R2 until you decide.
- **Each squad has its own goal.** Someone in two squads sets one in each; the editor names the
  squad when you are in more than one. Nothing is copied between squads.

## 4. How it behaves

- **One goal per member per squad.** The primary key is `(squad_id, user_id)`; saving again
  replaces it.
- **A new photo gets a new id.** `/api/photos/<id>` caches its redirect for four minutes, so
  reusing the id would show the old picture after a change. `setGoalPhoto` sets
  `id = gen_random_uuid()` on conflict, and the old object is purged after the response.
- **The caption is optional and short** (80 characters, `MAX_CAPTION`). Saving with no new photo
  changes only the caption; with no goal yet, the server asks for a photo first.
- **Compare offers "Goal" on either side.** The goal is the same photo for every pose; weight
  change shows only between two check-ins. With one check-in and a goal, Compare opens on
  check-in vs goal.
- **Removing it** (Edit ▸ Remove goal, confirmed) deletes the row, then the object after the
  response.
- **Leaving, being removed, deleting the squad or deleting the account take it with them.** The
  membership cascade removes the row, and the goal's key sits under `squads/<squad>/<you>/`, which
  those flows already purge. No extra clean-up exists or is needed.
- **No push is sent** when a goal is set or changed.

## 5. How to extend it

- **A target weight** would be a nullable `real` column on `goals`, set in the editor sheet and
  drawn as a line on `WeightChart`. Validate it with the same 20–400 kg range as a check-in.
- **Setting one goal in several squads** should copy the object per squad (the way
  `saveCheckIn` shares a check-in), never share one row or key.
- Any new column that holds something personal: say here who can see it and how it is deleted.
