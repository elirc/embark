import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call memoReport. Leave everything below as it is.
// describeArgs says what kinds of arguments it got, and counts how often it really runs.
let computed = 0;

function describeArgs(...args) {
  computed++;
  if (args.length === 0) {
    return "nothing";
  }
  return args
    .map((a) => (Array.isArray(a) ? \`array(\${a.length})\` : a === null ? "null" : typeof a))
    .join(" + ");
}

function memoReport(callList) {
  computed = 0;
  const fast = memoize(describeArgs);
  const answers = callList.map((args) => fast(...args));
  return { answers, computed };
}
`;

export default defineChallenge({
  id: "memo-key-collision",
  track: "debugging-and-testing",
  title: "The cache that mixes up its answers",
  difficulty: "medium",
  access: "pro",
  concepts: ["debugging", "closure", "map-collection", "json", "pure-function"],
  statement: `\`memoize(fn)\` returns a faster version of a pure function: it remembers the answer for each list of arguments and returns it straight away when the same arguments come again.

Users report that the memoized function sometimes returns the answer for **different** arguments. It is fast, but wrong. Find out which calls get mixed up, and fix \`memoize\` so that two calls share an answer only when their arguments are really the same.

Arguments are numbers, strings, booleans, \`null\`, and arrays of those (possibly nested). \`JSON.stringify\` writes such values as text in a way that keeps their types apart: \`JSON.stringify([1, "1"])\` is \`'[1,"1"]'\`.

The starter includes \`memoReport(callList)\`. It memoizes \`describeArgs\`, which says what kinds of arguments it got, calls the memoized version with each argument list, and returns the answers and how many times \`describeArgs\` really ran. The tests call \`memoReport\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`memoReport([[1], [1]])\` | \`{ answers: ["number", "number"], computed: 1 }\` |
| \`memoReport([["a,b"], ["a", "b"]])\` | \`{ answers: ["string", "string + string"], computed: 2 }\` |`,
  functionName: "memoReport",
  starter: `function memoize(fn) {
  const cache = new Map();
  return (...args) => {
    // 1. Print the key for a few different calls: which ones come out the same?
    // 2. Build a key that keeps types and argument boundaries apart.
    const key = args.join(",");
    if (!cache.has(key)) {
      cache.set(key, fn(...args));
    }
    return cache.get(key);
  };
}

${DRIVER}`,
  visibleTests: [
    { args: [[[1], [1]]], expected: { answers: ["number", "number"], computed: 1 } },
    { args: [[["a,b"], ["a", "b"]]], expected: { answers: ["string", "string + string"], computed: 2 } },
  ],
  hiddenTests: [
    { args: [[]], expected: { answers: [], computed: 0 }, label: "no calls at all" },
    { args: [[[1], ["1"]]], expected: { answers: ["number", "string"], computed: 2 }, label: "a number and the same digits as text" },
    {
      args: [[[[1, 2]], [1, 2]]],
      expected: { answers: ["array(2)", "number + number"], computed: 2 },
      label: "one array argument or two separate arguments",
    },
    { args: [[[], [""]]], expected: { answers: ["nothing", "string"], computed: 2 }, label: "no arguments or one empty text" },
    { args: [[[null], [""]]], expected: { answers: ["null", "string"], computed: 2 }, label: "null or an empty text" },
    { args: [[[true], ["true"], [true]]], expected: { answers: ["boolean", "string", "boolean"], computed: 2 }, label: "true or the word true, and a repeat" },
    {
      args: [[[2, 3], [2, 3], [3, 2]]],
      expected: { answers: ["number + number", "number + number", "number + number"], computed: 2 },
      label: "the same arguments in a different order are different calls",
    },
  ],
  solution: `function memoize(fn) {
  const cache = new Map();
  return (...args) => {
    const key = JSON.stringify(args);
    if (!cache.has(key)) {
      cache.set(key, fn(...args));
    }
    return cache.get(key);
  };
}

${DRIVER}`,
  explanation: `A cache is only correct if its **key** is different whenever the inputs are different. \`args.join(",")\` loses two kinds of information:

| Calls | \`join(",")\` key | Lost |
| --- | --- | --- |
| \`f("a,b")\` and \`f("a", "b")\` | \`"a,b"\` | where one argument ends and the next begins |
| \`f(1)\` and \`f("1")\` | \`"1"\` | the type |
| \`f([1, 2])\` and \`f(1, 2)\` | \`"1,2"\` | the nesting |
| \`f()\` and \`f("")\` | \`""\` | how many arguments there were |
| \`f(null)\` and \`f("")\` | \`""\` | \`join\` turns \`null\` into nothing at all |

When two different calls share a key, the second gets the first one's answer. That kind of bug is called a **collision**, and it is nasty to debug because the function is right whenever you test it on its own.

\`JSON.stringify(args)\` keeps all of that: strings are quoted, arrays keep their brackets, and the outer brackets show how many arguments there were. It works for the data kinds the task allows; values JSON cannot tell apart, such as \`undefined\` and \`null\` in an array (both become \`null\`), would need a different key.

The way to find a bug like this: print the key next to the arguments for a handful of calls. Two different calls with the same key point straight at the problem.`,
  alternative: {
    code: `function sameValue(a, b) {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => sameValue(item, b[i]));
  }
  return a === b;
}

function memoize(fn) {
  const seen = []; // [args, answer] pairs
  return (...args) => {
    const hit = seen.find(([savedArgs]) => sameValue(savedArgs, args));
    if (hit !== undefined) {
      return hit[1];
    }
    const answer = fn(...args);
    seen.push([args, answer]);
    return answer;
  };
}

${DRIVER}`,
    note: "No key at all: keep every argument list with its answer and compare new arguments with a small deep-equality check. Strict equality keeps types apart and arrays are compared item by item. A lookup now walks the whole list, so this suits small caches; a text key is faster for big ones.",
  },
});
