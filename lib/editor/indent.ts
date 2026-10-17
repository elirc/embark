/**
 * Leading whitespace of a line in columns (tabs to the next tab stop). Pure, without CodeMirror,
 * so the editor skeleton (lib/editor/EditorSkeleton.tsx) can use it before CodeMirror loads.
 */
export function leadingColumns(line: string, tabWidth: number): number {
  let columns = 0;
  for (const char of line) {
    if (char === " ") columns += 1;
    else if (char === "\t") columns += tabWidth - (columns % tabWidth);
    else break;
  }
  return columns;
}
