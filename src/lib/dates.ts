/**
 * Every date in Squad is a calendar date in IST, carried as a `YYYY-MM-DD` string.
 *
 * A check-in week is keyed by its check-in Sunday: the most recent Sunday, today included. A
 * Sunday only becomes a key once it has arrived, so on a Wednesday the current key is the
 * Sunday just gone, and posting mid-week files under it. The coming Sunday is only a countdown.
 *
 * Calendar strings are parsed and formatted as UTC on purpose: a date that never passes
 * through the viewer's zone cannot land on the wrong day either side of midnight.
 */
export const APP_TIMEZONE = "Asia/Kolkata";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

export function todayIST(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function hourIST(now: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: APP_TIMEZONE, hour: "2-digit", hourCycle: "h23" }).format(now),
  );
}

function toUTC(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

function fromUTC(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function isDateString(value: string): boolean {
  return DATE_RE.test(value) && fromUTC(toUTC(value)) === value;
}

export function addDays(date: string, days: number): string {
  return fromUTC(new Date(toUTC(date).getTime() + days * DAY_MS));
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(date: string): number {
  return toUTC(date).getUTCDay();
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUTC(to).getTime() - toUTC(from).getTime()) / DAY_MS);
}

/** The check-in week `date` falls in: the most recent Sunday, `date` itself on a Sunday. */
export function weekKeyFor(date: string): string {
  return addDays(date, -weekday(date));
}

/** The next check-in day: `date` itself on a Sunday, else the coming one. Also ends the training week. */
export function comingSunday(date: string): string {
  return addDays(date, (7 - weekday(date)) % 7);
}

export function isWeekKey(value: string): boolean {
  return isDateString(value) && weekday(value) === 0;
}

/** The current week's key first, then earlier weeks. */
export function recentWeekKeys(today: string, count: number): string[] {
  const current = weekKeyFor(today);
  return Array.from({ length: count }, (_, i) => addDays(current, -7 * i));
}

/** Monday…Sunday dates of the training week that ends on `sunday`. */
export function weekDates(sunday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(sunday, i - 6));
}

/**
 * How far back a check-in may be created or edited. Four chips, as in the mockup: this week
 * and the three before it. Older weeks are history, not something to backfill.
 */
export const EDITABLE_WEEKS = 4;

export function isEditableWeek(weekKey: string, today: string): boolean {
  return isWeekKey(weekKey) && recentWeekKeys(today, EDITABLE_WEEKS).includes(weekKey);
}

// Spelled out rather than Intl: ICU's en-IN/en-GB abbreviate September as "Sept", and the
// mockup reads "Sep" everywhere.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "21 Sep" */
export function formatDayMonth(date: string): string {
  const d = toUTC(date);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** "Sun" */
export function formatWeekday(date: string): string {
  return WEEKDAYS[weekday(date)];
}

/** "Sun, 28 Sep" */
export function formatFullDay(date: string): string {
  return `${formatWeekday(date)}, ${formatDayMonth(date)}`;
}

/** "21 Sep 2026" */
export function formatDayMonthYear(date: string): string {
  return `${formatDayMonth(date)} ${date.slice(0, 4)}`;
}

export function greetingFor(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
