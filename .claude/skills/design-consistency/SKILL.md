---
name: design-consistency
description: Visual and interaction rules for the Squad UI. Use whenever adding or changing a page, component or style — before writing markup, and again before committing UI work.
---

## Design consistency

`docs/design-system.md` is the full reference — tokens, type scale, component patterns,
voice. **Read it before writing markup.** The source of truth above it is
`design-assets/mockup.png` (onboarding, home, weekly check-in, workout plan). This skill is
the working checklist.

### Non-negotiables

1. **Tokens, never hex.** `bg-canvas`, `text-ink`, `text-ink-soft`, `border-line`,
   `bg-mint`, `bg-brand`. Tokens live in `src/app/globals.css` under `@theme`. The only
   hex outside it is the generated icon art in `scripts/generate-icons.ts`.
2. **Primary actions are ink, not green.** Every full-width call to action (Get Started,
   Save Check-in, Start Workout on light) is `bg-ink text-white`. Green (`brand`) is the
   wordmark dot, the + button, ticks and small accents. Green text uses `brand-deep`.
3. **`muted` is not a text colour.** It is placeholder and decoration only. Sentences,
   labels and captions use `ink-soft`.
4. **Copy lives in `src/lib/copy.ts`.** Data comes from Neon (squad) or IndexedDB (local).
5. **Never invent data to fill a slot.** No sample friends, no fake stats. A tile with no
   logs shows "—" and a hint to log; a squad with one member says so and offers the invite.
6. **Colour is never the only signal.** Checked-in avatars carry a tick badge; the active
   tab has `aria-current` and a filled icon plus bold label; done exercises get a tick.
7. **One phone column.** Every screen sits in `AppFrame` (max-w-md, centred) and respects
   `env(safe-area-inset-*)` — the app runs standalone on iPhones with a notch.

### The traps

- **`peer-checked:` only reaches siblings.** Indicators nested inside a `<label>` use
  `group` on the label and `group-has-checked:`.
- **The body is `overflow-x: clip`, never `hidden`** — `hidden` breaks `sticky` headers.
- **Reading the clock inside a component** trips `react-hooks/purity`. Server pages read
  `todayIST()` once and pass it down; client components read it in an event or effect.
- **Every date is IST through `src/lib/dates.ts`.** Check-in weeks are keyed by the Sunday
  date string (`YYYY-MM-DD`) — never a `Date` round-tripped through the viewer's zone.
- **Images are squad-scoped URLs.** Render photos only through `/api/photos/<id>`; never
  put an R2 key or a presigned URL into markup directly.

### Reach for what exists

`src/components/ui/`: `Button`, `IconButton`, `Card`, `Avatar`, `SegmentedTabs`,
`SectionHeader`, `Sheet`, `Wordmark`, `TopBar`, `StatTile`, `EmptyState`, `Field`.
Icons are `lucide-react` at `strokeWidth={1.75}`, 22px in bars, 18px inline.

Shells: `(app)/layout.tsx` has the bottom nav (Home, Progress, +, Squad, Profile).
Focused tasks (check-in, workout, compare) live in `(flow)/` with a `TopBar` and no nav.
Do not add a third.

### Before committing UI work

- [ ] Renders at 360px and 390px with **no horizontal scroll**
- [ ] Every colour is a token; no sentence is set in `muted`
- [ ] Primary CTAs are `bg-ink`; green is accent only
- [ ] Selected and status states carry shape or a word, not only colour
- [ ] Icon-only controls have `aria-label`; toggles have `aria-pressed`
- [ ] Active navigation has `aria-current` **and** a visual treatment beyond colour
- [ ] Empty, loading and error states exist, and errors say what to do next
- [ ] Dates go through `src/lib/dates.ts`
- [ ] Animations opt out under `prefers-reduced-motion`
- [ ] Changing numbers use `tabular-nums`
- [ ] `npm run lint` and `npm run typecheck` pass

### Voice

Short, warm, gym-buddy direct. The mockup sets it: "Keep showing up", "Same spot. Same
light. A better you.", "Discipline hits different with the squad." Never shame a missed
week — "No check-in yet this week" not "You missed it".

### When a change needs a new rule

Add it to `docs/design-system.md` in the same change, and use `document-change` for the
rest of the documentation.
