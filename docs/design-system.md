# Squad — Design system

Clean, minimal, phone-first. Off-white canvas, near-black type and buttons, one soft mint
card for what matters now, and a single green used sparingly as the accent.

> Source of truth: [`design-assets/mockup.png`](../design-assets/mockup.png).
> Working checklist: `.claude/skills/design-consistency/SKILL.md`.

---

## 1. Tokens

Defined once in `src/app/globals.css` (`@theme`). Components use the names, never the values.

| Token | Value | Use |
| --- | --- | --- |
| `canvas` | `#F6F6F3` | Page background |
| `surface` | `#FFFFFF` | Cards, inputs, list rows |
| `surface-2` | `#EFF0EC` | Chips, photo slots, unselected tabs |
| `line` | `#E4E5E1` | Hairline borders |
| `ink` | `#121413` | Headings, body, **every primary button** |
| `ink-soft` | `#5E6360` | Secondary text, captions, labels (5.6:1 on canvas) |
| `muted` | `#9CA19D` | Placeholders and decoration only — **never text** |
| `brand` | `#3E9E5F` | Wordmark dot, + button, ticks, icon accents |
| `brand-deep` | `#2B7445` | Green text (links, "checked in") |
| `mint` | `#D9EFDD` | The "next check-in" card and positive highlights |
| `sage` / `sage-soft` / `charcoal` | `#466C5C` / `#AAB6A2` / `#22292A` | The logo's three figures; `sage` fills the "You" avatar |
| `danger` | `#B3261E` | Destructive actions and errors |

## Logo

`public/logo.svg` — three overlapping figures — is the only logo source. `SquadArt` renders it,
`src/app/icon.svg` is a copy of it for the browser tab, and `npm run icons` renders the app icons,
Apple touch icon and Android badge from it. Change the SVG, then run `npm run icons`.

Radii: `--radius-card` 1.25rem (cards, tiles, photo slots), `--radius-control` 1rem
(buttons, inputs, chips). Avatars are circles.

## 2. Type

One family: **Google Sans Flex** (`@fontsource-variable/google-sans-flex`), which carries the
mockup's geometric, friendly letterforms.

| Role | Size / weight | Example |
| --- | --- | --- |
| Wordmark | 34px / 700, tight tracking, green dot | squad. |
| Display | 28px / 700, leading 1.15 | Good morning, Sharan |
| Screen title | 28px / 700 | Weekly Check-in |
| Section | 17px / 600 | Your Squad |
| Body | 15px / 400 | Keep showing up |
| Caption | 12–13px / 400 `ink-soft` | Tile captions, timestamps |
| Big number | 34px / 700 `tabular-nums` | 5 days |

## 3. Components

All in `src/components/ui/`.

| Component | Pattern from the mockup |
| --- | --- |
| `Button` | `primary` = full-width ink pill 56px tall, white label, optional trailing arrow. `secondary` = white with line border. `ghost` = text only. |
| `IconButton` | 40px circle, transparent; requires `label` (becomes `aria-label`). |
| `Card` | `surface`, `--radius-card`, no shadow, 1px `line` border only on list rows. |
| `Avatar` | The person's uploaded picture (`src`, an `/api/avatars/…` URL), else initials in a 52px circle — `surface-2` for friends, `sage` for "You"; tick badge when checked in. |
| `SegmentedTabs` | Pill track in `surface-2`; active tab is an `ink` pill with white text. Also the week chips. |
| `SectionHeader` | Section title left, `ink-soft` action ("See all", "This week ›") right. |
| `StatTile` | `surface-2` tile, coloured icon, big value, caption. Rail scrolls horizontally with the next tile clipped. |
| `Sheet` | Bottom sheet over a dim backdrop; used for the squad switcher. |
| `ConfirmSheet` | A `Sheet` that asks before anything irreversible: what goes, what stays, then a full-width confirm and a Cancel. Destructive confirms are `bg-danger` (the one filled red button); actions that delete things for other people add `typeToConfirm`. Never `window.confirm`. |
| `PoseGuide` | Knee-up line outline of a pose (front standing; side in profile; back in a double-biceps flex with the feet apart, fists near the frame edges), zoomed so the frame ends just above the knees. In the camera at `white/70`, 2px; in an empty check-in slot at `muted`, 1.25px. |
| `Camera` | Full-screen `ink` camera, the same shell as `ImageEditor`: Close / title / self-timer bar, a rounded 3:4 viewfinder filled head-to-knee by the pose's `PoseGuide` outline at `white/70` with a faint dark shadow (so it reads on light walls), and Library · shutter · Flip across the bottom. The shutter turns into a square while the timer counts, and a tap cancels it. Refused access shows the reason and a white "Choose a photo" button. |
| `ImageEditor` | Full-screen `ink` editor opened after picking a photo: Cancel / title / Done bar, the crop frame with the rest dimmed, a zoom (or emoji size) slider, and Rotate · Emoji · Reset tools with icon over label. Selected emoji show a dashed white outline, not only a colour. |
| `GoalCard` | Top of Progress and a squad-mate's page: a `surface` row with a 3:4 goal thumbnail (tap for full screen), a green `Target` icon over "Your goal", the caption in 17px semibold, and a secondary Edit. With no goal, your own shows a dashed-border invitation with one secondary "Add goal photo"; a squad-mate's shows nothing. Edit opens a `Sheet` with the photo slot, caption field, an ink Save and a ghost-red Remove behind a `ConfirmSheet`. Home repeats it as a compact row under the countdown card — dashed when empty. |
| `TopBar` | Back chevron left, optional text action right ("Save"). |
| `ScreenTitle` | Screen heading and `ink-soft` subtitle, with an optional `action` top right. On Home, Progress, Squad and Profile that action is the squad switcher, so it sits in the same corner everywhere. |
| `EmptyState` | Icon, one sentence, one action. |

## 4. Layout

- Every screen sits in `AppFrame`: `max-w-md`, centred, 24px side padding, safe-area aware.
- `(app)` screens end above a fixed bottom nav (Home, Progress, **+**, Squad, Profile). The
  + is a 56px green circle that opens the weekly check-in; the active tab shows a filled icon, bold label and `aria-current`.
- `(flow)` screens (check-in, compare) have a `TopBar` and a sticky bottom CTA.
- Design at 360px first. Avatars become a horizontal rail; nothing else scrolls sideways.
- Lists of dates run oldest first, top to bottom — the story reads forward.

## 5. Motion

Short and quiet: 150–200ms fades and slides for sheets and tab changes. Everything is
disabled under `prefers-reduced-motion`.

## 6. Voice

Short, warm, gym-buddy direct — see the mockup copy. Never shame a missed week. Errors say
what to do next: "That photo didn't upload. Check your connection and tap it again."
