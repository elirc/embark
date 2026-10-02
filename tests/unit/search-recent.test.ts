import { describe, expect, it } from "vitest";
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
  MAX_RECENT,
} from "@/lib/search/recent";

describe("recent searches", () => {
  it("keeps the newest few, without repeats, and survives blocked storage", () => {
    clearRecentSearches();
    for (const q of ["a", "b", "A", "c", "d", "e", "f"]) addRecentSearch(q);
    expect(getRecentSearches()).toEqual(["f", "e", "d", "c", "A"].slice(0, MAX_RECENT));
    addRecentSearch("   ");
    expect(getRecentSearches()).toHaveLength(MAX_RECENT);
    const original = globalThis.localStorage;
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new Error("blocked");
      },
    });
    try {
      expect(getRecentSearches()).toEqual([]);
      expect(addRecentSearch("x")).toEqual(["x"]);
    } finally {
      Object.defineProperty(globalThis, "localStorage", { configurable: true, value: original });
    }
  });
});
