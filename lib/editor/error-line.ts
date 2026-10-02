/**
 * Error line highlight (SPEC 5.8: "the offending line highlighted in the editor"): a line
 * decoration plus a gutter marker whose title is the error message. Cleared by the next edit.
 */
import { RangeSet, StateEffect, StateField, type Extension } from "@codemirror/state";
import { Decoration, EditorView, GutterMarker, gutter, type DecorationSet } from "@codemirror/view";

export interface ErrorLine {
  /** 1-based line number. */
  line: number;
  message: string;
}

export const setErrorLine = StateEffect.define<ErrorLine | null>();

interface ErrorState {
  line: ErrorLine | null;
  decorations: DecorationSet;
  markers: RangeSet<GutterMarker>;
}

class ErrorMarker extends GutterMarker {
  constructor(readonly message: string) {
    super();
  }
  eq(other: GutterMarker) {
    return other instanceof ErrorMarker && other.message === this.message;
  }
  toDOM() {
    const el = document.createElement("span");
    el.className = "cm-hoist-error-marker";
    el.textContent = "!";
    el.title = this.message;
    el.setAttribute("aria-label", `Error: ${this.message}`);
    return el;
  }
}

const EMPTY: ErrorState = { line: null, decorations: Decoration.none, markers: RangeSet.empty };

export const errorLineField = StateField.define<ErrorState>({
  create: () => EMPTY,
  update(value, tr) {
    let next = value;
    if (tr.docChanged && value.line) next = EMPTY;
    for (const effect of tr.effects) {
      if (!effect.is(setErrorLine)) continue;
      const target = effect.value;
      if (!target || target.line < 1 || target.line > tr.state.doc.lines) {
        next = EMPTY;
        continue;
      }
      const line = tr.state.doc.line(target.line);
      next = {
        line: target,
        decorations: Decoration.set([
          Decoration.line({
            class: "cm-hoist-error-line",
            attributes: { title: target.message, "data-error-line": String(target.line) },
          }).range(line.from),
        ]),
        markers: RangeSet.of([new ErrorMarker(target.message).range(line.from)]),
      };
    }
    return next;
  },
  provide: (f) => EditorView.decorations.from(f, (s) => s.decorations),
});

export function errorLineExtension(): Extension {
  return [
    errorLineField,
    gutter({
      class: "cm-hoist-error-gutter",
      markers: (view) => view.state.field(errorLineField).markers,
    }),
  ];
}

/** Highlight `line` (or clear with null) and scroll it into view. */
export function highlightErrorLine(view: EditorView, target: ErrorLine | null): void {
  const effects: StateEffect<unknown>[] = [setErrorLine.of(target)];
  if (target && target.line >= 1 && target.line <= view.state.doc.lines) {
    effects.push(EditorView.scrollIntoView(view.state.doc.line(target.line).from, { y: "center" }));
  }
  view.dispatch({ effects });
}
