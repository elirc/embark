// @vitest-environment node
/**
 * Milestone 12 (performance): browser bundles get `zod` from lib/zod-browser.mjs (aliased in
 * next.config.ts), the classic API without locales, JSON Schema and the compiler. It must keep
 * every other export of the real package and behave the same, English messages included.
 */
import { describe, expect, it } from "vitest";
import * as real from "zod";
import * as browser from "@/lib/zod-browser.mjs";

const LEFT_OUT = [
  "ZodCompileAsyncError",
  "ZodCompileUnsupportedError",
  "compile",
  "core",
  "fromJSONSchema",
  "locales",
  "toJSONSchema",
  "withParser",
];

describe("lib/zod-browser.mjs", () => {
  it("exports everything zod does except the parts the browser never uses", () => {
    const missing = Object.keys(real).filter((k) => !(k in browser));
    expect(missing.sort()).toEqual([...LEFT_OUT].sort());
    expect(browser.z).toBe(browser);
    expect(browser.default).toBe(browser);
  });

  it("uses the same classes and English messages", () => {
    const z = browser.z as typeof real.z;
    expect(z.object).toBe(real.z.object);
    const result = z.object({ a: z.string() }).safeParse({ a: 1 });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Invalid input: expected string, received number");
  });
});
