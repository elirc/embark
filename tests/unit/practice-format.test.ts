// @vitest-environment node
import { createContext, Script } from "node:vm";
import { describe, expect, it } from "vitest";
import {
  getPracticeChallenge,
  PRACTICE_FAMILIES,
  practiceId,
  singularCounts,
} from "@/lib/practice/catalog";
import { formatSolutionBody } from "@/lib/practice/format-source";

/** Count statements on one line: strings and `for (...)` headers are not separators. */
function statementsOn(line: string) {
  const bare = line
    .replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g, '""')
    .replace(/\/(?:[^/\\\n]|\\.)+\/[a-z]*/g, "/re/")
    .replace(/for \((?:[^()]|\([^()]*\))*\)/g, "for ()");
  return (bare.match(/;/g) ?? []).length;
}

const run = (body: string, input: unknown) =>
  new Script(`(function solve(input) {\n${body}\n})(${JSON.stringify(input)})`).runInContext(
    createContext({}),
    { timeout: 2_000 },
  );

describe("practice solution layout", () => {
  it("lays out a minified body one statement per line with indented blocks", () => {
    const body =
      'const entries=[];for(const part of input.split("&")){if(!part)continue;const i=part.indexOf("="),key=i<0?part:part.slice(0,i);if(key.length>=2)entries.push([key,i<0?"":part.slice(i+1)]);}return Object.fromEntries(entries);';
    expect(formatSolutionBody(body)).toBe(
      [
        "const entries = [];",
        'for (const part of input.split("&")) {',
        "  if (!part) continue;",
        '  const i = part.indexOf("="), key = i < 0 ? part : part.slice(0, i);',
        '  if (key.length >= 2) entries.push([key, i < 0 ? "" : part.slice(i + 1)]);',
        "}",
        "return Object.fromEntries(entries);",
      ].join("\n"),
    );
    expect(run(formatSolutionBody(body), "ab=1&c=2&abc")).toEqual(run(body, "ab=1&c=2&abc"));
  });

  it("keeps callbacks, object literals, regexes, templates and exponents intact", () => {
    const body =
      "const seen={a:1};return input.split(/[;{]\\d{2}/).map(s=>{const t=`${s}:${1e-3}`;return t.length>2?{t}:null;}).filter(Boolean);";
    const formatted = formatSolutionBody(body);
    expect(formatted).toContain("const seen = { a: 1 };");
    expect(formatted).toContain("input.split(/[;{]\\d{2}/)");
    expect(formatted).toContain("`${s}:${1e-3}`");
    expect(formatted).toContain("return t.length > 2 ? { t } : null;");
    expect(formatted.split("\n").length).toBeGreaterThan(3);
    expect(run(formatted, "x;12ab{34cd")).toEqual(run(body, "x;12ab{34cd"));
  });

  it("leaves hand-written multi-line bodies alone", () => {
    const body = "const out = [];\n  return out;";
    expect(formatSolutionBody(body)).toBe(body);
  });

  it("never shows a reference or alternative solution with several statements on one line", () => {
    const crowded: string[] = [];
    for (const family of PRACTICE_FAMILIES) {
      for (const variant of [1, 60]) {
        const challenge = getPracticeChallenge(practiceId(family.id, variant))!;
        for (const code of [challenge.solution, challenge.alternative.code]) {
          for (const line of code.split("\n"))
            if (statementsOn(line) > 1) crowded.push(`${challenge.id}: ${line.trim()}`);
        }
      }
    }
    expect(crowded).toEqual([]);
  });
});

describe("practice statement counts", () => {
  it("uses the singular noun for a count of one only", () => {
    expect(singularCounts("keeping keys at least 1 characters long")).toBe(
      "keeping keys at least 1 character long",
    );
    expect(singularCounts("repeat it 1 times, then 11 times")).toBe(
      "repeat it 1 time, then 11 times",
    );
    expect(singularCounts("at least 21 characters or 0.1 values")).toBe(
      "at least 21 characters or 0.1 values",
    );
  });

  it("reads correctly in the generated query-pairs statement", () => {
    const challenge = getPracticeChallenge(practiceId("query-pairs", 1))!;
    expect(challenge.statement).not.toMatch(/\b1 characters\b/);
  });
});
