// @vitest-environment node
import { describe, expect, it } from "vitest";
import { lineStarts, mapColumn, positionAt, SourceEditor } from "@/lib/runner/edits";

describe("SourceEditor", () => {
  it("inserts and replaces without moving lines", () => {
    const editor = new SourceEditor("ab\ncd\nef");
    editor.insert(1, "X");
    editor.replace(3, 5, "YYY");
    const { code, edits, placed } = editor.apply();
    expect(code).toBe("aXb\nYYY\nef");
    expect(edits).toEqual([
      [1, 1, 0, 1],
      [2, 0, 2, 3],
    ]);
    expect(code.slice(placed[1]!.start, placed[1]!.end)).toBe("YYY");
    expect(editor.size).toBe(2);
  });

  it("orders snippets at one position: closings (reversed), openings, then replacements", () => {
    const editor = new SourceEditor("xy");
    editor.insert(1, "{1");
    editor.insert(1, "}A", true);
    editor.replace(1, 2, "R");
    editor.insert(1, "{2");
    editor.insert(1, "}B", true);
    expect(editor.apply().code).toBe("x}B}A{1{2R");
  });

  it("rejects newlines and overlapping replacements", () => {
    expect(() => new SourceEditor("a").insert(0, "\n")).toThrow(/must not add lines/);
    const editor = new SourceEditor("abcdef");
    editor.replace(0, 3, "x");
    editor.replace(2, 4, "y");
    expect(() => editor.apply()).toThrow(/overlapping/);
  });
});

describe("positions", () => {
  it("finds lines and columns", () => {
    const starts = lineStarts("a\nbc\n\nd");
    expect(starts).toEqual([0, 2, 5, 6]);
    expect(positionAt(starts, 0)).toEqual({ line: 1, col: 0 });
    expect(positionAt(starts, 3)).toEqual({ line: 2, col: 1 });
    expect(positionAt(starts, 6)).toEqual({ line: 4, col: 0 });
  });

  it("maps transformed columns back", () => {
    // original line 1: "let x = f();" with "INS" inserted at col 4 and "f" replaced by "ggg".
    const edits: [number, number, number, number][] = [
      [1, 4, 0, 3],
      [1, 8, 1, 3],
    ];
    expect(mapColumn(edits, 1, 0)).toBe(0);
    expect(mapColumn(edits, 1, 5)).toBe(4); // inside the insertion
    expect(mapColumn(edits, 1, 7)).toBe(4); // "x" moved right by 3
    expect(mapColumn(edits, 1, 12)).toBe(8); // inside the replacement
    expect(mapColumn(edits, 1, 14)).toBe(9); // after: shifted by 3 + 2
    expect(mapColumn(edits, 2, 7)).toBe(7); // other lines untouched
  });
});
