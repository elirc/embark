import { defineLesson, mdx, text } from "@/lib/content/define";

const js = (name: string) => ({ "main.js": text(`code/${name}.js`) });

export default defineLesson({
  slug: "stacks-and-queues",
  track: "algorithms",
  title: "Stacks and queues",
  summary:
    "Use an array as a stack to match brackets, reverse and undo; see why shift makes a slow queue and build an O(1) queue with a head index; preview breadth-first search on a grid.",
  minutes: 30,
  access: "pro",
  concepts: ["stacks", "queues", "lifo", "fifo", "breadth-first-search", "big-o"],
  glossary: ["stack", "queue", "breadth-first-search"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-stacks.mdx"),
      example: { files: js("example-stack"), mode: "canvas" },
    },
    {
      kind: "exercise",
      exercise: {
        id: "balanced-brackets",
        type: "code",
        prompt:
          "Write `isBalanced(text)` with a stack. It gives back `true` when every `(`, `[` and `{` is closed by the matching kind of bracket, in the right order, and `false` otherwise. Ignore every other character. Counting brackets is not enough: `([)]` has two of each but is not balanced.",
        mode: "console",
        starter: js("brackets-starter"),
        solution: js("brackets-solution"),
        wrongExample: js("brackets-wrong"),
        checks: [
          {
            type: "call",
            fn: "isBalanced",
            args: ["(a[b]{c})"],
            expected: true,
            message: "Brackets closed in the reverse order they were opened are balanced.",
          },
          {
            type: "call",
            fn: "isBalanced",
            args: ["([)]"],
            expected: false,
            message:
              "A closing bracket must match the most recent unclosed opener, not just any opener.",
          },
          {
            type: "call",
            fn: "isBalanced",
            args: ["(("],
            expected: false,
            message: "Openers that are never closed make the text unbalanced.",
          },
          {
            type: "call",
            fn: "isBalanced",
            args: ["}{"],
            expected: false,
            message: "A closing bracket with nothing open before it makes the text unbalanced.",
          },
          {
            type: "call",
            fn: "isBalanced",
            args: [""],
            expected: true,
            message: "Text with no brackets at all is balanced.",
          },
          {
            type: "call",
            fn: "isBalanced",
            args: ["let x = {y: [1, 2]};"],
            expected: true,
            message: "Characters that are not brackets should be ignored.",
          },
        ],
        hints: [
          "Push every opening bracket. When you meet a closing one, the opener on top of the stack must be its partner.",
          'An object such as `{ ")": "(" }` gives each closer its opener. `pop()` on an empty stack gives `undefined`, which matches nothing. At the end the stack must be empty. See the section on stacks and [stack](/reference/stack).',
          'const openerOf = { ")": "(", "]": "[", "}": "{" };\nconst stack = [];\nfor (const ch of text) {\n  if (ch === "(" || ch === "[" || ch === "{") {\n    stack.____(ch);\n  } else if (ch in openerOf) {\n    if (stack.___() !== openerOf[ch]) {\n      return false;\n    }\n  }\n}\nreturn stack.length === _;',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "reverse-with-stack",
        type: "order",
        prompt:
          "Arrange the lines into a function that reverses a word with a stack (push every letter, then pop them all), followed by a line that prints `kcats`. One line is not needed.",
        mode: "console",
        lines: [
          "function reverseWithStack(word) {",
          "  const stack = [];",
          "  for (const ch of word) stack.push(ch);",
          '  let out = "";',
          "  while (stack.length > 0) out += stack.pop();",
          "  return out;",
          "} // end reverseWithStack",
          'console.log(reverseWithStack("stack"));',
          "  while (stack.length > 0) out += stack.shift();",
        ],
        accepted: [
          [0, 1, 2, 3, 4, 5, 6, 7],
          [0, 1, 3, 2, 4, 5, 6, 7],
          [0, 3, 1, 2, 4, 5, 6, 7],
          [7, 0, 1, 2, 3, 4, 5, 6],
          [7, 0, 1, 3, 2, 4, 5, 6],
          [7, 0, 3, 1, 2, 4, 5, 6],
        ],
        wrongOrder: [0, 1, 2, 3, 8, 5, 6, 7],
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "kcats",
            message: "The program should print the word backwards.",
          },
        ],
        hints: [
          "Create the stack before filling it, and fill it before emptying it.",
          "`pop` takes from the same end `push` adds to, so the last letter comes out first; `shift` would take from the other end. See the section on stacks and [stack](/reference/stack).",
          'function reverseWithStack(word) {\n  const stack = [];\n  for (const ch of word) stack.push(ch);\n  let out = "";\n  while (stack.length > 0) out += stack.___();\n  return out;\n} // end reverseWithStack\nconsole.log(reverseWithStack("stack"));',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "undo-stack",
        type: "blanks",
        prompt:
          "A tiny editor keeps an undo history. Before each change it saves the old text; `undo` puts back the most recent saved text and does nothing when there is nothing to undo. Fill in the blanks so the four lines show the text after typing, after one undo, after two more, and after an undo with an empty history.",
        mode: "console",
        starter: js("undo-blanks"),
        solution: js("undo-solution"),
        blanks: [
          { id: "save", answer: "push" },
          { id: "empty", answer: "0" },
          { id: "restore", answer: "pop" },
        ],
        wrongExample: js("undo-wrong"),
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Hello, world!\nHello, world\n[]\n[]",
            message:
              "Each undo should remove the most recent change, and an undo with nothing saved should leave the text alone.",
          },
        ],
        hints: [
          "The history is a stack: save at the top, restore from the top.",
          "`push` saves the old text; `pop` gives back the most recently saved one. An empty history has length 0. See the section on stacks and [stack](/reference/stack).",
          "history.____(text);\nif (history.length === _) {\ntext = history.___();",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-queues.mdx"),
      example: { files: js("example-queue"), mode: "canvas" },
    },
    {
      kind: "exercise",
      exercise: {
        id: "stack-or-queue",
        type: "predict",
        prompt:
          "The same three letters go into a stack and a queue. Type the three lines the program prints, then run it to check.",
        mode: "console",
        starter: js("predict"),
        solution: js("predict"),
        answer: "c a\nd b\nb c",
        wrongAnswer: "c a\nd c\nb c",
        hints: [
          "`pop` takes the newest item from the stack; `shift` takes the oldest item from the queue.",
          "After the first line the stack holds a, b and the queue holds b, c. Then d goes on the end of both. See the sections on stacks and queues and [queue](/reference/queue).",
          "c a\nd _\n_ c",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "print-in-order",
        type: "fix",
        prompt:
          "Print jobs should come out in the order they were submitted, and each job should leave the list once it is printed. Instead the first batch comes out backwards. Fix `printAll` so the jobs list behaves as a queue.",
        mode: "console",
        starter: js("jobs-starter"),
        solution: js("jobs-solution"),
        wrongExample: js("jobs-wrong"),
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "report, photo, ticket\nposter",
            message:
              "Each batch should print in the order the jobs were submitted, and printed jobs should not print again.",
          },
          {
            type: "value",
            name: "jobs",
            expected: [],
            message: "After printing, the jobs list should be empty.",
          },
        ],
        hints: [
          "Which end of the array does `pop` take from? Which end holds the oldest job?",
          "A queue takes from the front. `shift` removes and gives back the first item. See the section on queues and [queue](/reference/queue).",
          "done.push(jobs._____());",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "head-index-queue",
        type: "code",
        prompt:
          "Complete the `Queue` class without `shift`: `enqueue(item)` adds at the back, `dequeue()` gives back the front item and moves `head` on (or gives back `undefined` when the queue is empty, without moving `head`), and the `size` getter says how many items are waiting. `runQueue` at the bottom drives your class for the checks.",
        mode: "console",
        starter: js("queue-starter"),
        solution: js("queue-solution"),
        wrongExample: js("queue-wrong"),
        checks: [
          {
            type: "call",
            fn: "runQueue",
            args: [
              [["enqueue", "a"], ["enqueue", "b"], ["dequeue"], ["enqueue", "c"], ["dequeue"]],
            ],
            expected: ["a", "b", 1],
            message:
              "Items should come out oldest first, and size should count only the items still waiting.",
          },
          {
            type: "call",
            fn: "runQueue",
            args: [
              [
                ["enqueue", 1],
                ["enqueue", 2],
                ["enqueue", 3],
                ["dequeue"],
                ["dequeue"],
                ["dequeue"],
              ],
            ],
            expected: [1, 2, 3, 0],
            message: "Every enqueued item should come out once, in order, leaving size 0.",
          },
          {
            type: "call",
            fn: "runQueue",
            args: [[["dequeue"]]],
            expected: ["empty", 0],
            message: "dequeue on an empty queue should give back undefined, and size should be 0.",
          },
          {
            type: "call",
            fn: "runQueue",
            args: [[["dequeue"], ["enqueue", "x"], ["dequeue"]]],
            expected: ["empty", "x", 0],
            message:
              "A dequeue on an empty queue should not move head, so items added later still come out.",
          },
          {
            type: "call",
            fn: "runQueue",
            args: [[]],
            expected: [0],
            message: "A new queue should have size 0.",
          },
          {
            type: "structure",
            rule: "lacks",
            construct: { is: "methodCall", name: "shift" },
            message: "Keep the items where they are: move head instead of calling shift.",
          },
        ],
        hints: [
          "`items` only ever grows at the back. `head` is the index of the front item.",
          "Size is `this.items.length - this.head`. In `dequeue`, check for an empty queue first, then read `this.items[this.head]` and add 1 to `head`. See the section on queues and [queue](/reference/queue).",
          "enqueue(item) {\n  this.items.____(item);\n}\n\ndequeue() {\n  if (this.size === 0) {\n    return undefined;\n  }\n  const item = this.items[this.____];\n  this.head++;\n  return item;\n}\n\nget size() {\n  return this.items.length - this.____;\n}",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "lifo",
      prompt: "You push 1, then 2, then 3 onto a stack and pop once. What comes out?",
      options: [
        {
          id: "a",
          text: "`3`",
          explanation: "Right. A stack gives back the most recently added item first.",
        },
        {
          id: "b",
          text: "`1`",
          explanation: "No. The oldest item comes out first from a queue, not a stack.",
        },
        {
          id: "c",
          text: "`2`",
          explanation: "No. 2 is under 3; it comes out on the next pop.",
        },
        {
          id: "d",
          text: "`undefined`",
          explanation: "No. `pop` gives back `undefined` only when the stack is empty.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "shift-cost",
      prompt: "Why is `shift` an O(n) way to take from the front of a queue?",
      options: [
        {
          id: "a",
          text: "Every remaining item moves down one index",
          explanation: "Right. The array keeps index 0 at the front, so the rest has to move.",
        },
        {
          id: "b",
          text: "It searches the array for the oldest item",
          explanation: "No. It knows the front is index 0; the cost is moving the others.",
        },
        {
          id: "c",
          text: "It copies the whole array to a new one",
          explanation: "No. The array is changed in place, but its items still have to move.",
        },
        {
          id: "d",
          text: "It is not; shift is always O(1)",
          explanation:
            "No. Only removing from the end, as `pop` does, leaves the other items in place.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "pick-structure",
      prompt: "Which job needs a queue rather than a stack?",
      options: [
        {
          id: "a",
          text: "Serving customers in the order they arrived",
          explanation: "Right. First in, first out is exactly what a queue gives.",
        },
        {
          id: "b",
          text: "Undoing the most recent change",
          explanation: "No. Undo needs the newest saved state first, which is a stack.",
        },
        {
          id: "c",
          text: "Checking that brackets are closed in the right order",
          explanation: "No. The most recent opener must close first, which is a stack.",
        },
        {
          id: "d",
          text: "Reversing a word",
          explanation: "No. Popping everything from a stack gives the reverse order.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "head-size",
      prompt:
        'A head-index queue has `items = ["a", "b", "c", "d"]` and `head = 3`. How many items are waiting?',
      options: [
        {
          id: "a",
          text: "1",
          explanation: "Right. `items.length - head` is 4 - 3: only `d` is still waiting.",
        },
        {
          id: "b",
          text: "4",
          explanation: "No. The first three were already dequeued; they just were not removed.",
        },
        {
          id: "c",
          text: "3",
          explanation: "No. 3 is how many have been dequeued, not how many wait.",
        },
        {
          id: "d",
          text: "0",
          explanation: "No. `head` points at `d`, which has not been dequeued yet.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "bfs-order",
      prompt: "Why does the grid preview colour cells in rings of equal distance?",
      options: [
        {
          id: "a",
          text: "The queue hands out cells in the order they were found, so nearer cells always come first",
          explanation:
            "Right. Every cell one step away is queued before any cell two steps away, so it is handled first.",
        },
        {
          id: "b",
          text: "The cells are sorted by distance before colouring",
          explanation: "No. Nothing is sorted; the arrival order of the queue does the work.",
        },
        {
          id: "c",
          text: "A stack would give the same rings",
          explanation:
            "No. A stack would follow the newest cell first and wander deep in one direction.",
        },
        {
          id: "d",
          text: "The grid colours cells in rings by itself",
          explanation: "No. The grid only colours the cells the program sets.",
        },
      ],
      correct: ["a"],
    },
  ],
});
