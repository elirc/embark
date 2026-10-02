/**
 * Error line highlight (SPEC 5.8: "the offending line highlighted in the editor"): a line
 * decoration plus a gutter marker whose title is the error message. Cleared by the next edit.
 *
 * Milestone 7 (additive): the same decoration marks the step-through visualizer's current line
 * with `kind: "trace"` (accent colour and a "▶" marker instead of the error colour and "!",
 * since red is only for real errors).
 */
import { RangeSet, StateEffect, StateField, type Extension } from "@codemirror/state";
import { Decoration, EditorView, GutterMarker, gutter, type DecorationSet } from "@codemirror/view";

export interface ErrorLine {
  /** 1-based line number. */
  line: number;
  message: string;
  /** Milestone 7 (additive): "trace" highlights the visualizer's current line. Default "error". */
  kind?: "error" | "trace";
}

export const setErrorLine = StateEffect.define<ErrorLine | null>();

interface ErrorState {
  line: ErrorLine | null;
  decorations: DecorationSet;
  markers: RangeSet<GutterMarker>;
}

class ErrorMarker extends GutterMarker {
  constructor(
    readonly message: string,
    readonly kind: "error" | "trace" = "error",
  ) {
    super();
  }
  eq(other: GutterMarker) {
    return (
      other instanceof ErrorMarker && other.message === this.message && other.kind === this.kind
    );
  }
  toDOM() {
    const el = document.createElement("span");
    if (this.kind === "trace") {
      el.className = "cm-hoist-trace-marker";
      el.textContent = "▶";
      el.title = this.message;
      el.setAttribute("aria-label", this.message);
      return el;
    }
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
      const trace = target.kind === "trace";
      next = {
        line: target,
        decorations: Decoration.set([
          Decoration.line({
            class: trace ? "cm-hoist-trace-line" : "cm-hoist-error-line",
            attributes: trace
              ? { title: target.message, "data-trace-line": String(target.line) }
              : { title: target.message, "data-error-line": String(target.line) },
          }).range(line.from),
        ]),
        markers: RangeSet.of([new ErrorMarker(target.message, target.kind).range(line.from)]),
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

/**
 * Highlight `line` (or clear with null) and scroll it into view. Milestone 7 (additive):
 * `scroll: "editor"` scrolls only the editor's own scroller (never the page), for the
 * visualizer, which moves the line many times a second during playback.
 */
export function highlightErrorLine(
  view: EditorView,
  target: ErrorLine | null,
  { scroll = "view" }: { scroll?: "view" | "editor" } = {},
): void {
  const effects: StateEffect<unknown>[] = [setErrorLine.of(target)];
  const valid = !!target && target.line >= 1 && target.line <= view.state.doc.lines;
  if (valid && scroll === "view") {
    effects.push(EditorView.scrollIntoView(view.state.doc.line(target.line).from, { y: "center" }));
  }
  view.dispatch({ effects });
  if (valid && scroll === "editor") {
    const block = view.lineBlockAt(view.state.doc.line(target.line).from);
    const scroller = view.scrollDOM;
    const top = scroller.scrollTop;
    const height = scroller.clientHeight;
    if (block.top < top || block.bottom > top + height) {
      scroller.scrollTop = Math.max(0, block.top - height / 2 + block.height / 2);
    }
  }
}
