/**
 * hoist/grid state, with no drawing (shared by the helper and the canvas description).
 * Cells are addressed `(x, y)`: column x from the left, row y from the top, both from 0.
 * The grid starts 10 x 10 and empty.
 */
import { needNumber, needString } from "./env";

export interface GridState {
  cols: number;
  rows: number;
  cells: Map<string, string>;
}

export const GRID_DEFAULT = 10;
export const GRID_MAX = 100;

export function createGridState(): GridState {
  return { cols: GRID_DEFAULT, rows: GRID_DEFAULT, cells: new Map() };
}

function index(state: GridState, call: string, x: unknown, y: unknown): string {
  const cx = needNumber(call, 'a column and a row, like setCell(2, 3, "red")', x);
  const cy = needNumber(call, 'a column and a row, like setCell(2, 3, "red")', y);
  if (!Number.isInteger(cx) || !Number.isInteger(cy)) {
    throw new TypeError(
      `${call} needs whole numbers for the column and row. It got (${cx}, ${cy}).`,
    );
  }
  if (cx < 0 || cx >= state.cols || cy < 0 || cy >= state.rows) {
    throw new RangeError(
      `${call}: (${cx}, ${cy}) is outside the grid. Columns go from 0 to ${state.cols - 1} and rows from 0 to ${state.rows - 1}.`,
    );
  }
  return `${cx},${cy}`;
}

/** Apply one grid call. Returns what the learner's call returns. */
export function applyGridCall(state: GridState, fn: string, args: readonly unknown[]): unknown {
  switch (fn) {
    case "size": {
      const cols = needNumber("size(columns, rows)", "two whole numbers, like size(8, 8)", args[0]);
      const rows =
        args[1] === undefined
          ? cols
          : needNumber("size(columns, rows)", "two whole numbers, like size(8, 8)", args[1]);
      for (const n of [cols, rows]) {
        if (!Number.isInteger(n) || n < 1 || n > GRID_MAX) {
          throw new RangeError(
            `size(columns, rows) needs whole numbers from 1 to ${GRID_MAX}. It got ${n}.`,
          );
        }
      }
      state.cols = cols;
      state.rows = rows;
      state.cells.clear();
      return { columns: cols, rows };
    }
    case "setCell": {
      const key = index(state, "setCell(x, y, color)", args[0], args[1]);
      const color = needString(
        "setCell(x, y, color)",
        'a colour in quotes, like setCell(0, 0, "red")',
        args[2],
      );
      state.cells.set(key, color.trim());
      return undefined;
    }
    case "getCell":
      return state.cells.get(index(state, "getCell(x, y)", args[0], args[1])) ?? null;
    case "clear":
      state.cells.clear();
      return undefined;
    default:
      return undefined;
  }
}

export function simulateGrid(
  calls: readonly { fn: string; args: readonly unknown[] }[],
): GridState {
  const state = createGridState();
  for (const call of calls) {
    try {
      applyGridCall(state, call.fn, call.args);
    } catch {
      // recorded calls were valid when made
    }
  }
  return state;
}

/** Cell size and offset that fit the grid in a `width` x `height` area with a margin. */
export function gridLayout(state: GridState, width: number, height: number, margin = 10) {
  const size = Math.max(
    1,
    Math.floor(Math.min((width - margin * 2) / state.cols, (height - margin * 2) / state.rows)),
  );
  const left = Math.floor((width - size * state.cols) / 2);
  const top = Math.floor((height - size * state.rows) / 2);
  return { size, left, top };
}
