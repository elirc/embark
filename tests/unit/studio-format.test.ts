import { describe, expect, it } from "vitest";
import {
  formatDayKey,
  formatMonthKey,
  formatShortDayKey,
  plural,
  tagLabel,
} from "@/lib/studio/format";
import { RATING_LABELS, RECALL_LABELS } from "@/lib/studio/modes";

describe("Studio display helpers", () => {
  it("pluralises counts", () => {
    expect(plural(1, "mode")).toBe("1 mode");
    expect(plural(0, "mode")).toBe("0 modes");
    expect(plural(28800, "activity", "activities")).toBe("28,800 activities");
  });

  it("formats local date keys without a UTC shift", () => {
    expect(formatDayKey("2026-10-16")).toBe("Fri 16 Oct");
    expect(formatShortDayKey("2026-09-19")).toBe("19 Sep");
    expect(formatMonthKey("2026-10-01")).toBe("Oct");
    expect(formatDayKey("not a date")).toBe("not a date");
  });

  it("turns tag slugs into readable labels", () => {
    expect(tagLabel("sliding-window")).toBe("sliding window");
    expect(tagLabel("regular-expressions")).toBe("regular expressions");
    expect(tagLabel("min-max")).toBe("min/max");
    expect(tagLabel("dom")).toBe("DOM");
    expect(tagLabel("arrays")).toBe("arrays");
  });

  it("names ratings and recall grades once for every surface", () => {
    expect(Object.values(RATING_LABELS)).toEqual(["Keep", "Needs work", "Hide"]);
    expect(Object.values(RECALL_LABELS)).toEqual([
      "Need another look",
      "Almost there",
      "Recalled it",
    ]);
  });
});
