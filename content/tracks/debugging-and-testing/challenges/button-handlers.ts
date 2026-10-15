import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call clickAll. Leave it as it is.
function clickAll(labels) {
  const handlers = makeHandlers(labels);
  return handlers.map((handler) => handler());
}
`;

export default defineChallenge({
  id: "button-handlers",
  track: "debugging-and-testing",
  title: "Every button says the same thing",
  difficulty: "medium",
  access: "pro",
  concepts: ["closures", "block-scope", "loops", "debugging"],
  statement: `A toolbar makes one click handler per button. \`makeHandlers(labels)\` returns an array of functions, one per label. Calling the handler at index \`i\` should return the label and the button's number, counting from 1:

\`\`\`js
const handlers = makeHandlers(["Save", "Undo"]);
handlers[0](); // "Save clicked (button 1)"
handlers[1](); // "Undo clicked (button 2)"
\`\`\`

In the starter, **every** button says \`"undefined clicked (button 3)"\`. Find the bug and fix it.

A hint for your investigation: the handlers do not run while the loop runs. They run later, when someone clicks. Ask what the variables they use hold **at that moment**.

The starter includes \`clickAll(labels)\`, which makes the handlers and calls each one in order. The tests call \`clickAll\`. Leave it as it is.`,
  functionName: "clickAll",
  starter: `function makeHandlers(labels) {
  const handlers = [];
  let i = 0;
  while (i < labels.length) {
    handlers.push(() => \`\${labels[i]} clicked (button \${i + 1})\`);
    i += 1;
  }
  return handlers;
}
${DRIVER}`,
  visibleTests: [
    {
      args: [["Save", "Undo", "Print"]],
      expected: ["Save clicked (button 1)", "Undo clicked (button 2)", "Print clicked (button 3)"],
    },
    { args: [["OK"]], expected: ["OK clicked (button 1)"] },
  ],
  hiddenTests: [
    { args: [[]], expected: [], label: "no buttons" },
    {
      args: [["Bold", "Italic", "Bold", "Link"]],
      expected: [
        "Bold clicked (button 1)",
        "Italic clicked (button 2)",
        "Bold clicked (button 3)",
        "Link clicked (button 4)",
      ],
      label: "the same label twice",
    },
    {
      args: [["Zoom in", "Zoom out"]],
      expected: ["Zoom in clicked (button 1)", "Zoom out clicked (button 2)"],
      label: "labels with spaces",
    },
  ],
  solution: `function makeHandlers(labels) {
  const handlers = [];
  for (let i = 0; i < labels.length; i += 1) {
    handlers.push(() => \`\${labels[i]} clicked (button \${i + 1})\`);
  }
  return handlers;
}
${DRIVER}`,
  explanation: `Each handler is a **closure**: it remembers the variables around it, not their values at the moment it was made. In the starter, \`i\` is declared **once**, above the loop, so all the handlers share that one variable. By the time anyone calls a handler, the loop has finished and \`i\` equals \`labels.length\`. Every handler reads \`labels[labels.length]\`, which is \`undefined\`, and the same button number.

\`for (let i = 0; ...)\` behaves differently: a \`let\` declared in the head of a \`for\` loop gets a **fresh copy for each pass** of the loop. Each handler closes over its own \`i\`, which never changes after that pass.

Another fix keeps the \`while\` loop and copies what each handler needs into a \`const\` declared inside the loop body: a block-scoped variable is new on every pass.

\`\`\`js
while (i < labels.length) {
  const label = labels[i];
  const number = i + 1;
  handlers.push(() => \`\${label} clicked (button \${number})\`);
  i += 1;
}
\`\`\`

When a callback shows "the last value" or a value one past the end, look for a variable that is shared by all the callbacks and changed after they were made.`,
  alternative: {
    code: `function makeHandlers(labels) {
  return labels.map((label, i) => () => \`\${label} clicked (button \${i + 1})\`);
}
${DRIVER}`,
    note: "map calls its callback once per label, and each call has its own label and i parameters. The arrow function returned from each call closes over those, so no variable is shared.",
  },
});
