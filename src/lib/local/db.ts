import Dexie, { type EntityTable } from "dexie";

/**
 * Data that never leaves the phone: the workout plan, workout sessions, and daily sleep /
 * nutrition logs. It feeds the Weekly Progress tiles and the Workout screen. The squad sees
 * none of it — only check-ins go to the server.
 *
 * One database per signed-in account (`squad-local-<userId>`), so two people sharing a
 * phone never see each other's plan.
 */
export type Exercise = { id: string; name: string; sets: number; reps: string };

export type Template = {
  id: string;
  name: string;
  focus: string;
  minutes: number;
  exercises: Exercise[];
  order: number;
};

/** 0 = Sunday … 6 = Saturday, matching `weekday()` in `src/lib/dates.ts`. */
export type ScheduleDay = { weekday: number; templateId: string | null };

export type Session = {
  id: string;
  date: string;
  templateId: string;
  done: string[];
  finishedAt: number | null;
};

export type DailyLog = { date: string; sleepHours: number | null; nutritionPct: number | null };

export class LocalDB extends Dexie {
  templates!: EntityTable<Template, "id">;
  schedule!: EntityTable<ScheduleDay, "weekday">;
  sessions!: EntityTable<Session, "id">;
  dailyLogs!: EntityTable<DailyLog, "date">;

  constructor(userId: string) {
    super(`squad-local-${userId}`);
    this.version(1).stores({
      templates: "id, order",
      schedule: "weekday",
      sessions: "id, date",
      dailyLogs: "date",
    });
    this.on("populate", (tx) => {
      tx.table("templates").bulkAdd(STARTER_TEMPLATES);
      tx.table("schedule").bulkAdd(STARTER_SCHEDULE);
    });
  }
}

export const newId = () => crypto.randomUUID();

const ex = (name: string, sets: number, reps: string): Exercise => ({ id: newId(), name, sets, reps });

/** A starter push/pull/legs split, clearly labelled as a starting point and fully editable. */
export const STARTER_TEMPLATES: Template[] = [
  {
    id: "push",
    name: "Push Day",
    focus: "Chest • Shoulders • Triceps",
    minutes: 45,
    order: 0,
    exercises: [
      ex("Bench Press", 4, "8–10"),
      ex("Incline Dumbbell Press", 4, "8–10"),
      ex("Shoulder Press", 3, "8–12"),
      ex("Lateral Raises", 3, "12–15"),
      ex("Tricep Pushdown", 3, "12–15"),
      ex("Overhead Tricep Extension", 3, "12–15"),
    ],
  },
  {
    id: "pull",
    name: "Pull Day",
    focus: "Back • Biceps",
    minutes: 45,
    order: 1,
    exercises: [
      ex("Pull-ups", 4, "6–10"),
      ex("Barbell Row", 4, "8–10"),
      ex("Lat Pulldown", 3, "10–12"),
      ex("Face Pulls", 3, "12–15"),
      ex("Barbell Curl", 3, "10–12"),
      ex("Hammer Curl", 3, "12–15"),
    ],
  },
  {
    id: "legs",
    name: "Leg Day",
    focus: "Quads • Hamstrings • Glutes",
    minutes: 50,
    order: 2,
    exercises: [
      ex("Back Squat", 4, "6–8"),
      ex("Romanian Deadlift", 4, "8–10"),
      ex("Leg Press", 3, "10–12"),
      ex("Walking Lunges", 3, "12 each"),
      ex("Leg Curl", 3, "12–15"),
      ex("Calf Raises", 4, "12–15"),
    ],
  },
];

export const STARTER_SCHEDULE: ScheduleDay[] = [
  { weekday: 1, templateId: "push" },
  { weekday: 2, templateId: "pull" },
  { weekday: 3, templateId: "legs" },
  { weekday: 4, templateId: null },
  { weekday: 5, templateId: "push" },
  { weekday: 6, templateId: "pull" },
  { weekday: 0, templateId: null },
];
