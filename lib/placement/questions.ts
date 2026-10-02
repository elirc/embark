/**
 * The placement quiz (SPEC 5.3): 12 original multiple-choice questions, one or two per track
 * from track 1 to track 10, in curriculum order. Each question is tagged with the track whose
 * ideas it tests; `lib/placement/score.ts` turns answers into a recommended starting track.
 *
 * Every question has exactly one correct option. The quiz adds an "I'm not sure yet" choice to
 * each question, which counts as a miss: guessing is never needed.
 */

export interface PlacementOption {
  id: string;
  /** Plain text; backticks mark inline code. */
  text: string;
}

export interface PlacementQuestion {
  id: string;
  /** Track `order` (1 to 10) whose ideas this question tests. */
  track: number;
  /** What the question is about, for the one-line reason ("loops"). */
  topic: string;
  prompt: string;
  /** Optional code shown under the prompt. */
  code?: string;
  options: PlacementOption[];
  correct: string;
}

/**
 * Planned track names (SPEC 6), used in the recommendation when the recommended track is not
 * published yet. Published tracks always use their own title.
 */
export const PLANNED_TRACKS: Readonly<Record<number, string>> = {
  1: "First steps",
  2: "Decisions and loops",
  3: "Functions",
  4: "Arrays and objects",
  5: "The DOM",
  6: "Asynchronous JavaScript",
  7: "Objects in depth and classes",
  8: "Modern JavaScript and modules",
  9: "Debugging, testing and clean code",
  10: "Algorithms and data structures",
};

export const NOT_SURE = "not-sure";

export const PLACEMENT_QUESTIONS: readonly PlacementQuestion[] = [
  {
    id: "print-sum",
    track: 1,
    topic: "printing values",
    prompt: "What does this program print?",
    code: 'console.log("3" + 4);',
    options: [
      { id: "a", text: "`7`" },
      { id: "b", text: "`34`" },
      { id: "c", text: "`3 + 4`" },
      { id: "d", text: "An error" },
    ],
    correct: "b",
  },
  {
    id: "const-reassign",
    track: 1,
    topic: "variables",
    prompt: "What happens when this code runs?",
    code: "const lamps = 3;\nlamps = 4;",
    options: [
      { id: "a", text: "`lamps` becomes 4" },
      { id: "b", text: "`lamps` stays 3 and nothing is reported" },
      { id: "c", text: "A TypeError: you cannot assign to a constant" },
      { id: "d", text: "`lamps` becomes 7" },
    ],
    correct: "c",
  },
  {
    id: "else-if",
    track: 2,
    topic: "decisions with if and else",
    prompt: "What does this print when `temperature` is 18?",
    code: 'if (temperature > 25) {\n  console.log("hot");\n} else if (temperature > 15) {\n  console.log("mild");\n} else {\n  console.log("cold");\n}',
    options: [
      { id: "a", text: "`hot`" },
      { id: "b", text: "`mild`" },
      { id: "c", text: "`cold`" },
      { id: "d", text: "`mild` and then `cold`" },
    ],
    correct: "b",
  },
  {
    id: "loop-count",
    track: 2,
    topic: "loops",
    prompt: "How many times does this loop print?",
    code: "for (let i = 2; i < 10; i += 3) {\n  console.log(i);\n}",
    options: [
      { id: "a", text: "2" },
      { id: "b", text: "3" },
      { id: "c", text: "4" },
      { id: "d", text: "8" },
    ],
    correct: "b",
  },
  {
    id: "return-value",
    track: 3,
    topic: "functions and return values",
    prompt: "What does this print?",
    code: "function double(n) {\n  n * 2;\n}\nconsole.log(double(5));",
    options: [
      { id: "a", text: "`10`" },
      { id: "b", text: "`5`" },
      { id: "c", text: "`undefined`" },
      { id: "d", text: "`NaN`" },
    ],
    correct: "c",
  },
  {
    id: "array-filter",
    track: 4,
    topic: "arrays",
    prompt: "What is `long` after this runs?",
    code: 'const words = ["kite", "lantern", "map", "harbour"];\nconst long = words.filter((w) => w.length > 4);',
    options: [
      { id: "a", text: '`["lantern", "harbour"]`' },
      { id: "b", text: '`["kite", "map"]`' },
      { id: "c", text: "`2`" },
      { id: "d", text: "`[false, true, false, true]`" },
    ],
    correct: "a",
  },
  {
    id: "dom-listener",
    track: 5,
    topic: "the DOM and events",
    prompt: "When does the message change?",
    code: 'const button = document.querySelector("#save");\nbutton.addEventListener("click", () => {\n  document.querySelector("#status").textContent = "Saved";\n});',
    options: [
      { id: "a", text: "As soon as the page loads" },
      { id: "b", text: "Every time the Save button is clicked" },
      { id: "c", text: "Only the first time the page is clicked anywhere" },
      { id: "d", text: "Never: `addEventListener` needs a return value" },
    ],
    correct: "b",
  },
  {
    id: "event-loop-order",
    track: 6,
    topic: "asynchronous code",
    prompt: "In what order are the letters printed?",
    code: 'console.log("A");\nsetTimeout(() => console.log("B"), 0);\nPromise.resolve().then(() => console.log("C"));\nconsole.log("D");',
    options: [
      { id: "a", text: "A B C D" },
      { id: "b", text: "A D B C" },
      { id: "c", text: "A D C B" },
      { id: "d", text: "A C D B" },
    ],
    correct: "c",
  },
  {
    id: "class-this",
    track: 7,
    topic: "classes and this",
    prompt: "What does this print?",
    code: "class Counter {\n  constructor() {\n    this.total = 0;\n  }\n  add(n) {\n    this.total += n;\n    return this;\n  }\n}\nconsole.log(new Counter().add(2).add(3).total);",
    options: [
      { id: "a", text: "`0`" },
      { id: "b", text: "`3`" },
      { id: "c", text: "`5`" },
      { id: "d", text: "A TypeError" },
    ],
    correct: "c",
  },
  {
    id: "optional-chaining",
    track: 8,
    topic: "modern syntax",
    prompt: "What does this print?",
    code: "const settings = { theme: null };\nconsole.log(settings.editor?.size ?? 14);",
    options: [
      { id: "a", text: "`undefined`" },
      { id: "b", text: "`null`" },
      { id: "c", text: "`14`" },
      { id: "d", text: "A TypeError" },
    ],
    correct: "c",
  },
  {
    id: "passing-test",
    track: 9,
    topic: "testing and debugging",
    prompt:
      "A test checks that `total([2, 3])` returns `5`, and the test passes. What does that tell you?",
    options: [
      { id: "a", text: "`total` works for every array" },
      { id: "b", text: "`total` returns 5 for `[2, 3]`; other inputs could still be wrong" },
      { id: "c", text: "The program has no bugs left" },
      { id: "d", text: "Nothing, because tests only check syntax" },
    ],
    correct: "b",
  },
  {
    id: "binary-search",
    track: 10,
    topic: "algorithms",
    prompt:
      "A sorted list has 1,000 names. About how many comparisons does a binary search need, at most, to find one name?",
    options: [
      { id: "a", text: "About 10" },
      { id: "b", text: "About 100" },
      { id: "c", text: "About 500" },
      { id: "d", text: "1,000" },
    ],
    correct: "a",
  },
];
