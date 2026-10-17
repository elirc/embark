/**
 * Review pass: UTF-8 text that was decoded as Windows-1252 and saved again ("mojibake") reached
 * the UI ("Step 1 of 17 Â· Introduction", "Checkingâ€¦"). No source file under app/, components/
 * or lib/ may contain the telltale sequences.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..");
const DIRS = ["app", "components", "lib"];
// "Â" before a Latin-1 symbol (· … ©), "â€" (the lead of a mangled curly quote, dash or
// ellipsis), "â" before a C1 control character or a dash (a mangled "●").
const MOJIBAKE = /Â[ -¿]|â€|â[\u0080-\u009f]|â—/;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(tsx?|css|mjs)$/.test(name) ? [path] : [];
  });
}

describe("source text encoding", () => {
  it("has no double-encoded UTF-8 in app, components or lib", () => {
    const offenders: string[] = [];
    for (const dir of DIRS) {
      for (const file of sources(join(ROOT, dir))) {
        readFileSync(file, "utf8")
          .split("\n")
          .forEach((line, i) => {
            if (MOJIBAKE.test(line)) offenders.push(`${relative(ROOT, file)}:${i + 1}`);
          });
      }
    }
    expect(offenders).toEqual([]);
  });

  it("catches the sequences it is meant to", () => {
    expect(MOJIBAKE.test("Step 1 Â· Intro")).toBe(true);
    expect(MOJIBAKE.test("Checkingâ€¦")).toBe(true);
    expect(MOJIBAKE.test("â—\u008f")).toBe(true);
    expect(MOJIBAKE.test("Step 1 · Intro, Checking…, ●, “quotes” — dash")).toBe(false);
  });
});
