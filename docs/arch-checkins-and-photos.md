# Squad — Check-ins and photos

The weekly check-in: up to three photos (front, side, back), an optional weight and note,
posted to a squad for one week.

> Related: [arch-squads-and-isolation.md](./arch-squads-and-isolation.md) (who can see it) ·
> [arch-notifications.md](./arch-notifications.md) (who hears about it) ·
> [arch-goals.md](./arch-goals.md) (goal photos, served through the same route)

---

## 1. The shape

```
take photo ─▶ edit on phone ─▶ compress on phone ─▶ POST /api/checkins/photos ─▶ R2 put ─▶ draft row + photo row
(in-app camera, (crop 3:4, turn,  (1600px JPEG, EXIF gone)
 or library)     emoji burned in)

tap Save ─▶ saveCheckIn ─▶ submitted_at set ─▶ squad can see it ─▶ push to the others
                        └─▶ "Also share to" squads: copy objects + rows into each
```

## 2. Where the data lives

| Concern | File |
| --- | --- |
| Week keys, editable window | `src/lib/dates.ts` (`weekKeyFor`, `EDITABLE_WEEKS`) |
| In-app camera | `src/components/ui/camera.tsx` |
| Editing (crop, zoom, turn, emoji) | `src/components/ui/image-editor.tsx`, `src/lib/client/edit-image.ts` |
| Compression | `src/lib/client/compress.ts` |
| Upload | `src/app/api/checkins/photos/route.ts`, `src/lib/checkins/write.ts` |
| Save / delete / react | `src/lib/checkins/actions.ts` |
| Feed, timeline (oldest first), squad progress | `src/lib/checkins/queries.ts` |
| Serving a photo | `src/app/api/photos/[id]/route.ts`, `signedGetUrl` in `src/lib/storage/r2.ts` |
| Pose outlines in the camera | `src/components/checkin/pose-guide.tsx` |
| Abandoned drafts | `src/lib/checkins/cleanup.ts`, `src/app/api/cron/cleanup/route.ts` |
| Screens | `src/components/checkin/`, `src/components/feed/`, `src/components/progress/` |

## 3. How it behaves

- **A week is keyed by its check-in Sunday, and a Sunday is only shown once it has arrived.**
  `weekKeyFor` returns the most recent Sunday, today included: on Wednesday 23 Sep the current
  week is Sun 20 Sep, and a check-in posted that day files under it. Sun 27 Sep appears in the
  week chips, the feed and the check-in form only from 27 Sep. The coming Sunday exists only as
  Home's countdown (`comingSunday`), which is also the end of the Mon–Sun week. Only the
  current week and the three before it can be created or edited.
- **The Squad feed swipes through weeks.** Swipe left for the Sunday before, right to come back,
  across the eight week chips (`WeekSwipe` in `src/components/feed/week-picker.tsx`). Swipes that
  start on the chips or inside the photo viewer are left to them.
- **Photos upload the moment they are picked**, so a slow connection is spent while you type the
  note. Until you save, the check-in is a draft that only you can see.
- **An abandoned draft is deleted after a week.** A daily job (03:00 IST, `/api/cron/cleanup`)
  deletes every unsaved check-in whose last upload is over 7 days old, photos first. So a photo
  taken and never posted doesn't sit in R2 for good. The job is not scoped to a squad; it only
  ever touches unsaved rows by age, and re-checks the age as it deletes, so a draft being
  uploaded to at 03:00 is left alone.
- **Uploads go through the server, not presigned PUTs.** The bucket needs no CORS rule, and the
  key is always chosen by the server inside your own prefix. The body limit is 4 MB (Vercel's is
  4.5 MB); the phone sends about 1 MB.
- **The server trusts the bytes, not the label.** `sniffImageType` accepts JPEG, PNG and WebP
  magic bytes only.
- **Tapping a pose opens the in-app camera, and its photos never reach the gallery.** `Camera`
  reads the live stream from `getUserMedia` and draws the shutter frame into a canvas, cropped to
  the 3:4 viewfinder; the JPEG lives only in memory until it uploads. It is not the OS camera
  (`<input capture>`), because on some Android camera apps that saves a copy to the gallery. A
  knee-up outline of the pose (`PoseGuide`: front standing, side in profile, back in a double-biceps flex) fills
  the viewfinder from head to knees, so everyone frames their photos the same way week to week.
  It is only a guide and is not in the photo. There is a
  self-timer (off, 3 s, 10 s) for setting the phone down, and a front/back flip that the phone
  remembers. The front camera saves mirrored, as the preview shows it. The camera is released on
  close, on capture and whenever the app goes to the background. If access is refused or there is
  no camera, it says so and offers the library; the library button is in the camera too.
  Cancelling the editor after a shot goes back to the camera to retake it.
- **Every photo opens in the editor first** (`ImageEditor`): drag and pinch to crop and
  zoom, turn it a quarter at a time, and drop emoji over anything — usually a face — you would
  rather the squad not see. Check-in photos crop to 3:4, so the three poses line up in Compare;
  profile pictures crop to a square behind a round guide. "Done" with no changes still crops.
- **An emoji cover is permanent, not a layer.** `renderEdit` draws the photo and the emoji into
  one canvas on the phone and uploads only that JPEG, so the uncovered original never reaches the
  server, R2 or anyone in the squad. Nothing can lift the emoji off later; to change it, pick the
  photo again. A library photo's unedited original stays in the phone's own gallery; a camera shot has no
  original anywhere.
- **Location never leaves the phone.** Compression redraws the photo on a canvas, which drops
  EXIF including GPS.
- **JPEG, not WebP**, because older iOS Safari silently produces PNG when asked for WebP.
- **Replacing a pose** writes the new row first and deletes the old object after, so a failure
  leaves an orphaned object rather than a broken photo.
- **Photos are served by a redirect to a link that lasts minutes.** `/api/photos/<id>` checks
  membership, then 302s to a signed R2 URL, so photo bytes come from R2 (free egress) and never
  count against Vercel's bandwidth. A signed URL works for anyone holding it, so it is kept
  short: the signature is floored to 5 minutes (the same photo gets the same URL for that long,
  so the phone reuses what it downloaded) and expires 10 minutes after that floor. A copied link
  is dead within 10 minutes. The redirect itself is cached for 4 minutes, always less than the
  URL has left. We tried streaming the bytes through the app instead, which makes a copied link
  worthless at once, and went back: it spends Vercel's free bandwidth on every photo view, and a
  squad-mate who wants to share a photo can screenshot it anyway.
- **The phone keeps R2's copy of a photo for 5 minutes, not a year.** The signed URL overrides
  the object's stored `Cache-Control` with `private, max-age=300`. Signing out's
  `Clear-Site-Data` only reaches the app's own origin, not R2's, so the short lifetime is what
  keeps a shared phone from serving old photos.
- **Deleting a check-in** (the button under Save, for one posted to the wrong week) removes its
  photos, weight, note and reactions for that week. Only the owner can delete it; nobody else in
  the squad can. Copies shared to other squads are listed with a tick each and deleted too unless
  unticked. The form clears and the sheet closes at once; if the server refuses, both come back
  with the reason. `deleteCheckIn` deletes the rows, then `purgeLater` removes the R2 objects
  after the response, like every other delete — nothing can reach an object once its row is
  gone, because photos leave only through `/api/photos/<id>`. A purge that still fails after
  three tries is logged and leaves an unreachable object behind.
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
