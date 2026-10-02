import { EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { errorLineField, setErrorLine } from "@/lib/editor/error-line";
import {
  bypassReadOnly,
  changeTouchesSpan,
  linesToSpans,
  readOnlyField,
  readOnlyRegions,
  setReadOnlyLines,
  spansToLines,
} from "@/lib/editor/read-only";
import { languageOf } from "@/lib/editor/setup";

const HEADER = "// Title\n// Write below this line.\n";

function state(doc = `${HEADER}move(40);\n`, lines = [{ fromLine: 1, toLine: 2 }]) {
  return EditorState.create({ doc, extensions: [readOnlyRegions(lines), errorLineField] });
}

const lineStart = (s: EditorState, n: number) => s.doc.line(n).from;

describe("read-only regions", () => {
  it("maps line ranges to spans and back, clipping to the document", () => {
    const s = state();
    expect(s.field(readOnlyField)).toEqual([{ from: 0, to: s.doc.line(2).to }]);
    expect(spansToLines(s.doc, s.field(readOnlyField))).toEqual([{ fromLine: 1, toLine: 2 }]);
    expect(linesToSpans(s.doc, [{ fromLine: 3, toLine: 99 }])).toEqual([
      { from: lineStart(s, 3), to: s.doc.length },
    ]);
    expect(linesToSpans(s.doc, [{ fromLine: 50, toLine: 60 }])).toEqual([]);
  });

  it("rejects typing, deleting and pasting inside a region", () => {
    const s = state();
    expect(s.update({ changes: { from: 3, insert: "x" } }).state.doc.toString()).toBe(
      s.doc.toString(),
    );
    expect(s.update({ changes: { from: 0, to: 2 } }).state.doc.toString()).toBe(s.doc.toString());
    // Typing at the very start of a locked line.
    expect(s.update({ changes: { from: 0, insert: "x" } }).state.doc.toString()).toBe(
      s.doc.toString(),
    );
    // Joining the next line onto the region (deleting its final newline).
    const end = s.doc.line(2).to;
    expect(s.update({ changes: { from: end, to: end + 1 } }).state.doc.toString()).toBe(
      s.doc.toString(),
    );
    // A replacement that spans the region and the code below.
    expect(s.update({ changes: { from: 5, to: s.doc.length, insert: "" } }).state.doc).toBe(s.doc);
  });

  it("allows edits below the region and a new line after it", () => {
    const s = state();
    const below = s.update({ changes: { from: lineStart(s, 3), insert: "turn(90);\n" } }).state;
    expect(below.doc.line(3).text).toBe("turn(90);");
    const enter = s.update({ changes: { from: s.doc.line(2).to, insert: "\n" } }).state;
    expect(enter.doc.line(3).text).toBe("");
    expect(spansToLines(enter.doc, enter.field(readOnlyField))).toEqual([
      { fromLine: 1, toLine: 2 },
    ]);
  });

  it("moves with edits above it and passes programmatic edits", () => {
    const s = state(`move(1);\n${HEADER}`, [{ fromLine: 2, toLine: 3 }]);
    const moved = s.update({ changes: { from: 0, insert: "turn(9);\n" } }).state;
    expect(spansToLines(moved.doc, moved.field(readOnlyField))).toEqual([
      { fromLine: 3, toLine: 4 },
    ]);
    const reset = moved.update({
      changes: { from: 0, to: moved.doc.length, insert: "fresh" },
      annotations: bypassReadOnly.of(true),
    }).state;
    expect(reset.doc.toString()).toBe("fresh");
  });

  it("keeps the same lines locked when the whole file is replaced programmatically", () => {
    const s = state();
    const replaced = s.update({
      changes: {
        from: 0,
        to: s.doc.length,
        insert: `${HEADER}import { move } from "hoist/pen";\nmove(40);\n`,
      },
      annotations: bypassReadOnly.of(true),
    }).state;
    expect(spansToLines(replaced.doc, replaced.field(readOnlyField))).toEqual([
      { fromLine: 1, toLine: 2 },
    ]);
    expect(replaced.field(readOnlyField)).toEqual([{ from: 0, to: replaced.doc.line(2).to }]);
  });

  it("can be replaced with an effect", () => {
    const s = state().update({ effects: setReadOnlyLines.of([]) }).state;
    expect(s.field(readOnlyField)).toEqual([]);
    expect(s.update({ changes: { from: 0, insert: "x" } }).state.doc.toString()).toMatch(/^x\/\//);
  });

  it("decides insertions at the boundaries precisely", () => {
    const span = { from: 10, to: 20 };
    expect(changeTouchesSpan(span, 30, 9, 9, "x")).toBe(false);
    expect(changeTouchesSpan(span, 30, 10, 10, "x")).toBe(true);
    expect(changeTouchesSpan(span, 30, 20, 20, "x")).toBe(true);
    expect(changeTouchesSpan(span, 30, 20, 20, "\nx")).toBe(false);
    expect(changeTouchesSpan(span, 30, 21, 21, "x")).toBe(false);
    expect(changeTouchesSpan(span, 30, 20, 21, "")).toBe(true);
    expect(changeTouchesSpan(span, 30, 21, 25, "")).toBe(false);
    expect(changeTouchesSpan({ from: 0, to: 30 }, 30, 30, 30, "\n")).toBe(false);
  });
});

describe("error line", () => {
  it("highlights a line and clears on the next edit", () => {
    const s = state().update({
      effects: setErrorLine.of({ line: 3, message: "ReferenceError: x" }),
    }).state;
    const field = s.field(errorLineField);
    expect(field.line).toEqual({ line: 3, message: "ReferenceError: x" });
    expect(field.decorations.size).toBe(1);
    expect(field.markers.size).toBe(1);
    const edited = s.update({ changes: { from: s.doc.length, insert: "x" } }).state;
    expect(edited.field(errorLineField).line).toBeNull();
    const outOfRange = state().update({
      effects: setErrorLine.of({ line: 99, message: "?" }),
    }).state;
    expect(outOfRange.field(errorLineField).line).toBeNull();
  });

  it("picks the language from the file name", () => {
    expect(languageOf("main.js")).toBe("javascript");
    expect(languageOf("lib/x.mjs")).toBe("javascript");
    expect(languageOf("index.html")).toBe("html");
    expect(languageOf("style.css")).toBe("css");
    expect(languageOf("notes.txt")).toBe("text");
  });
});
