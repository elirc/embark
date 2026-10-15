import { describe, expect, it } from "vitest";
import { STUDIO_CONCEPTS } from "@/content/studio";
import {
  canReorder,
  reconstructionPieces,
  scrambledOrder,
  splitStatements,
} from "@/lib/studio/reconstruct";

describe("code reconstruction pieces", () => {
  it("keeps the non-blank lines of a multi-line example", () => {
    expect(reconstructionPieces("const a = 1;\n\nconsole.log(a);\r\n")).toEqual([
      "const a = 1;",
      "console.log(a);",
    ]);
  });

  it("splits a one-line example at top-level semicolons only", () => {
    expect(
      splitStatements("const s = 'a;b'; for (let i = 0; i < 2; i++) {f(i);} console.log(`;${s}`);"),
    ).toEqual(["const s = 'a;b';", "for (let i = 0; i < 2; i++) {f(i);}", "console.log(`;${s}`);"]);
  });

  it("splits after a declaration block but not before else, catch, or finally", () => {
    expect(splitStatements("function f(){return 1} console.log(f())")).toEqual([
      "function f(){return 1}",
      "console.log(f())",
    ]);
    expect(splitStatements("try{a()}catch(e){b()}finally{c()} if(x){y()}else{z()}")).toEqual([
      "try{a()}catch(e){b()}finally{c()}",
      "if(x){y()}else{z()}",
    ]);
    // A semicolon inside a line comment is not a statement boundary; no code is dropped.
    expect(splitStatements("const o = {a: 1}; // trailing; comment")).toEqual([
      "const o = {a: 1};",
      "// trailing; comment",
    ]);
  });

  it("never starts in the solved order when a reordering exists", () => {
    const pieces = ["a", "b", "a"].map((text, id) => ({ text, id }));
    const order = scrambledOrder(pieces);
    expect(order.map((p) => p.text)).not.toEqual(["a", "b", "a"]);
    expect(canReorder(["x;", "x;"])).toBe(false);
  });

  it("covers the authored catalogue without losing code", () => {
    let unorderable = 0;
    for (const concept of STUDIO_CONCEPTS) {
      const pieces = reconstructionPieces(concept.code);
      expect(pieces.join("").replace(/\s+/g, ""), concept.id).toBe(
        concept.code.replace(/\s+/g, ""),
      );
      if (!canReorder(pieces)) unorderable++;
      else
        expect(
          scrambledOrder(pieces.map((text, id) => ({ text, id }))).map((p) => p.text),
          concept.id,
        ).not.toEqual(pieces);
    }
    // Single-expression examples (for example `console.log((2+3)*4)`) show a note instead.
    expect(unorderable).toBeLessThan(STUDIO_CONCEPTS.length / 10);
  });
});
