/**
 * `gridHasPattern` (hoist/grid): after the run, the grid matches a picture.
 * args: `[rows, legend?]`. `rows` is an array of strings, one per row from the top; each
 * character is one cell from the left. `.` means an empty cell. With a `legend`
 * (`{ "#": "navy" }`) a character must match that colour; without one, any other character
 * means "filled with any colour".
 *
 * Grid calls assumed (DECISIONS.md, milestone 3): `setCell(column, row, color)`,
 * `clear()` (empties every cell), `size(columns, rows)` (resizes and empties). `getCell` reads
 * and changes nothing. A `null`, `undefined` or `""` colour empties a cell.
 */
import type { HelperCall } from "@/lib/runner/types";
import type { HelperCallPredicate } from "../types";
import { num, str } from "./pen-sim";

/** Final cell colours keyed by "column,row". */
export function simulateGrid(calls: readonly HelperCall[]): Map<string, string> {
  const cells = new Map<string, string>();
  for (const call of calls) {
    switch (call.fn) {
      case "setCell": {
        const [c, r, color] = call.args;
        const key = `${num(c)},${num(r)}`;
        const value = str(color);
        if (value === undefined || value === "") cells.delete(key);
        else cells.set(key, value);
        break;
      }
      case "clear":
      case "size":
        cells.clear();
        break;
      default:
        break;
    }
  }
  return cells;
}

const norm = (s: string) => s.trim().toLowerCase();

export const gridHasPattern: HelperCallPredicate = (calls, args) => {
  const rows = Array.isArray(args[0]) ? args[0].map(String) : [];
  const legend =
    args[1] && typeof args[1] === "object" ? (args[1] as Record<string, string>) : undefined;
  const cells = simulateGrid(calls);
  const symbolOf = (color: string | undefined) => {
    if (color === undefined) return ".";
    const known = legend
      ? Object.entries(legend).find(([, c]) => norm(c) === norm(color))?.[0]
      : undefined;
    return known ?? "#";
  };
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]!;
    for (let c = 0; c < row.length; c++) {
      const want = row[c]!;
      const have = cells.get(`${c},${r}`);
      const wantColor = legend?.[want];
      const ok =
        want === "."
          ? have === undefined
          : have !== undefined && (wantColor === undefined || norm(wantColor) === norm(have));
      if (!ok) {
        const learnerRow = Array.from({ length: row.length }, (_, i) =>
          symbolOf(cells.get(`${i},${r}`)),
        ).join("");
        const detail = have !== undefined && want !== "." ? ` (cell ${c} is ${have})` : "";
        return { pass: false, actual: `row ${r} of the grid is "${learnerRow}"${detail}` };
      }
    }
  }
  return { pass: true };
};
