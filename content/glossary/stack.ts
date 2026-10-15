import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "stack",
  title: "Stack (data structure)",
  commonWord: true,
  definition:
    "A collection that gives back the most recently added item first: last in, first out (LIFO). An array is a ready-made stack: `push` adds to the top, `pop` removes from the top, and `stack[stack.length - 1]` peeks. Both are O(1). Stacks match brackets, power undo, reverse sequences and, as the [call stack](/reference/call-stack), track running functions.",
  example: {
    files: {
      "main.js":
        'const stack = [];\nstack.push("first");\nstack.push("second");\nstack.push("third");\nconsole.log(stack[stack.length - 1]);\nconsole.log(stack.pop(), stack.pop());\nconsole.log(stack);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using `shift` to take from a stack, which takes the oldest item instead of the newest.",
    "Forgetting that `pop` on an empty stack gives back `undefined` instead of stopping with an error.",
  ],
  lessons: ["algorithms/stacks-and-queues"],
});
