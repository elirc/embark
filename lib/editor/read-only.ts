/**
 * Read-only scaffold regions (SPEC 5.6: "read-only regions for scaffold code where the step
 * declares them").
 *
 * A region is a range of whole lines. Edits that would change a region's text are rejected by a
 * change filter; typing elsewhere moves the region with the text. Pressing Enter at the end of a
 * region's last line is allowed (it only adds a new line below), so learners can always write
 * "below this line".
 *
 * Programmatic edits (reset, load solution, format, the e2e test hook) carry the `bypassReadOnly`
 * annotation and pass through.
 */
import {
  Annotation,
  EditorState,
  RangeSetBuilder,
  StateEffect,
  StateField,
  type Extension,
  type Text,
  type Transaction,
} from "@codemirror/state";
import { Decoration, EditorView, WidgetType, type DecorationSet } from "@codemirror/view";

export interface ReadOnlyLines {
  /** 1-based, inclusive. */
  fromLine: number;
  toLine: number;
}

/** A region as document offsets: `from` = start of the first line, `to` = end of the last line. */
export interface ReadOnlySpan {
  from: number;
  to: number;
}

export const READ_ONLY_LABEL = "scaffold — read only";

export const bypassReadOnly = Annotation.define<boolean>();
export const setReadOnlyLines = StateEffect.define<ReadOnlyLines[]>();

/** Turn line ranges into spans for `doc`; ranges beyond the document are clipped or dropped. */
export function linesToSpans(doc: Text, ranges: readonly ReadOnlyLines[]): ReadOnlySpan[] {
  const spans: ReadOnlySpan[] = [];
  for (const r of ranges) {
    if (r.fromLine < 1 || r.fromLine > doc.lines) continue;
    const toLine = Math.min(Math.max(r.toLine, r.fromLine), doc.lines);
    spans.push({ from: doc.line(r.fromLine).from, to: doc.line(toLine).to });
  }
  return spans.sort((a, b) => a.from - b.from);
}

/** Lines (1-based) currently covered by the spans, for tests and messages. */
export function spansToLines(doc: Text, spans: readonly ReadOnlySpan[]): ReadOnlyLines[] {
  return spans.map((s) => ({
    fromLine: doc.lineAt(s.from).number,
    toLine: doc.lineAt(s.to).number,
  }));
}

/**
 * Would a change from `fromA` to `toA` (in the old document) inserting `inserted` alter a span?
 * The newline that ends a span belongs to it (deleting it would join the next line onto it).
 */
export function changeTouchesSpan(
  span: ReadOnlySpan,
  docLength: number,
  fromA: number,
  toA: number,
  inserted: string,
): boolean {
  const end = span.to < docLength ? span.to + 1 : span.to;
  if (fromA < toA) return fromA < end && toA > span.from;
  // A pure insertion.
  if (fromA === span.to) return !inserted.startsWith("\n");
  return fromA >= span.from && fromA < end;
}

export const readOnlyField = StateField.define<ReadOnlySpan[]>({
  create: () => [],
  update(spans, tr) {
    let next = spans;
    if (tr.docChanged && spans.length > 0) {
      next = tr.annotation(bypassReadOnly)
        ? // A programmatic replacement (reset, solution, format): keep the same line numbers.
          linesToSpans(tr.state.doc, spansToLines(tr.startState.doc, spans))
        : spans.map((s) => ({
            from: tr.changes.mapPos(s.from, 1),
            to: tr.changes.mapPos(s.to, -1),
          }));
    }
    for (const effect of tr.effects) {
      if (effect.is(setReadOnlyLines)) next = linesToSpans(tr.state.doc, effect.value);
    }
    return next;
  },
});

/** The filter: reject the whole transaction when any change touches a region. */
export function rejectsReadOnlyEdit(tr: Transaction): boolean {
  if (!tr.docChanged || tr.annotation(bypassReadOnly)) return false;
  const spans = tr.startState.field(readOnlyField, false) ?? [];
  if (spans.length === 0) return false;
  const length = tr.startState.doc.length;
  let touched = false;
  tr.changes.iterChanges((fromA, toA, _fromB, _toB, inserted) => {
    if (touched) return;
    const text = inserted.toString();
    touched = spans.some((span) => changeTouchesSpan(span, length, fromA, toA, text));
  });
  return touched;
}

class LabelWidget extends WidgetType {
  eq() {
    return true;
  }
  toDOM() {
    const el = document.createElement("span");
    el.className = "cm-hoist-readonly-label";
    el.textContent = READ_ONLY_LABEL;
    return el;
  }
  ignoreEvent() {
    return true;
  }
}

const lineDeco = Decoration.line({
  class: "cm-hoist-readonly",
  attributes: { title: "Scaffold code: read only" },
});

function decorations(state: EditorState): DecorationSet {
  const spans = state.field(readOnlyField, false) ?? [];
  const builder = new RangeSetBuilder<Decoration>();
  for (const span of spans) {
    const first = state.doc.lineAt(span.from).number;
    const last = state.doc.lineAt(span.to).number;
    for (let n = first; n <= last; n++) {
      const line = state.doc.line(n);
      builder.add(line.from, line.from, lineDeco);
      if (n === last) {
        builder.add(line.to, line.to, Decoration.widget({ widget: new LabelWidget(), side: 1 }));
      }
    }
  }
  return builder.finish();
}

const decorationField = StateField.define<DecorationSet>({
  create: decorations,
  update(value, tr) {
    if (tr.docChanged || tr.effects.some((e) => e.is(setReadOnlyLines)))
      return decorations(tr.state);
    return value;
  },
  provide: (f) => EditorView.decorations.from(f),
});

/** The read-only extension; set regions with `setReadOnlyLines` (or `initial`). */
export function readOnlyRegions(initial: readonly ReadOnlyLines[] = []): Extension {
  return [
    readOnlyField.init((state) => linesToSpans(state.doc, initial)),
    decorationField,
    EditorState.changeFilter.of((tr) => !rejectsReadOnlyEdit(tr)),
  ];
}
