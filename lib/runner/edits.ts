/**
 * Line-preserving source edits.
 *
 * The runner's transforms (loop guard, binding capture, import rewriting) never regenerate the
 * learner's code. They splice short snippets into the original text, and no snippet contains a
 * newline, so every line keeps its number. Each edit is also recorded as a `LineEdit` so that a
 * column reported by the browser for the transformed code can be mapped back to the column the
 * learner sees (`mapColumn`).
 *
 * Dependency-free: bundled into the sandbox runtime.
 */

/** `[line (1-based), column (0-based), removed length, added length]`, in original coordinates. */
export type LineEdit = [line: number, col: number, removed: number, added: number];

interface PendingEdit {
  start: number;
  end: number;
  text: string;
  /** Opening snippets keep call order at one position; closing snippets go first, reversed. */
  close: boolean;
  seq: number;
}

export interface ApplyResult {
  code: string;
  edits: LineEdit[];
  /** Where each edit's text landed in `code`, by the id `insert`/`replace` returned. */
  placed: { start: number; end: number; editIndex: number }[];
}

/** Start offset of every line. */
export function lineStarts(source: string): number[] {
  const starts = [0];
  for (let i = 0; i < source.length; i++) {
    if (source.charCodeAt(i) === 10) starts.push(i + 1);
  }
  return starts;
}

/** 1-based line and 0-based column of an offset. */
export function positionAt(starts: number[], offset: number): { line: number; col: number } {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid]! <= offset) lo = mid;
    else hi = mid - 1;
  }
  return { line: lo + 1, col: offset - starts[lo]! };
}

export class SourceEditor {
  private readonly pending: PendingEdit[] = [];

  constructor(readonly source: string) {}

  /**
   * Insert `text` at `pos`. At one position, closing snippets (`close: true`) are placed before
   * opening ones, closings in reverse call order and openings in call order, so a pre-order
   * walk that adds an outer construct before its children nests correctly.
   */
  insert(pos: number, text: string, close = false): number {
    return this.add(pos, pos, text, close);
  }

  /** Replace `source.slice(start, end)` with `text`. Must not overlap another replacement. */
  replace(start: number, end: number, text: string): number {
    return this.add(start, end, text, false);
  }

  private add(start: number, end: number, text: string, close: boolean): number {
    if (text.includes("\n")) throw new Error("SourceEditor: edits must not add lines");
    this.pending.push({ start, end, text, close, seq: this.pending.length });
    return this.pending.length - 1;
  }

  get size(): number {
    return this.pending.length;
  }

  apply(): ApplyResult {
    const order = [...this.pending].sort((a, b) => {
      if (a.start !== b.start) return a.start - b.start;
      // Insertions before a replacement that starts at the same offset.
      const aInsert = a.end === a.start;
      const bInsert = b.end === b.start;
      if (aInsert !== bInsert) return aInsert ? -1 : 1;
      if (a.close !== b.close) return a.close ? -1 : 1;
      return a.close ? b.seq - a.seq : a.seq - b.seq;
    });
    const starts = lineStarts(this.source);
    const edits: LineEdit[] = [];
    const placed: ApplyResult["placed"] = new Array(this.pending.length);
    let code = "";
    let cursor = 0;
    for (const edit of order) {
      if (edit.start < cursor) throw new Error("SourceEditor: overlapping edits");
      code += this.source.slice(cursor, edit.start);
      const { line, col } = positionAt(starts, edit.start);
      placed[edit.seq] = {
        start: code.length,
        end: code.length + edit.text.length,
        editIndex: edits.length,
      };
      edits.push([line, col, edit.end - edit.start, edit.text.length]);
      code += edit.text;
      cursor = edit.end;
    }
    code += this.source.slice(cursor);
    return { code, edits, placed };
  }
}

/**
 * Map a 0-based column in the transformed code back to the original column on the same line.
 * A column inside inserted text maps to the position of the insertion.
 */
export function mapColumn(edits: readonly LineEdit[], line: number, col: number): number {
  let shift = 0;
  for (const [l, c, removed, added] of edits) {
    if (l !== line) continue;
    const at = c + shift;
    if (col < at) break;
    if (col < at + added) return c;
    shift += added - removed;
  }
  return col - shift;
}
