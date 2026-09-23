# Squad — On-device data

The workout plan, workout sessions, and daily sleep and nutrition logs live in IndexedDB on
the phone. They power the Workout screen and three of the four Weekly Progress tiles. The
server never receives them and the squad never sees them.

> Related: [arch-overview.md](./arch-overview.md)

---

## 1. The shape

```
squad-local-<userId>   (IndexedDB, via Dexie)
├── templates   Push Day, Pull Day, Leg Day … each with exercises
├── schedule    weekday (0 = Sun) → template or rest
├── sessions    one per workout started: date, ticked exercises, finishedAt
└── dailyLogs   date → sleep hours, nutrition %
```

## 2. Where the data lives

| Concern | File |
| --- | --- |
| Schema and starter plan | `src/lib/local/db.ts` |
| Per-account instance | `src/lib/local/provider.tsx` (`LocalDbProvider`, `useLocalDb`) |
| Tile numbers | `src/lib/local/stats.ts` (`weekStats`) |
| Workout screen | `src/components/workout/workout-plan.tsx` |
| Daily log sheet | `src/components/progress/daily-log-form.tsx` (from the + button) |

## 3. How it behaves

- **One database per Google account**, named by user id, so two people signing in on one phone
  keep separate plans.
- **A starter push / pull / legs split** is written on first open (Mon, Tue, Wed, Fri, Sat) and is
  fully editable in Library and This Week.
- **A workout counts once it is finished.** Ticking exercises starts a session; "Finish Workout"
  sets `finishedAt`, and only finished sessions count toward "Workouts x/y".
- **Empty is shown as "—".** Tiles never show a zero for a week with nothing logged.
- **Consistency is the exception** — it comes from submitted check-ins on the server.

## 4. Limits

- Clearing site data, or deleting the installed app, erases this data. There is no backup or sync.
- On iOS, an installed Home Screen app is exempt from Safari's seven-day storage eviction; a
  plain Safari tab is not.

## 5. Extending it

Add a table or index with a new `this.version(n).stores({...})` block in `LocalDB` — never edit
version 1 in place — and read it with `useLiveQuery` so the screen updates on its own.
