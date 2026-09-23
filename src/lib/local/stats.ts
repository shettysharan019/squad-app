import type { DailyLog, ScheduleDay, Session } from "./db";

export type WeekStats = {
  workoutsDone: number;
  workoutsPlanned: number;
  nutritionAvg: number | null;
  sleepAvg: number | null;
};

/** Pure so it can be tested: the tiles' numbers from one week's local rows. */
export function weekStats(dates: string[], sessions: Session[], schedule: ScheduleDay[], logs: DailyLog[]): WeekStats {
  const inWeek = new Set(dates);
  const finishedDays = new Set(sessions.filter((s) => s.finishedAt && inWeek.has(s.date)).map((s) => s.date));
  const weekLogs = logs.filter((l) => inWeek.has(l.date));
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return {
    workoutsDone: finishedDays.size,
    workoutsPlanned: schedule.filter((d) => d.templateId).length,
    nutritionAvg: avg(weekLogs.flatMap((l) => (l.nutritionPct == null ? [] : [l.nutritionPct]))),
    sleepAvg: avg(weekLogs.flatMap((l) => (l.sleepHours == null ? [] : [l.sleepHours]))),
  };
}
