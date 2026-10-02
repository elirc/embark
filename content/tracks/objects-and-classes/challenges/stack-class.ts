import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call runStack. Leave it as it is.
function runStack(commands) {
  const stack = new Stack();
  const results = [];
  for (const [name, item] of commands) {
    if (name === "push") {
      stack.push(item);
    } else if (name === "size") {
      results.push(stack.size);
    } else {
      results.push(stack[name]());
    }
  }
  return results;
}
`;

export default defineChallenge({
  id: "stack-class",
  track: "objects-and-classes",
  title: "A stack class",
  difficulty: "easy",
  access: "pro",
  concepts: ["classes", "methods", "getters", "arrays"],
  statement: `A **stack** is a pile: you add items to the top and take them off the top, so the last item in is the first one out. Think of a pile of plates.

Finish the \`Stack\` class:

- \`push(item)\` puts \`item\` on top.
- \`pop()\` removes the top item and returns it. On an empty stack it returns \`null\`.
- \`peek()\` returns the top item **without** removing it. On an empty stack it returns \`null\`.
- \`size\` is a getter: how many items the stack holds.
- \`isEmpty()\` returns \`true\` when the stack holds nothing.

\`\`\`js
const plates = new Stack();
plates.push("blue");
plates.push("red");
console.log(plates.peek()); // red
console.log(plates.pop());  // red
console.log(plates.pop());  // blue
console.log(plates.pop());  // null
\`\`\`

The starter includes \`runStack(commands)\`. Each command is an array such as \`["push", 4]\`, \`["pop"]\`, \`["peek"]\`, \`["size"]\` or \`["isEmpty"]\`. It runs them on one new stack and returns what every command except \`push\` gave back. The tests call \`runStack\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`runStack([["push", 1], ["push", 2], ["pop"], ["peek"]])\` | \`[2, 1]\` |
| \`runStack([["push", "a"], ["size"], ["pop"], ["isEmpty"]])\` | \`[1, "a", true]\` |`,
  functionName: "runStack",
  starter: `class Stack {
  constructor() {
    this.items = [];
  }

  push(item) {
    this.items.push(item);
  }

  pop() {
    return this.items.shift();
  }

  peek() {
    return this.items[0];
  }

  get size() {
    return this.items.length;
  }

  isEmpty() {
    return this.items.length === 0;
  }
}
${DRIVER}`,
  visibleTests: [
    {
      args: [[["push", 1], ["push", 2], ["pop"], ["peek"]]],
      expected: [2, 1],
    },
    {
      args: [[["push", "a"], ["size"], ["pop"], ["isEmpty"]]],
      expected: [1, "a", true],
    },
  ],
  hiddenTests: [
    { args: [[["pop"], ["peek"]]], expected: [null, null], label: "an empty stack" },
    {
      args: [[["push", 7], ["peek"], ["peek"], ["size"]]],
      expected: [7, 7, 1],
      label: "peek does not remove",
    },
    {
      args: [
        [
          ["push", 1],
          ["push", 2],
          ["push", 3],
          ["pop"],
          ["pop"],
          ["push", 4],
          ["pop"],
          ["pop"],
          ["pop"],
        ],
      ],
      expected: [3, 2, 4, 1, null],
      label: "last in, first out",
    },
    { args: [[["size"], ["isEmpty"]]], expected: [0, true], label: "a brand new stack" },
    {
      args: [[["push", 0], ["push", ""], ["size"], ["pop"], ["pop"], ["isEmpty"]]],
      expected: [2, "", 0, true],
      label: "items that are falsy",
    },
  ],
  solution: `class Stack {
  constructor() {
    this.items = [];
  }

  push(item) {
    this.items.push(item);
  }

  pop() {
    if (this.isEmpty()) {
      return null;
    }
    return this.items.pop();
  }

  peek() {
    if (this.isEmpty()) {
      return null;
    }
    return this.items[this.items.length - 1];
  }

  get size() {
    return this.items.length;
  }

  isEmpty() {
    return this.items.length === 0;
  }
}
${DRIVER}`,
  explanation: `The array's **end** is the top of the stack. \`push\` adds to the end and \`pop\` takes from the end, so the last item in is the first out. The starter used \`shift()\` and index \`0\`, which work on the **start** of the array: that is a queue (first in, first out), not a stack.

\`peek\` reads the last item, at index \`length - 1\`, without changing the array.

Both \`pop\` and \`peek\` ask \`this.isEmpty()\` first. On an empty array, \`pop()\` and reading past the end give \`undefined\`, so the guard is what turns "nothing there" into the \`null\` the rules ask for. Testing emptiness, rather than whether the item is truthy, keeps \`0\` and \`""\` working as real items.

Methods can call each other through \`this\`, which keeps the "is it empty?" rule in one place.`,
  alternative: {
    code: `class Stack {
  #items = [];

  push(item) {
    this.#items.push(item);
  }

  pop() {
    return this.isEmpty() ? null : this.#items.pop();
  }

  peek() {
    return this.isEmpty() ? null : this.#items.at(-1);
  }

  get size() {
    return this.#items.length;
  }

  isEmpty() {
    return this.size === 0;
  }
}
${DRIVER}`,
    note: "A private field, `#items`, means code outside the class cannot reach in and reorder the array, so the stack can only be changed through push and pop. The field is set where it is declared, so no constructor is needed. `at(-1)` reads the last item.",
  },
});
