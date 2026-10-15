import { defineChallenge } from "@/lib/content/define";

const STEPS = `// Ready-made steps. Leave them as they are.
function stepNamed(name) {
  if (name === "double") {
    return (n) => n * 2;
  }
  if (name === "increment") {
    return (n) => n + 1;
  }
  if (name === "square") {
    return (n) => n * n;
  }
  if (name === "negate") {
    return (n) => -n;
  }
  return (n) => n / 2;
}

// The tests call runSteps. Leave it as it is.
function runSteps(value, a, b, c) {
  if (a === undefined) {
    return pipe()(value);
  }
  if (b === undefined) {
    return pipe(stepNamed(a))(value);
  }
  if (c === undefined) {
    return pipe(stepNamed(a), stepNamed(b))(value);
  }
  return pipe(stepNamed(a), stepNamed(b), stepNamed(c))(value);
}
`;

export default defineChallenge({
  id: "pipe-steps",
  track: "functions",
  title: "A pipeline of steps",
  difficulty: "medium",
  access: "pro",
  concepts: ["functions", "rest-parameters", "higher-order-functions", "closures"],
  statement: `Write \`pipe(...steps)\`. It takes any number of one-argument functions and returns a **new function**. The new function takes a value, passes it to the first step, passes that result to the second step, and so on, and returns what the last step gives back.

With no steps at all, the new function returns the value unchanged.

\`\`\`js
const addThenDouble = pipe((n) => n + 1, (n) => n * 2);
addThenDouble(3); // 8: first 3 + 1, then 4 * 2
\`\`\`

The starter has steps called \`"double"\`, \`"increment"\`, \`"square"\`, \`"negate"\` and \`"half"\`, and a function \`runSteps(value, a, b, c)\` that builds a pipeline from up to three step names and runs it. The tests call \`runSteps\`.

| Call | Returns |
| --- | --- |
| \`runSteps(3, "double", "increment")\` | \`7\` |
| \`runSteps(3, "increment", "double")\` | \`8\` |
| \`runSteps(5)\` | \`5\` |`,
  functionName: "runSteps",
  starter: `function pipe(...steps) {
  // 1. Return a new function that takes a value.
  // 2. Inside it, pass the value through each step, first to last.
  // 3. Return what the last step gives back.
  return (value) => value;
}

${STEPS}`,
  visibleTests: [
    { args: [3, "double", "increment"], expected: 7 },
    { args: [3, "increment", "double"], expected: 8 },
    { args: [5], expected: 5 },
  ],
  hiddenTests: [
    { args: [2, "square"], expected: 4, label: "a single step" },
    { args: [2, "square", "square", "square"], expected: 256, label: "the same step three times" },
    { args: [4, "negate", "increment", "double"], expected: -6, label: "order matters with three steps" },
    { args: [10, "half", "half"], expected: 2.5, label: "a decimal result" },
    { args: [0, "increment", "negate", "square"], expected: 1, label: "starting from zero" },
  ],
  solution: `function pipe(...steps) {
  return function (value) {
    let result = value;
    for (let i = 0; i < steps.length; i++) {
      result = steps[i](result);
    }
    return result;
  };
}

${STEPS}`,
  explanation: `\`pipe\` does no work itself. It only **returns** a function, and that function still sees \`steps\` later, because it closes over the variables of the call that made it.

When the pipeline runs, \`result\` starts as the value and every step replaces it with its own answer: \`result = steps[i](result)\`. Starting \`result\` at the value is also what makes an empty pipeline return the value unchanged.

The direction matters: \`increment\` then \`double\` turns 3 into 8, while \`double\` then \`increment\` gives 7. Looping from the last step to the first is a different tool, usually called \`compose\`.`,
  alternative: {
    code: `function pipe(...steps) {
  let combined = (value) => value;
  for (let i = 0; i < steps.length; i++) {
    const before = combined;
    const step = steps[i];
    combined = (value) => step(before(value));
  }
  return combined;
}

${STEPS}`,
    note: "Build the pipeline one link at a time: each new function first runs everything so far, then one more step. before and step are consts made fresh on every pass, so each link remembers its own pair. Reading combined instead of before inside the arrow would make it call itself forever.",
  },
});
