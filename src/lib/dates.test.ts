import { describe, expect, it } from "vitest";
import { addDays, comingSunday, daysBetween, isEditableWeek, isWeekKey, recentWeekKeys, todayIST, weekDates, weekKeyFor, formatFullDay } from "./dates";

describe("dates", () => {
  it("reads today in IST, not UTC", () => {
    // 20:00 UTC on Sat 26 Sep is already Sun 27 Sep 01:30 in IST.
    expect(todayIST(new Date("2026-09-26T20:00:00Z"))).toBe("2026-09-27");
  });

  it("keys a week by the Sunday that has already arrived", () => {
    expect(weekKeyFor("2026-09-23")).toBe("2026-09-20"); // Wednesday: last Sunday, not the coming one
    expect(weekKeyFor("2026-09-26")).toBe("2026-09-20"); // Saturday
    expect(weekKeyFor("2026-09-27")).toBe("2026-09-27"); // Sunday itself
    expect(weekKeyFor("2026-09-28")).toBe("2026-09-27"); // Monday
  });

  it("counts down to the coming Sunday", () => {
    expect(comingSunday("2026-09-23")).toBe("2026-09-27");
    expect(comingSunday("2026-09-27")).toBe("2026-09-27");
    expect(comingSunday("2026-09-28")).toBe("2026-10-04");
  });

  it("lists this week then earlier weeks", () => {
    expect(recentWeekKeys("2026-09-23", 4)).toEqual(["2026-09-20", "2026-09-13", "2026-09-06", "2026-08-30"]);
  });

  it("allows editing only the recent weeks", () => {
    expect(isEditableWeek("2026-08-30", "2026-09-23")).toBe(true);
    expect(isEditableWeek("2026-08-23", "2026-09-23")).toBe(false);
    expect(isEditableWeek("2026-09-27", "2026-09-23")).toBe(false); // not here yet
    expect(isEditableWeek("2026-09-26", "2026-09-23")).toBe(false); // not a Sunday
  });

  it("validates week keys strictly", () => {
    expect(isWeekKey("2026-09-27")).toBe(true);
    expect(isWeekKey("2026-02-30")).toBe(false);
    expect(isWeekKey("27-09-2026")).toBe(false);
  });

  it("spans Monday to Sunday", () => {
    expect(weekDates("2026-09-27")).toEqual(["2026-09-21", "2026-09-22", "2026-09-23", "2026-09-24", "2026-09-25", "2026-09-26", "2026-09-27"]);
  });

  it("does date arithmetic across month ends", () => {
    expect(addDays("2026-09-28", 7)).toBe("2026-10-05");
    expect(daysBetween("2026-09-23", "2026-09-27")).toBe(4);
  });

  it("formats like the mockup", () => {
    expect(formatFullDay("2026-09-27")).toBe("Sun, 27 Sep");
  });
});
