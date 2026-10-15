import { describe, expect, it } from "vitest";
import { fnv1a, stableShuffle } from "@/lib/studio/shuffle";

/** The per-file copies this module replaced, kept here to pin identical orders. */
function previousHash(value: string, start = 2166136261) {
  let result = start;
  for (const char of value) result = Math.imul(result ^ char.charCodeAt(0), 16777619);
  return result >>> 0;
}

describe("shared Studio shuffling", () => {
  it("keeps the planner and deck hashes unchanged", () => {
    for (const key of ["", "closures", "2026-10-15:arrays", "check:2026-01-01:3"]) {
      expect(fnv1a(key)).toBe(previousHash(key));
      expect(fnv1a(key, 7 + 2166136261)).toBe(previousHash(key, 7 + 2166136261));
    }
  });

  it("is deterministic and never returns the source order", () => {
    for (let size = 2; size <= 9; size++) {
      const items = Array.from({ length: size }, (_, index) => index);
      for (const key of ["a:stepmatch", "b:reasonorder", "c:outputrebuild"]) {
        const order = stableShuffle(items, key);
        expect(order).toEqual(stableShuffle(items, key));
        expect([...order].sort((x, y) => x - y)).toEqual(items);
        expect(order).not.toEqual(items);
      }
    }
    expect(stableShuffle([1], "k")).toEqual([1]);
  });
});
