/**
 * The landing page's three-task mini tutorial (SPEC 5.2). It runs in the hero editor with real
 * checks (`runTask` from lib/checker), so each task is shaped like a project task: one-line text,
 * `helperCalls` checks with friendly messages, and three hints (nudge, concept, near-solution).
 *
 * The tasks build on each other in one file: task 1 starts from `TUTORIAL_STARTER`, and each
 * later task starts from the previous task's `solution`. `tests/unit/landing-tutorial.test.ts`
 * proves every task passes on its reference solution and fails on its starting code.
 */
import type { Check, Files } from "@/lib/content/schemas";

export const TUTORIAL_FILE = "main.js";

export interface TutorialTask {
  id: string;
  /** Short label for the progress ticks. */
  label: string;
  /** One-line instruction (inline Markdown: `code`). */
  text: string;
  checks: Check[];
  hints: [string, string, string];
  /** Quiet line shown when the task passes. */
  passText: string;
  /** Reference solution: the whole file after this task. */
  solution: string;
}

/** What the editor holds when a visitor arrives: it already draws, so edits change something. */
export const TUTORIAL_STARTER = `import { move, turn, color, width } from "hoist/pen";

// The pen starts in the middle, facing up.
// Change a number and watch the drawing.
turn(90);
move(60);
`;

const LINE = `import { move, turn, color, width } from "hoist/pen";

// The pen starts in the middle, facing up.
// Change a number and watch the drawing.
turn(90);
move(100);
`;

const SQUARE = `${LINE}turn(90);
move(100);
turn(90);
move(100);
turn(90);
move(100);
`;

const COLOURED = `import { move, turn, color, width } from "hoist/pen";

// The pen starts in the middle, facing up.
// Change a number and watch the drawing.
color("tomato");
width(6);
turn(90);
move(100);
turn(90);
move(100);
turn(90);
move(100);
turn(90);
move(100);
`;

/**
 * The checks are written already normalised (`order` filled in), not run through
 * `CheckSchema.parse` here: that would put zod in the landing page's first load (milestone 12,
 * performance). tests/unit/landing-tutorial.test.ts asserts each equals its parsed form.
 */
const checks = (list: Check[]): Check[] => list;

export const TUTORIAL_TASKS: readonly TutorialTask[] = [
  {
    id: "longer-line",
    label: "Draw a longer line",
    text: "Change `move(60)` to `move(100)` so the pen draws a line 100 pixels long.",
    checks: checks([
      {
        type: "helperCalls",
        helper: "hoist/pen",
        order: "inOrder",
        sequence: [{ fn: "move", args: [100] }],
        message: "Make the pen move 100 pixels: the line should read `move(100);`.",
      },
    ]),
    hints: [
      "Look for the line that says `move(60);`. The number in the brackets is how far the pen goes.",
      "The number you pass to `move` is a distance in pixels. A bigger number draws a longer line.",
      "move(100);",
    ],
    passText: "That line is 100 pixels long now.",
    solution: LINE,
  },
  {
    id: "square",
    label: "Turn and make a square",
    text: "Add three more `turn(90);` and `move(100);` pairs below your line to draw a square.",
    checks: checks([
      {
        type: "helperCalls",
        helper: "hoist/pen",
        order: "inOrder",
        countOf: "move",
        min: 4,
        message: "A square has four sides, so the pen needs to `move` four times.",
      },
      {
        type: "helperCalls",
        helper: "hoist/pen",
        order: "inOrder",
        predicate: "drawsClosedShape",
        args: [4],
        message:
          "The four lines should join up into a closed square: turn `90` degrees before each new side.",
      },
    ]),
    hints: [
      "Your line is one side of the square. The pen needs to turn the corner, then draw the next side.",
      "`turn(90)` turns the pen a quarter of the way round to the right. Each corner of a square is one quarter turn.",
      "turn(90);\nmove(100);\nturn(90);\nmove(100);\nturn(90);\nmove(100);",
    ],
    passText: "Four sides, four corners: a square.",
    solution: SQUARE,
  },
  {
    id: "colour",
    label: "Give it colour",
    text: 'Before the first `turn`, call `color("tomato")` and `width(6)` to draw a thick, coloured square.',
    checks: checks([
      {
        type: "helperCalls",
        helper: "hoist/pen",
        order: "inOrder",
        sequence: [{ fn: "color" }, { fn: "move" }],
        message:
          'Call `color` with a colour name, like `color("tomato");`, above the lines that draw.',
      },
      {
        type: "helperCalls",
        helper: "hoist/pen",
        order: "inOrder",
        sequence: [{ fn: "width" }, { fn: "move" }],
        message:
          "Call `width` with a number of pixels, like `width(6);`, above the lines that draw.",
      },
    ]),
    hints: [
      "The pen uses whatever colour and width it has when it draws, so set them first.",
      '`color` takes a colour name in quotes, such as `"tomato"` or `"teal"`. `width` takes a number of pixels.',
      'color("tomato");\nwidth(6);',
    ],
    passText: "A bold square in your own colour.",
    solution: COLOURED,
  },
];

/** The file the task starts from: the starter, or the previous task's solution. */
export function tutorialStartingCode(index: number): string {
  return index <= 0 ? TUTORIAL_STARTER : TUTORIAL_TASKS[index - 1]!.solution;
}

export const tutorialFiles = (code: string): Files => ({ [TUTORIAL_FILE]: code });

/** localStorage key for the visitor's place in the tutorial (per device, optional). */
export const TUTORIAL_STORAGE_KEY = "hoist-landing-tutorial";

export interface TutorialSave {
  /** Number of tasks passed, 0 to 3. */
  done: number;
  code: string;
}

/** Parse a stored value; anything malformed is ignored. */
export function parseTutorialSave(raw: string | null): TutorialSave | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<TutorialSave>;
    if (
      typeof value.done !== "number" ||
      !Number.isInteger(value.done) ||
      value.done < 0 ||
      value.done > TUTORIAL_TASKS.length ||
      typeof value.code !== "string" ||
      value.code.length > 20_000
    ) {
      return null;
    }
    return { done: value.done, code: value.code };
  } catch {
    return null;
  }
}
