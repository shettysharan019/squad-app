# Squad — Check-ins and photos

The weekly check-in: up to three photos (front, side, back), an optional weight and note,
posted to a squad for one week.

> Related: [arch-squads-and-isolation.md](./arch-squads-and-isolation.md) (who can see it) ·
> [arch-notifications.md](./arch-notifications.md) (who hears about it)

---

## 1. The shape

```
pick photo ─▶ edit on phone ─▶ compress on phone ─▶ POST /api/checkins/photos ─▶ R2 put ─▶ draft row + photo row
  (each pose)   (crop 3:4, turn,  (1600px JPEG, EXIF gone)
                 emoji burned in)

tap Save ─▶ saveCheckIn ─▶ submitted_at set ─▶ squad can see it ─▶ push to the others
                        └─▶ "Also share to" squads: copy objects + rows into each
```

## 2. Where the data lives

| Concern | File |
| --- | --- |
| Week keys, editable window | `src/lib/dates.ts` (`weekKeyFor`, `EDITABLE_WEEKS`) |
| Editing (crop, zoom, turn, emoji) | `src/components/ui/image-editor.tsx`, `src/lib/client/edit-image.ts` |
| Compression | `src/lib/client/compress.ts` |
| Upload | `src/app/api/checkins/photos/route.ts`, `src/lib/checkins/write.ts` |
| Save / delete / react | `src/lib/checkins/actions.ts` |
| Feed, timeline (oldest first), squad progress | `src/lib/checkins/queries.ts` |
| Serving a photo | `src/app/api/photos/[id]/route.ts`, `signedGetUrl` in `src/lib/storage/r2.ts` |
| Screens | `src/components/checkin/`, `src/components/feed/`, `src/components/progress/` |

## 3. How it behaves

- **A week is keyed by its check-in Sunday, and a Sunday is only shown once it has arrived.**
  `weekKeyFor` returns the most recent Sunday, today included: on Wednesday 23 Sep the current
  week is Sun 20 Sep, and a check-in posted that day files under it. Sun 27 Sep appears in the
  week chips, the feed and the check-in form only from 27 Sep. The coming Sunday exists only as
  Home's countdown (`comingSunday`), which is also the end of the Mon–Sun workout week. Only the
  current week and the three before it can be created or edited.
- **The Squad feed swipes through weeks.** Swipe left for the Sunday before, right to come back,
  across the eight week chips (`WeekSwipe` in `src/components/feed/week-picker.tsx`). Swipes that
  start on the chips or inside the photo viewer are left to them.
- **Photos upload the moment they are picked**, so a slow connection is spent while you type the
  note. Until you save, the check-in is a draft that only you can see.
- **Uploads go through the server, not presigned PUTs.** The bucket needs no CORS rule, and the
  key is always chosen by the server inside your own prefix. The body limit is 4 MB (Vercel's is
  4.5 MB); the phone sends about 1 MB.
- **The server trusts the bytes, not the label.** `sniffImageType` accepts JPEG, PNG and WebP
  magic bytes only.
- **Every picked photo opens in the editor first** (`ImageEditor`): drag and pinch to crop and
  zoom, turn it a quarter at a time, and drop emoji over anything — usually a face — you would
  rather the squad not see. Check-in photos crop to 3:4, so the three poses line up in Compare;
  profile pictures crop to a square behind a round guide. "Done" with no changes still crops.
- **An emoji cover is permanent, not a layer.** `renderEdit` draws the photo and the emoji into
  one canvas on the phone and uploads only that JPEG, so the uncovered original never reaches the
  server, R2 or anyone in the squad. Nothing can lift the emoji off later; to change it, pick the
  photo again. The unedited file stays in the phone's own gallery only.
- **Location never leaves the phone.** Compression redraws the photo on a canvas, which drops
  EXIF including GPS.
- **JPEG, not WebP**, because older iOS Safari silently produces PNG when asked for WebP.
- **Replacing a pose** writes the new row first and deletes the old object after, so a failure
  leaves an orphaned object rather than a broken photo.
- **Photos are served by redirect.** `/api/photos/<id>` checks membership, then 302s to a signed
  R2 URL. The signature is floored to the hour so the browser can cache the image; it expires
  within two hours, so a copied link stops working soon after.
- **Deleting a check-in** (the button under Save, for one posted to the wrong week) removes its
  photos, weight, note and reactions for that week. Only the owner can delete it; nobody else in
  the squad can. Copies shared to other squads are listed with a tick each and deleted too unless
  unticked. `deleteCheckIn` deletes the R2 objects before the rows, like every other delete.
- **A squad-mate's history opens week by week.** On their page (from Home ▸ "Tap someone to see
  their progress" or the feed), each check-in opens its photos, weight and note, and a photo opens
  full screen in the same `PhotoViewer` the feed uses (`src/components/ui/photo-viewer.tsx`). It
  shows only what the squad could already see: their submitted check-ins in this squad, served
  through `/api/photos/<id>`. Your own rows open the check-in form instead, to edit.
- **Consistency** is the share of weeks since you joined in which you submitted; the current week
  counts only once you have checked in, so a Wednesday never lowers it.

## 4. Extending it

A new pose: add it to `photoPose` in the schema, generate a migration, and add it to `POSES` in
`checkin-form.tsx`. A new field on the check-in: add the column, accept it in `saveInput`, and
show it in `FeedCard` and `ProgressView`.
