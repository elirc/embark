import { defineChallenge } from "@/lib/content/define";

const path = ["body", "form", "button"];

export default defineChallenge({
  id: "dispatch-order",
  track: "the-dom",
  title: "Who hears the click first?",
  difficulty: "hard",
  access: "pro",
  concepts: ["events", "bubbling", "capturing", "arrays", "objects", "loops"],
  statement: `When you click a button inside a form, the click does not happen only on the button. The event travels down from the outermost element to the button and then back up again, and listeners along the way run in a fixed order. Write \`dispatchOrder(path, listeners)\`, a simulator that works out that order.

- \`path\` lists the elements the event passes through, from the outermost to the one that was clicked (the **target**), for example \`["body", "form", "button"]\`.
- \`listeners\` is an array of objects such as \`{ on: "form", name: "checkForm" }\`. Two optional fields: \`capture: true\` means the listener was added with \`{ capture: true }\`, and \`stop: true\` means it calls \`event.stopPropagation()\`.

Return the \`name\`s of the listeners that run, in the order they run. The event makes these **visits**, one after another:

1. **Capture phase:** each element of \`path\` from the first to the target. Each visit runs that element's capture listeners.
2. **Bubble phase:** each element from the target back to the first. Each visit runs that element's other listeners (the ones without \`capture: true\`).

So the target is visited twice: once for its capture listeners, then once for the others. Within one visit, listeners run in the order they appear in \`listeners\`.

When a listener with \`stop: true\` runs, the rest of **that visit** still runs, but no later visit happens.

\`\`\`js
dispatchOrder(["body", "form", "button"], [
  { on: "body", name: "bodyCapture", capture: true },
  { on: "body", name: "bodyBubble" },
  { on: "button", name: "save" },
]);
// ["bodyCapture", "save", "bodyBubble"]
\`\`\`

Listeners on elements that are not in \`path\` never run.`,
  functionName: "dispatchOrder",
  starter: `function dispatchOrder(path, listeners) {
  const order = [];
  // This only bubbles: from the target up to the first element.
  // It ignores capture and stop.
  for (let i = path.length - 1; i >= 0; i--) {
    for (const listener of listeners) {
      if (listener.on === path[i]) {
        order.push(listener.name);
      }
    }
  }
  return order;
}
`,
  visibleTests: [
    {
      args: [
        path,
        [
          { on: "button", name: "save" },
          { on: "form", name: "checkForm" },
          { on: "body", name: "logClick" },
        ],
      ],
      expected: ["save", "checkForm", "logClick"],
    },
    {
      args: [
        path,
        [
          { on: "body", name: "bodyCapture", capture: true },
          { on: "body", name: "bodyBubble" },
          { on: "button", name: "save" },
        ],
      ],
      expected: ["bodyCapture", "save", "bodyBubble"],
    },
    {
      args: [
        path,
        [
          { on: "button", name: "save", stop: true },
          { on: "button", name: "count" },
          { on: "form", name: "checkForm" },
        ],
      ],
      expected: ["save", "count"],
    },
  ],
  hiddenTests: [
    { args: [path, []], expected: [], label: "no listeners at all" },
    {
      args: [
        path,
        [
          { on: "nav", name: "menu" },
          { on: "form", name: "checkForm" },
        ],
      ],
      expected: ["checkForm"],
      label: "a listener on an element the event does not pass through",
    },
    {
      args: [
        path,
        [
          { on: "form", name: "first" },
          { on: "button", name: "save" },
          { on: "form", name: "second" },
        ],
      ],
      expected: ["save", "first", "second"],
      label: "two listeners on one element run in the order they were added",
    },
    {
      args: [
        path,
        [
          { on: "button", name: "late" },
          { on: "button", name: "early", capture: true },
          { on: "form", name: "formCapture", capture: true },
        ],
      ],
      expected: ["formCapture", "early", "late"],
      label: "at the target, capture listeners run first",
    },
    {
      args: [
        path,
        [
          { on: "body", name: "guard", capture: true, stop: true },
          { on: "body", name: "alsoGuard", capture: true },
          { on: "button", name: "save" },
          { on: "body", name: "bodyBubble" },
        ],
      ],
      expected: ["guard", "alsoGuard"],
      label: "stopped during the capture phase",
    },
    {
      args: [
        ["button"],
        [
          { on: "button", name: "after" },
          { on: "button", name: "before", capture: true, stop: true },
        ],
      ],
      expected: ["before"],
      label: "stopping in the target's capture visit skips its bubble visit",
    },
  ],
  solution: `function runVisit(element, capture, listeners, order) {
  let stopped = false;
  for (const listener of listeners) {
    const isCapture = listener.capture === true;
    if (listener.on === element && isCapture === capture) {
      order.push(listener.name);
      if (listener.stop === true) {
        stopped = true;
      }
    }
  }
  return stopped;
}

function dispatchOrder(path, listeners) {
  const order = [];
  for (let i = 0; i < path.length; i++) {
    if (runVisit(path[i], true, listeners, order)) {
      return order;
    }
  }
  for (let i = path.length - 1; i >= 0; i--) {
    if (runVisit(path[i], false, listeners, order)) {
      return order;
    }
  }
  return order;
}
`,
  explanation: `The solution follows the visits exactly: one loop down the path for the capture phase, one loop back up for the bubble phase. A helper, \`runVisit\`, runs one visit. It pushes the matching listeners' names in array order and reports whether any of them stopped the event.

Three details make the order right:

- \`listener.capture === true\` turns a missing \`capture\` field into \`false\`, so each listener belongs to exactly one kind of visit.
- \`stopped\` is only checked **after** the whole visit, which is why \`count\` still runs after \`save\` stops the event: both listen on the same element.
- \`return order\` ends both loops at once when a visit stopped the event.

In the browser, \`event.target\` is the last element of \`path\` throughout, while \`event.currentTarget\` is the element of the current visit. Bubbling is what makes **event delegation** work: one listener on a list hears clicks on every item, because each click bubbles up through the list.`,
  alternative: {
    code: `function dispatchOrder(path, listeners) {
  const visits = [
    ...path.map((element) => ({ element, capture: true })),
    ...[...path].reverse().map((element) => ({ element, capture: false })),
  ];
  const order = [];
  for (const visit of visits) {
    const running = listeners.filter(
      (l) => l.on === visit.element && (l.capture === true) === visit.capture,
    );
    order.push(...running.map((l) => l.name));
    if (running.some((l) => l.stop === true)) {
      break;
    }
  }
  return order;
}
`,
    note: "First build the full list of visits as data, then walk it once. filter picks the listeners for each visit and some asks whether any of them stopped the event. [...path].reverse() copies the path before reversing it, because reverse changes the array it is called on.",
  },
});
