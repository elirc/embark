// @vitest-environment node
/** Content and results cross `page.evaluate` encoded, so values JSON cannot carry survive. */
import { describe, expect, it } from "vitest";
import { decode, encode } from "@/lib/content/transport";

describe("transport", () => {
  it("round-trips values JSON loses", () => {
    const payload = {
      expected: [NaN, -0, Infinity, undefined, null, 10n],
      map: new Map([["a", new Set([1, 2])]]),
      when: new Date("2024-05-06T07:08:09.000Z"),
      pattern: /a+/gi,
      long: "x".repeat(50_000),
      deep: { a: { b: { c: { d: { e: { f: { g: { h: { i: { j: 1 } } } } } } } } } },
      list: Array.from({ length: 500 }, (_, i) => i),
    };
    const back = decode<typeof payload>(JSON.parse(JSON.stringify(encode(payload))));
    expect(back.expected[0]).toBeNaN();
    expect(Object.is(back.expected[1], -0)).toBe(true);
    expect(back.expected.slice(2)).toEqual([Infinity, undefined, null, 10n]);
    expect(back.map.get("a")).toEqual(new Set([1, 2]));
    expect(back.when.toISOString()).toBe("2024-05-06T07:08:09.000Z");
    expect(back.pattern.flags).toBe("gi");
    expect(back.long).toHaveLength(50_000);
    expect(back.deep.a.b.c.d.e.f.g.h.i.j).toBe(1);
    expect(back.list).toHaveLength(500);
  });
});
