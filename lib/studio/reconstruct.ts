/**
 * Pieces for the Code reconstruction mode. A multi-line example keeps its non-blank lines.
 * A single-line example (240 of the 600 packs) is split into its top-level statements,
 * because one line would start in the solved order and award a checked success for nothing.
 */
export function reconstructionPieces(code: string): string[] {
  const lines = code.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length !== 1) return lines;
  return splitStatements(lines[0]!);
}

/** Clauses that continue a statement after its closing brace. */
const CONTINUATION = /^\s*(?:else|catch|finally|while)\b/;

/**
 * Split one line of code into top-level statements: after a `;` outside brackets, strings,
 * template literals and comments, and after a closing `}` followed by another statement
 * (on one line, `function f(){} f()` is only valid as two statements).
 */
export function splitStatements(source: string): string[] {
  const pieces: string[] = [];
  let depth = 0;
  let start = 0;
  let index = 0;
  const cut = (end: number) => {
    pieces.push(source.slice(start, end).trim());
    start = end;
  };
  while (index < source.length) {
    const char = source[index]!;
    if (char === "/" && source[index + 1] === "/") break;
    if (char === "/" && source[index + 1] === "*") {
      const end = source.indexOf("*/", index + 2);
      index = end === -1 ? source.length : end + 2;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      index++;
      while (index < source.length && source[index] !== char) {
        index += source[index] === "\\" ? 2 : 1;
      }
      index++;
      continue;
    }
    if (char === "(" || char === "[" || char === "{") depth++;
    else if (char === ")" || char === "]" || char === "}") {
      depth = Math.max(0, depth - 1);
      const rest = source.slice(index + 1);
      if (char === "}" && depth === 0 && /^\s*[A-Za-z_$]/.test(rest) && !CONTINUATION.test(rest))
        cut(index + 1);
    } else if (char === ";" && depth === 0) cut(index + 1);
    index++;
  }
  cut(source.length);
  return pieces.filter(Boolean);
}

/** A starting order that is never already solved when any reordering is possible. */
export function scrambledOrder<T extends { text: string }>(pieces: readonly T[]): T[] {
  const solved = (order: readonly T[]) => order.every((item, i) => item.text === pieces[i]!.text);
  const reversed = [...pieces].reverse();
  if (!solved(reversed)) return reversed;
  for (let shift = 1; shift < pieces.length; shift++) {
    const rotated = [...pieces.slice(shift), ...pieces.slice(0, shift)];
    if (!solved(rotated)) return rotated;
  }
  return [...pieces];
}

/** True when the pieces can be put in more than one distinguishable order. */
export function canReorder(pieces: readonly string[]): boolean {
  return new Set(pieces).size > 1;
}
