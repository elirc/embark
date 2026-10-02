/**
 * Calendar-day arithmetic on `YYYY-MM-DD` strings (SPEC 5.15: streaks and the activity grid
 * use the learner's local day). A day string is already local, so the arithmetic itself runs
 * in UTC, where every day has 24 hours and daylight-saving changes cannot shift a date.
 */

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/** True for a real calendar day in `YYYY-MM-DD` form (2026-02-30 is not one). */
export function isDay(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = DAY_RE.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function toUtcMs(day: string): number {
  const match = DAY_RE.exec(day);
  if (!match) throw new RangeError(`not a day: ${day}`);
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** The UTC calendar day of an instant. */
export function utcDay(at: number | Date = Date.now()): string {
  return new Date(at).toISOString().slice(0, 10);
}

/** `day` plus `n` days (negative to go back). */
export function addDays(day: string, n: number): string {
  return utcDay(toUtcMs(day) + n * DAY_MS);
}

/** Whole days from `a` to `b` (positive when `b` is later). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUtcMs(b) - toUtcMs(a)) / DAY_MS);
}

/** Every day from `from` to `to`, inclusive (empty when `to` is before `from`). */
export function dayRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) out.push(day);
  return out;
}

/** Day of the week, 0 = Sunday. */
export function weekday(day: string): number {
  return new Date(toUtcMs(day)).getUTCDay();
}

/**
 * Whether a client-computed local day is plausible for an instant: every time zone is within
 * a day of UTC (UTC-12 to UTC+14), so the local day of `at` is the UTC day before, of or after
 * it. The server trusts the learner's day only inside this window (SPEC 5.15 "local time zone").
 */
export function isPlausibleLocalDay(day: string, at: number): boolean {
  if (!isDay(day)) return false;
  return Math.abs(daysBetween(utcDay(at), day)) <= 1;
}
