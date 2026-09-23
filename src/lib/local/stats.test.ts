import { describe, expect, it } from "vitest";
import { weekStats } from "./stats";
import { STARTER_SCHEDULE } from "./db";
import { weekDates } from "@/lib/dates";

const dates = weekDates("2026-09-27");

describe("weekStats", () => {
  it("counts finished workout days in the week against the plan", () => {
    const s = weekStats(
      dates,
      [
        { id: "a", date: "2026-09-21", templateId: "push", done: [], finishedAt: 1 },
        { id: "b", date: "2026-09-22", templateId: "pull", done: [], finishedAt: null },
        { id: "c", date: "2026-09-14", templateId: "legs", done: [], finishedAt: 1 },
      ],
      STARTER_SCHEDULE,
      [],
    );
    expect(s.workoutsDone).toBe(1);
    expect(s.workoutsPlanned).toBe(5);
  });

  it("shows nothing rather than zero when nothing was logged", () => {
    const s = weekStats(dates, [], STARTER_SCHEDULE, []);
    expect(s.sleepAvg).toBeNull();
    expect(s.nutritionAvg).toBeNull();
  });

  it("averages only the days that were logged", () => {
    const s = weekStats(dates, [], STARTER_SCHEDULE, [
      { date: "2026-09-21", sleepHours: 7, nutritionPct: 80 },
      { date: "2026-09-22", sleepHours: 8, nutritionPct: null },
    ]);
    expect(s.sleepAvg).toBe(7.5);
    expect(s.nutritionAvg).toBe(80);
  });
});
