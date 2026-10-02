/**
 * State of a code-ordering puzzle (SPEC 5.10), kept as a pure reducer so the keyboard model is
 * unit-tested without a browser.
 *
 * - `program`: line indices in the learner's order; `unused`: lines set aside (distractors).
 * - `indents`: indentation level per line index (used when the exercise checks indentation).
 * - Keyboard model: focus a line; Space or Enter picks it up; Arrow Up/Down move it; Space,
 *   Enter or Escape put it down (Escape returns it to where it was); Alt+Arrow Up/Down move the
 *   focused line without picking it up; Tab / Shift+Tab (while picked up) and the indent buttons
 *   change indentation. Every move has a button too, and pointer drag works.
 */

export interface OrderState {
  program: number[];
  unused: number[];
  indents: Record<number, number>;
  /** The line currently picked up with the keyboard, if any. */
  grabbed: number | null;
  /** Where the picked-up line started (for Escape). */
  grabbedFrom: { list: "program" | "unused"; index: number } | null;
}

export type OrderAction =
  | { type: "move"; line: number; delta: number }
  | { type: "moveTo"; line: number; index: number }
  | { type: "grab"; line: number }
  | { type: "drop" }
  | { type: "cancel" }
  | { type: "indent"; line: number; delta: number }
  | { type: "remove"; line: number }
  | { type: "add"; line: number }
  | { type: "set"; program: number[]; indents?: Record<number, number> };

export const MAX_INDENT = 6;

/** Deterministic shuffle (mulberry32 on a string seed) that never returns an accepted order. */
export function shuffledLines(count: number, seed: string, accepted: readonly number[][] = []) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  const random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const isAccepted = (o: number[]) =>
    accepted.some((a) => a.length === o.length && a.every((n, i) => n === o[i]));
  if (count > 1 && isAccepted(order)) order.push(order.shift()!);
  return order;
}

export function initialOrderState(
  count: number,
  seed: string,
  accepted: readonly number[][] = [],
): OrderState {
  return {
    program: shuffledLines(count, seed, accepted),
    unused: [],
    indents: {},
    grabbed: null,
    grabbedFrom: null,
  };
}

function listOf(state: OrderState, line: number): "program" | "unused" | null {
  if (state.program.includes(line)) return "program";
  if (state.unused.includes(line)) return "unused";
  return null;
}

function moveWithin(list: number[], line: number, index: number): number[] {
  const from = list.indexOf(line);
  if (from < 0) return list;
  const to = Math.max(0, Math.min(list.length - 1, index));
  if (to === from) return list;
  const next = [...list];
  next.splice(from, 1);
  next.splice(to, 0, line);
  return next;
}

export function orderReducer(state: OrderState, action: OrderAction): OrderState {
  switch (action.type) {
    case "move": {
      const list = listOf(state, action.line);
      if (!list) return state;
      const current = state[list];
      const next = moveWithin(current, action.line, current.indexOf(action.line) + action.delta);
      return next === current ? state : { ...state, [list]: next };
    }
    case "moveTo": {
      const list = listOf(state, action.line);
      if (list === "program") {
        return { ...state, program: moveWithin(state.program, action.line, action.index) };
      }
      if (list === "unused") {
        const program = [...state.program];
        program.splice(Math.max(0, Math.min(program.length, action.index)), 0, action.line);
        return { ...state, program, unused: state.unused.filter((l) => l !== action.line) };
      }
      return state;
    }
    case "grab": {
      const list = listOf(state, action.line);
      if (!list) return state;
      return {
        ...state,
        grabbed: action.line,
        grabbedFrom: { list, index: state[list].indexOf(action.line) },
      };
    }
    case "drop":
      return { ...state, grabbed: null, grabbedFrom: null };
    case "cancel": {
      if (state.grabbed === null || !state.grabbedFrom) return state;
      const { list, index } = state.grabbedFrom;
      const restored = { ...state, [list]: moveWithin(state[list], state.grabbed, index) };
      return { ...restored, grabbed: null, grabbedFrom: null };
    }
    case "indent": {
      const level = Math.max(
        0,
        Math.min(MAX_INDENT, (state.indents[action.line] ?? 0) + action.delta),
      );
      if (level === (state.indents[action.line] ?? 0)) return state;
      return { ...state, indents: { ...state.indents, [action.line]: level } };
    }
    case "remove":
      if (!state.program.includes(action.line)) return state;
      return {
        ...state,
        program: state.program.filter((l) => l !== action.line),
        unused: [...state.unused, action.line],
        grabbed: state.grabbed === action.line ? null : state.grabbed,
        grabbedFrom: state.grabbed === action.line ? null : state.grabbedFrom,
      };
    case "add":
      if (!state.unused.includes(action.line)) return state;
      return {
        ...state,
        unused: state.unused.filter((l) => l !== action.line),
        program: [...state.program, action.line],
      };
    case "set": {
      const all = new Set([...state.program, ...state.unused]);
      const program = action.program.filter((l) => all.has(l));
      return {
        program,
        unused: [...all].filter((l) => !program.includes(l)).sort((a, b) => a - b),
        indents: action.indents ?? state.indents,
        grabbed: null,
        grabbedFrom: null,
      };
    }
  }
}

/** Keyboard handling for a focused line; returns the action, or null when the key is not ours. */
export function keyToAction(
  state: OrderState,
  line: number,
  key: { key: string; altKey?: boolean; shiftKey?: boolean },
  options: { indentable: boolean },
): OrderAction | null {
  const grabbed = state.grabbed === line;
  if (key.key === " " || key.key === "Enter")
    return grabbed ? { type: "drop" } : { type: "grab", line };
  if (key.key === "Escape" && grabbed) return { type: "cancel" };
  if (key.key === "ArrowUp" && (grabbed || key.altKey)) return { type: "move", line, delta: -1 };
  if (key.key === "ArrowDown" && (grabbed || key.altKey)) return { type: "move", line, delta: 1 };
  if (options.indentable && grabbed && key.key === "Tab") {
    return { type: "indent", line, delta: key.shiftKey ? -1 : 1 };
  }
  if (options.indentable && key.altKey && (key.key === "ArrowRight" || key.key === "ArrowLeft")) {
    return { type: "indent", line, delta: key.key === "ArrowRight" ? 1 : -1 };
  }
  return null;
}

/** The indentation unit of a puzzle: the smallest non-zero leading-space count (default 2). */
export function indentUnit(lines: readonly string[]): number {
  const counts = lines.map((l) => l.length - l.trimStart().length).filter((n) => n > 0);
  return counts.length > 0 ? Math.min(...counts) : 2;
}

/** The submission for `runExercise`: order plus indentation in spaces. */
export function orderSubmission(state: OrderState, unit: number) {
  return {
    kind: "order" as const,
    order: [...state.program],
    indents: state.program.map((line) => (state.indents[line] ?? 0) * unit),
  };
}
