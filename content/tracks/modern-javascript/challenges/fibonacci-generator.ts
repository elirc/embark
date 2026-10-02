import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call firstFibonacci. Leave it as it is.
function firstFibonacci(count) {
  const numbers = [];
  for (const n of fibonacci()) {
    if (numbers.length === count) {
      break;
    }
    numbers.push(n);
  }
  return numbers;
}
`;

export default defineChallenge({
  id: "fibonacci-generator",
  track: "modern-javascript",
  title: "A Fibonacci generator",
  difficulty: "easy",
  access: "pro",
  concepts: ["generators", "yield", "iterators", "for-of"],
  statement: `The **Fibonacci sequence** starts with \`0\` and \`1\`, and every number after that is the sum of the two before it: \`0, 1, 1, 2, 3, 5, 8, 13, ...\`. It never ends.

Write \`fibonacci()\` as a **generator function** (\`function*\`) that yields the numbers of the sequence one at a time, forever. A generator only works out the next value when someone asks for it, so an endless one is safe: the loop that reads it decides when to stop.

The starter includes \`firstFibonacci(count)\`, which loops over your generator with \`for...of\` and stops after \`count\` numbers. The tests call \`firstFibonacci\`. Leave it as it is.

\`\`\`js
firstFibonacci(5);  // [0, 1, 1, 2, 3]
firstFibonacci(10); // [0, 1, 1, 2, 3, 5, 8, 13, 21, 34]
\`\`\`

The starter's sequence goes wrong from the fourth number. Trace \`a\` and \`b\` by hand to see why.`,
  functionName: "firstFibonacci",
  starter: `function* fibonacci() {
  let a = 0;
  let b = 1;
  while (true) {
    yield a;
    a = b;
    b = a + b;
  }
}
${DRIVER}`,
  visibleTests: [
    { args: [5], expected: [0, 1, 1, 2, 3] },
    { args: [10], expected: [0, 1, 1, 2, 3, 5, 8, 13, 21, 34] },
  ],
  hiddenTests: [
    { args: [0], expected: [], label: "no numbers at all" },
    { args: [1], expected: [0], label: "just the first number" },
    { args: [2], expected: [0, 1], label: "the two starting numbers" },
    {
      args: [15],
      expected: [0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377],
      label: "fifteen numbers",
    },
  ],
  solution: `function* fibonacci() {
  let a = 0;
  let b = 1;
  while (true) {
    yield a;
    [a, b] = [b, a + b];
  }
}
${DRIVER}`,
  explanation: `\`function*\` makes a generator function. Calling it runs nothing yet; it returns a generator. Each time the \`for...of\` loop asks for a value, the body runs until the next \`yield\`, hands that value out and **pauses** there. \`while (true)\` is safe because the body only runs when asked, and the loop in \`firstFibonacci\` stops asking with \`break\`.

The bug was in the update. In the starter, \`a = b\` runs first, so \`b = a + b\` adds the **new** \`a\`, which is just \`b + b\`. That doubles instead of adding the two previous numbers: \`0, 1, 2, 4, 8\`.

\`[a, b] = [b, a + b]\` builds the array on the right from the **old** values first, then destructures it into both variables at once, so each new value comes from the old pair.`,
  alternative: {
    code: `function* fibonacci() {
  let a = 0;
  let b = 1;
  while (true) {
    yield a;
    const next = a + b;
    a = b;
    b = next;
  }
}
${DRIVER}`,
    note: "Keeping the sum in a temporary variable before changing a also uses the old values. It is one line longer than the destructuring swap but reads step by step.",
  },
});
