/**
 * Hanging indent for soft-wrapped lines (review pass). With line wrapping on, a wrapped line's
 * continuation started at column 0, left of the indented line it continues, which made nested
 * code look wrongly indented on narrow screens. Each indented line gets a left padding of its
 * indentation and a negative text indent of the same width: the first row starts where it
 * always did and every continuation row lines up under the line's first character (the usual
 * "indented line wrap" pattern). Only the visible lines are decorated.
 */
import { RangeSetBuilder } from "@codemirror/state";
import {
  Decoration,
  ViewPlugin,
  type DecorationSet,
  type EditorView,
  type ViewUpdate,
} from "@codemirror/view";
import { leadingColumns } from "./indent";

/** CodeMirror's base theme pads `.cm-line` 6 px on the left; the inline padding replaces it. */
const LINE_PADDING_PX = 6;

const decorations = new Map<number, Decoration>();

function indentDecoration(columns: number): Decoration {
  let decoration = decorations.get(columns);
  if (!decoration) {
    decoration = Decoration.line({
      attributes: {
        style: `padding-left: calc(${columns}ch + ${LINE_PADDING_PX}px); text-indent: -${columns}ch`,
      },
    });
    decorations.set(columns, decoration);
  }
  return decoration;
}

function build(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const { doc, tabSize } = view.state;
  let last = 0;
  for (const { from, to } of view.visibleRanges) {
    for (let pos = from; pos <= to;) {
      const line = doc.lineAt(pos);
      if (line.number > last) {
        last = line.number;
        const columns = leadingColumns(line.text, tabSize);
        // A blank or whitespace-only line has nothing to wrap.
        if (columns > 0 && line.text.trim() !== "")
          builder.add(line.from, line.from, indentDecoration(columns));
      }
      pos = line.to + 1;
    }
  }
  return builder.finish();
}

export const wrappedLineIndent = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = build(view);
    }
    update(update: ViewUpdate) {
      if (
        update.docChanged ||
        update.viewportChanged ||
        update.startState.tabSize !== update.state.tabSize
      )
        this.decorations = build(update.view);
    }
  },
  { decorations: (plugin) => plugin.decorations },
);
