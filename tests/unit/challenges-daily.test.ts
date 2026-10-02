// @vitest-environment node
import { describe, expect, it } from "vitest";
import { dailyChallengeId, seededHash } from "@/lib/challenges/daily";

const IDS = Array.from({ length: 15 }, (_, i) => `challenge-${String(i + 1).padStart(2, "0")}`);

/** Every local day of a year, YYYY-MM-DD. */
function daysOf(year: number): string[] {
  const days: string[] = [];
  for (
    let d = new Date(Date.UTC(year, 0, 1));
    d.getUTCFullYear() === year;
    d.setUTCDate(d.getUTCDate() + 1)
  ) {
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

describe("daily challenge", () => {
  it("is deterministic for a date", () => {
    expect(dailyChallengeId(IDS, "2026-10-02")).toBe(dailyChallengeId(IDS, "2026-10-02"));
    expect(seededHash("2026-10-02")).toBe(seededHash("2026-10-02"));
  });

  it("does not depend on the order or duplicates of the ids", () => {
    const shuffled = [...IDS].reverse();
    for (const day of ["2026-01-01", "2026-06-15", "2027-03-09"]) {
      expect(dailyChallengeId(shuffled, day)).toBe(dailyChallengeId(IDS, day));
      expect(dailyChallengeId([...IDS, ...IDS], day)).toBe(dailyChallengeId(IDS, day));
    }
  });

  it("always picks one of the ids, and nothing from an empty list", () => {
    for (const day of daysOf(2026)) expect(IDS).toContain(dailyChallengeId(IDS, day));
    expect(dailyChallengeId([], "2026-10-02")).toBeUndefined();
    expect(dailyChallengeId(["only"], "2026-10-02")).toBe("only");
  });

  it("spreads a year evenly over the challenges", () => {
    const counts = new Map<string, number>();
    for (const day of daysOf(2026)) {
      const id = dailyChallengeId(IDS, day)!;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    // 365 days over 15 challenges is about 24 each.
    expect(counts.size).toBe(IDS.length);
    for (const n of counts.values()) {
      expect(n).toBeGreaterThanOrEqual(10);
      expect(n).toBeLessThanOrEqual(40);
    }
  });

  it("changes from day to day most of the time", () => {
    const days = daysOf(2026);
    let repeats = 0;
    for (let i = 1; i < days.length; i++) {
      if (dailyChallengeId(IDS, days[i]!) === dailyChallengeId(IDS, days[i - 1]!)) repeats++;
    }
    expect(repeats).toBeLessThan(days.length / 8);
  });

  it("rejects a date that is not YYYY-MM-DD", () => {
    expect(() => dailyChallengeId(IDS, "2/10/2026")).toThrow(RangeError);
  });
});
