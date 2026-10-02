/**
 * Prepared step-through examples (SPEC 5.11, milestone 7). Lessons on loops, closures,
 * recursion, references and async code embed these (`example: { files, mode, visualize: true }`),
 * the landing page demo plays the loop, and the tests assert their key frames.
 */
import type { Files, RunMode } from "@/lib/content/schemas";

export type TraceExampleId = "loop" | "closure" | "recursion" | "shared-reference" | "event-loop";

export interface TraceExample {
  id: TraceExampleId;
  title: string;
  /** One sentence: what to watch for. */
  summary: string;
  files: Files;
  mode: RunMode;
}

const loop = `const numbers = [1, 2, 3, 4, 5];
let sum = 0;

for (const n of numbers) {
  sum = sum + n;
}

console.log("The total is", sum);
`;

const closure = `function makeCounter() {
  let count = 0;
  return function increment() {
    count = count + 1;
    return count;
  };
}

const counter = makeCounter();
console.log(counter());
console.log(counter());
console.log(counter());
`;

const recursion = `function factorial(n) {
  if (n <= 1) {
    return 1;
  }
  return n * factorial(n - 1);
}

const result = factorial(5);
console.log("5! =", result);
`;

const sharedReference = `const scores = [10, 20, 30];
const sameScores = scores;
const copy = [...scores];

sameScores.push(40);

console.log(scores);
console.log(copy);
`;

const eventLoop = `console.log("A: the script starts");

setTimeout(() => {
  console.log("F: the timeout callback runs");
}, 0);

Promise.resolve("data")
  .then((value) => {
    console.log("C: the first then gets", value);
    return value.toUpperCase();
  })
  .then((value) => {
    console.log("E: the second then gets", value);
  });

queueMicrotask(() => {
  console.log("D: the queued microtask runs");
});

console.log("B: the script ends");
`;

export const TRACE_EXAMPLES: readonly TraceExample[] = [
  {
    id: "loop",
    title: "A loop adds up a list",
    summary: "Watch sum grow by the current number on every pass through the loop.",
    files: { "main.js": loop },
    mode: "console",
  },
  {
    id: "closure",
    title: "A closure keeps its count",
    summary:
      "Each call to counter() changes the same count, kept alive in makeCounter's scope after makeCounter has returned.",
    files: { "main.js": closure },
    mode: "console",
  },
  {
    id: "recursion",
    title: "Recursion builds up the call stack",
    summary:
      "factorial calls itself until n is 1, so the call stack grows to five frames, then each frame returns its result to the one below.",
    files: { "main.js": recursion },
    mode: "console",
  },
  {
    id: "shared-reference",
    title: "Two names, one array",
    summary:
      "scores and sameScores point at the same array, so push through one shows in both; copy is a separate array.",
    files: { "main.js": sharedReference },
    mode: "console",
  },
  {
    id: "event-loop",
    title: "Promises, microtasks and a timeout",
    summary:
      "The script runs to the end first, then every microtask (the then callbacks and the queued microtask), and only then the timeout.",
    files: { "main.js": eventLoop },
    mode: "console",
  },
];

export function traceExample(id: TraceExampleId): TraceExample {
  const example = TRACE_EXAMPLES.find((e) => e.id === id);
  if (!example) throw new Error(`There is no prepared trace example "${id}".`);
  return example;
}
