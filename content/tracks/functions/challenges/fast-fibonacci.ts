import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "fast-fibonacci",
  track: "functions",
  title: "Fast Fibonacci",
  difficulty: "hard",
  access: "pro",
  concepts: ["functions", "recursion", "default-parameters", "call-stack"],
  statement: `The Fibonacci numbers start with \`0\` and \`1\`, and each number after that is the sum of the two before it: 0, 1, 1, 2, 3, 5, 8, 13, 21, 34, 55, and so on. Counting from 0, the number at position 10 is \`55\`.

Here is a recursive version that follows the rule word for word:

\`\`\`js
function slowFibonacci(n) {
  if (n < 2) {
    return n;
  }
  return slowFibonacci(n - 1) + slowFibonacci(n - 2);
}
\`\`\`

It is correct but far too slow. Each call makes two more calls, and they repeat the same work again and again: \`slowFibonacci(75)\` would make about 7 million billion calls.

Write \`fibonacci(n)\` so it returns the number at position \`n\` and finishes instantly for every \`n\` from 0 to 75. Use recursion, but make **one** call per step: carry the two latest numbers along as extra parameters with default values, so the tests can still call \`fibonacci(n)\` with one argument.

| Call | Returns |
| --- | --- |
| \`fibonacci(10)\` | \`55\` |
| \`fibonacci(1)\` | \`1\` |
| \`fibonacci(0)\` | \`0\` |`,
  functionName: "fibonacci",
  starter: `function fibonacci(n) {
  // Add two parameters with defaults that hold the two latest numbers, 0 and 1.
  // Each call moves one position along and counts n down.
  // When n reaches 0, the answer is waiting in one of the parameters.
  return n;
}
`,
  visibleTests: [
    { args: [10], expected: 55 },
    { args: [1], expected: 1 },
    { args: [0], expected: 0 },
  ],
  hiddenTests: [
    { args: [2], expected: 1, label: "position two" },
    { args: [20], expected: 6765, label: "position twenty" },
    { args: [50], expected: 12586269025, label: "position fifty, too slow the old way" },
    { args: [70], expected: 190392490709135, label: "position seventy" },
    { args: [75], expected: 2111485077978050, label: "position seventy-five" },
  ],
  solution: `function fibonacci(n, current = 0, next = 1) {
  if (n === 0) {
    return current;
  }
  return fibonacci(n - 1, next, current + next);
}
`,
  explanation: `The slow version recomputes the same positions many times: \`slowFibonacci(5)\` works out \`slowFibonacci(3)\` twice and \`slowFibonacci(2)\` three times, and the waste doubles with every step.

The fast version walks forward instead. \`current\` and \`next\` hold two neighbouring Fibonacci numbers, starting at \`0\` and \`1\` thanks to the **default parameters**. Each call moves one position along, \`(current, next)\` becomes \`(next, current + next)\`, and counts \`n\` down by one:

\`\`\`
fibonacci(4)          current 0, next 1
fibonacci(3, 1, 1)
fibonacci(2, 1, 2)
fibonacci(1, 2, 3)
fibonacci(0, 3, 5)    base case: return current, which is 3
\`\`\`

That is one call per position, so \`fibonacci(75)\` makes 76 calls instead of millions of billions. The call stack is never deeper than 76 frames, well inside what JavaScript allows. \`fibonacci(78)\` is the last Fibonacci number a JavaScript number holds exactly.`,
  alternative: {
    code: `function fibonacci(n) {
  let current = 0;
  let next = 1;
  for (let i = 0; i < n; i++) {
    const sum = current + next;
    current = next;
    next = sum;
  }
  return current;
}
`,
    note: "The same walk as a loop: the two parameters become two variables that move one position along on each pass. Recursion that passes its running state along as arguments can always be rewritten as a loop like this.",
  },
});
