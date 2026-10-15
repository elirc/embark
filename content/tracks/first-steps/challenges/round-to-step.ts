import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "round-to-step",
  track: "first-steps",
  title: "Round to the nearest step",
  difficulty: "medium",
  access: "free",
  concepts: ["numbers", "arithmetic", "rounding", "math-helpers"],
  statement: `A slider only stops at multiples of a step: with a step of 5 it stops at 0, 5, 10, 15 and so on. When you let go, it jumps to the nearest stop.

Finish the function \`roundToStep(n, step)\` so it returns the multiple of \`step\` that is nearest to \`n\`. Exactly halfway rounds up.

| Call | Returns |
| --- | --- |
| \`roundToStep(17, 5)\` | \`15\` |
| \`roundToStep(18, 5)\` | \`20\` |
| \`roundToStep(130, 25)\` | \`125\` |

\`step\` is always more than 0, and may be a decimal. \`Math.round\` only rounds to whole numbers. Think about how many steps fit into \`n\`.`,
  functionName: "roundToStep",
  starter: `function roundToStep(n, step) {
  // 1. Work out how many steps fit into n.
  // 2. Round that to a whole number of steps.
  // 3. Turn the steps back into a value.
  return Math.round(n);
}
`,
  visibleTests: [
    { args: [17, 5], expected: 15 },
    { args: [18, 5], expected: 20 },
    { args: [130, 25], expected: 125 },
  ],
  hiddenTests: [
    { args: [40, 10], expected: 40, label: "already on a stop" },
    { args: [0, 10], expected: 0, label: "zero" },
    { args: [12.5, 5], expected: 15, label: "exactly halfway rounds up" },
    { args: [-7, 5], expected: -5, label: "a negative number" },
    { args: [2.4, 0.5], expected: 2.5, label: "a decimal step" },
    { args: [99, 100], expected: 100, label: "a step larger than most of the number" },
  ],
  solution: `function roundToStep(n, step) {
  const steps = Math.round(n / step);
  return steps * step;
}
`,
  explanation: `Count in steps instead of in ones. \`n / step\` says how many steps \`n\` is: \`18 / 5\` is \`3.6\` steps. \`Math.round\` turns that into the nearest whole number of steps, \`4\`, and multiplying by the step size turns it back into a value, \`20\`.

It is the same trick as rounding to one decimal place, where the step is \`0.1\`. Using \`n - (n % step)\` instead only ever rounds **down**, so \`18\` would become \`15\`.`,
  alternative: {
    code: `function roundToStep(n, step) {
  return Math.floor(n / step + 0.5) * step;
}
`,
    note: "Adding a half and then rounding down is how Math.round works inside: anything from x.5 upwards crosses into the next whole number. Writing it out shows why exactly halfway goes up.",
  },
});
