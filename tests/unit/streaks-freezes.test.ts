/**
 * Streaks and freezes (SPEC 5.15), and the day arithmetic they rely on: month and year
 * boundaries, leap days, daylight-saving changes and the server's ±1 day trust window.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addDays,
  dayRange,
  daysBetween,
  isDay,
  isPlausibleLocalDay,
  utcDay,
  weekday,
} from "@/lib/progress/days";
import { localDay } from "@/lib/progress/local";
import {
  computeStreak,
  isStreakDay,
  MAX_FREEZES,
  streakFromActivity,
} from "@/lib/progress/streaks";

/** `n` consecutive days ending with `last`. */
const run = (last: string, n: number) => dayRange(addDays(last, -(n - 1)), last);

afterEach(() => {
  vi.useRealTimers();
});

describe("days", () => {
  it("adds days across month, year and leap-day boundaries", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(daysBetween("2026-02-27", "2026-03-02")).toBe(3);
    expect(daysBetween("2026-03-02", "2026-02-27")).toBe(-3);
    expect(dayRange("2026-12-30", "2027-01-02")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(dayRange("2026-01-02", "2026-01-01")).toEqual([]);
    expect(weekday("2026-10-04")).toBe(0); // a Sunday
  });

  it("is not shifted by daylight-saving changes (days are calendar strings)", () => {
    // Europe moves clocks back on 2026-10-25 and the US on 2026-11-01.
    expect(dayRange("2026-10-24", "2026-10-26")).toHaveLength(3);
    expect(addDays("2026-10-31", 2)).toBe("2026-11-02");
    expect(addDays("2026-03-28", 2)).toBe("2026-03-30");
  });

  it("validates days", () => {
    expect(isDay("2026-02-28")).toBe(true);
    expect(isDay("2026-02-30")).toBe(false);
    expect(isDay("2026-2-3")).toBe(false);
    expect(isDay(20260203)).toBe(false);
    expect(() => addDays("nope", 1)).toThrow(RangeError);
  });

  it("uses the learner's local calendar day, not UTC", () => {
    // 23:30 on 31 Dec local time is still 31 Dec, whatever UTC says.
    expect(localDay(new Date(2026, 11, 31, 23, 30))).toBe("2026-12-31");
    expect(localDay(new Date(2027, 0, 1, 0, 5))).toBe("2027-01-01");
    expect(utcDay(Date.UTC(2026, 11, 31, 23, 30))).toBe("2026-12-31");
  });

  it("trusts a client day only within one day of the UTC day of the event", () => {
    const at = Date.UTC(2026, 9, 2, 1, 0); // 01:00 UTC on 2 Oct
    expect(isPlausibleLocalDay("2026-10-02", at)).toBe(true);
    expect(isPlausibleLocalDay("2026-10-01", at)).toBe(true); // UTC-5: still 1 Oct
    expect(isPlausibleLocalDay("2026-10-03", at)).toBe(true); // UTC+14 at 23:00 on 2 Oct UTC
    expect(isPlausibleLocalDay("2026-10-04", at)).toBe(false);
    expect(isPlausibleLocalDay("2026-09-30", at)).toBe(false);
    expect(isPlausibleLocalDay("bad", at)).toBe(false);
  });
});

describe("streaks", () => {
  it("is zero with no activity and counts consecutive days", () => {
    expect(computeStreak([], "2026-03-10")).toMatchObject({ current: 0, longest: 0, freezes: 0 });
    const s = computeStreak(run("2026-03-10", 3), "2026-03-10");
    expect(s).toMatchObject({ current: 3, longest: 3, freezes: 0, activeToday: true });
  });

  it("does not break before today ends", () => {
    const s = computeStreak(run("2026-03-09", 4), "2026-03-10");
    expect(s).toMatchObject({ current: 4, activeToday: false });
  });

  it("breaks after a missed day without a freeze", () => {
    const days = [...run("2026-03-05", 3), "2026-03-07", "2026-03-08"];
    expect(computeStreak(days, "2026-03-08")).toMatchObject({ current: 2, longest: 3 });
  });

  it("earns a freeze every 7 days, at most two", () => {
    expect(computeStreak(run("2026-03-07", 7), "2026-03-07").freezes).toBe(1);
    expect(computeStreak(run("2026-03-14", 14), "2026-03-14").freezes).toBe(2);
    expect(computeStreak(run("2026-03-28", 28), "2026-03-28").freezes).toBe(MAX_FREEZES);
    expect(computeStreak(run("2026-03-06", 6), "2026-03-06").freezes).toBe(0);
  });

  it("uses a freeze for a missed day and keeps the streak", () => {
    // 7 days (1 freeze), miss 8 March, active 9 and 10 March.
    const days = [...run("2026-03-07", 7), "2026-03-09", "2026-03-10"];
    const s = computeStreak(days, "2026-03-10");
    expect(s).toMatchObject({ current: 9, freezes: 0, frozenDays: ["2026-03-08"] });
  });

  it("breaks when missed days outnumber freezes", () => {
    const days = [...run("2026-03-07", 7), "2026-03-10"];
    const s = computeStreak(days, "2026-03-10");
    expect(s).toMatchObject({ current: 1, longest: 7, freezes: 0, frozenDays: [] });
  });

  it("spends two freezes on two missed days across a month boundary", () => {
    // 14 days to 28 Feb 2026 (two freezes), miss 1 and 2 March, active on 3 March.
    const days = [...run("2026-02-28", 14), "2026-03-03"];
    const s = computeStreak(days, "2026-03-03");
    expect(s).toMatchObject({ current: 15, freezes: 0, frozenDays: ["2026-03-01", "2026-03-02"] });
    // A third missed day ends it.
    expect(computeStreak([...run("2026-02-28", 14), "2026-03-04"], "2026-03-04").current).toBe(1);
  });

  it("keeps a frozen streak alive over a year boundary while today is pending", () => {
    const days = run("2026-12-30", 7); // through 30 Dec, 1 freeze
    // 31 Dec missed (freeze used); 1 Jan is today and not yet active.
    const s = computeStreak(days, "2027-01-01");
    expect(s).toMatchObject({ current: 7, freezes: 0, frozenDays: ["2026-12-31"] });
  });

  it("ignores days after today (a client clock ahead) and duplicates", () => {
    const s = computeStreak(["2026-03-10", "2026-03-10", "2026-03-11"], "2026-03-10");
    expect(s.current).toBe(1);
  });

  it("counts a day when something was completed, not for minutes alone", () => {
    expect(isStreakDay({ xp: 0, items: 1 })).toBe(true);
    expect(isStreakDay({ xp: 30, items: 0 })).toBe(false);
    expect(isStreakDay({ xp: 10 })).toBe(true); // milestone 4 row: XP means a completion
    expect(isStreakDay({ xp: 0 })).toBe(false);
    const s = streakFromActivity(
      [
        { day: "2026-03-09", minutes: 30, xp: 0, items: 0 },
        { day: "2026-03-10", minutes: 2, xp: 10, items: 1 },
      ],
      "2026-03-10",
    );
    expect(s.current).toBe(1);
  });

  it("gives the same streak in any time zone for the same local days", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(Date.UTC(2026, 2, 10, 23, 30)));
    const days = run("2026-03-10", 5);
    expect(computeStreak(days, "2026-03-10").current).toBe(5);
    expect(computeStreak(days, "2026-03-11").current).toBe(5); // a learner already in tomorrow
  });
});
