import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "bound-tally",
  track: "objects-and-classes",
  title: "Keep this in a callback",
  difficulty: "easy",
  access: "pro",
  concepts: ["this", "call-apply-bind", "callbacks", "methods"],
  statement: `\`totalPoints(points)\` should add up an array of numbers with the help of a small \`tally\` object. The object's \`add\` method uses \`this\` to update the tally's own \`total\`.

\`\`\`js
totalPoints([1, 2, 3]); // 6
totalPoints([10]);      // 10
totalPoints([]);        // 0
\`\`\`

Right now it crashes with a **TypeError** as soon as there is a number to add. Fix \`totalPoints\` so it returns the total. Keep \`add\` as a method that uses \`this\`: the bug is in how the method is handed to \`forEach\`, not in the method.

Remember: \`this\` is decided by **how** a function is called. \`tally.add(5)\` sets \`this\` to \`tally\`. Passing \`tally.add\` somewhere else hands over the function on its own, and when \`forEach\` later calls it as a plain function, \`this\` is \`undefined\`.`,
  functionName: "totalPoints",
  starter: `function totalPoints(points) {
  const tally = {
    total: 0,
    add(n) {
      this.total = this.total + n;
    },
  };
  points.forEach(tally.add);
  return tally.total;
}
`,
  visibleTests: [
    { args: [[1, 2, 3]], expected: 6 },
    { args: [[10]], expected: 10 },
    { args: [[]], expected: 0 },
  ],
  hiddenTests: [
    { args: [[5, -2, -3]], expected: 0, label: "negative points" },
    { args: [[0.5, 0.25]], expected: 0.75, label: "parts of a point" },
    { args: [[4, 4, 4, 4, 4]], expected: 20, label: "the same score five times" },
    { args: [[100, 0, 0]], expected: 100, label: "zeros add nothing" },
  ],
  solution: `function totalPoints(points) {
  const tally = {
    total: 0,
    add(n) {
      this.total = this.total + n;
    },
  };
  points.forEach(tally.add.bind(tally));
  return tally.total;
}
`,
  explanation: `\`tally.add\` without brackets is just the function. It does not remember which object it came from. \`forEach\` calls it as \`add(n)\`, a plain call with nothing before the dot, so inside it \`this\` is \`undefined\` (code in a module runs in strict mode). Reading \`this.total\` then throws \`TypeError: Cannot read properties of undefined\`. With an empty array, \`forEach\` never calls the method, which is why only that case already worked.

\`bind\` fixes it. \`tally.add.bind(tally)\` returns a **new** function whose \`this\` is always \`tally\`, however it is called later. Handing that to \`forEach\` keeps every call pointed at the right object.

This "lost \`this\`" bug appears whenever a method is passed as a callback: to \`forEach\`, to \`setTimeout\`, or to an event listener.`,
  alternative: {
    code: `function totalPoints(points) {
  const tally = {
    total: 0,
    add(n) {
      this.total = this.total + n;
    },
  };
  points.forEach((n) => tally.add(n));
  return tally.total;
}
`,
    note: "Wrap the call in an arrow function instead. The arrow is the callback, and inside it `tally.add(n)` is an ordinary method call with `tally` before the dot, so `this` is right. This is the most common fix in practice. `forEach` also takes a second argument used as `this` for the callback: `points.forEach(tally.add, tally)`.",
  },
});
