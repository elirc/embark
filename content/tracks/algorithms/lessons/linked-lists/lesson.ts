import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

interface ListNode {
  value: unknown;
  next: ListNode | null;
}

/** A linked list of `values` as plain nodes, for check arguments and expected values. */
const list = (...values: unknown[]): ListNode | null =>
  values.reduceRight<ListNode | null>((next, value) => ({ value, next }), null);

const SHOW = [
  "function show(head) {",
  '  let text = "";',
  "  let node = head;",
  "  while (node !== null) {",
  '    text += node.value + " → ";',
  "    node = node.next;",
  "  }",
  '  return text + "null";',
  "}",
];

const TO_ARRAY_USE = [
  "",
  "const lights = {",
  '  value: "red",',
  '  next: { value: "amber", next: { value: "green", next: null } },',
  "};",
  'console.log(toArray(lights).join(" → "));',
];

const FROM_ARRAY_USE = ["", 'console.log(fromArray(["a", "b", "c"]));'];

const REMOVE_USE = [
  "",
  ...SHOW,
  "",
  "const makeList = () => ({ value: 1, next: { value: 2, next: { value: 3, next: null } } });",
  "console.log(show(removeFirst(makeList(), 2)));",
  "console.log(show(removeFirst(makeList(), 1)));",
  "console.log(show(removeFirst(null, 1)));",
];

const MIDDLE = [
  "function middle(head) {",
  "  let slow = head;",
  "  let fast = head;",
  "  while (fast !== null && fast.next !== null) {",
  "    slow = slow.next;",
  "    fast = fast.next.next;",
  "  }",
  "  return slow.value;",
  "}",
];

const MIDDLE_PREDICT = js(
  ...MIDDLE,
  "",
  "function build(items) {",
  "  let head = null;",
  "  for (let i = items.length - 1; i >= 0; i--) {",
  "    head = { value: items[i], next: head };",
  "  }",
  "  return head;",
  "}",
  "",
  "console.log(middle(build([10, 20, 30, 40])));",
  "console.log(middle(build([5, 6])));",
  "console.log(middle(build([8])));",
);

const REVERSE_USE = [
  "",
  ...SHOW,
  "",
  "const digits = { value: 1, next: { value: 2, next: { value: 3, next: null } } };",
  "console.log(show(reverse(digits)));",
];

export default defineLesson({
  slug: "linked-lists",
  track: "algorithms",
  title: "Linked lists",
  summary:
    "Build a list out of nodes that point to each other: traverse it, insert and remove by moving arrows, reverse it in one walk and find its middle with two pointers.",
  minutes: 30,
  access: "pro",
  concepts: ["linked-lists", "nodes", "references", "traversal", "two-pointers", "data-structures"],
  glossary: ["linked-list", "list-node"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-nodes-and-links.mdx"),
      example: {
        files: {
          "main.js": js(
            'const third = { value: "Harbor", next: null };',
            'const second = { value: "Bridge", next: third };',
            'const head = { value: "Station", next: second };',
            "",
            "let node = head;",
            "while (node !== null) {",
            "  console.log(node.value);",
            "  node = node.next;",
            "}",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "to-array",
        type: "code",
        prompt:
          "Write `toArray(head)`: walk the list from `head` to the end and return an array of its values, in order. An empty list, `null`, gives an empty array. The line at the bottom should print `red → amber → green`.",
        mode: "console",
        starter: {
          "main.js": js("function toArray(head) {", "  // your code here", "}", ...TO_ARRAY_USE),
        },
        solution: {
          "main.js": js(
            "function toArray(head) {",
            "  const values = [];",
            "  let node = head;",
            "  while (node !== null) {",
            "    values.push(node.value);",
            "    node = node.next;",
            "  }",
            "  return values;",
            "}",
            ...TO_ARRAY_USE,
          ),
        },
        wrongExample: {
          "main.js": js(
            "function toArray(head) {",
            "  const values = [];",
            "  let node = head;",
            "  while (node.next !== null) {",
            "    values.push(node.value);",
            "    node = node.next;",
            "  }",
            "  return values;",
            "}",
            ...TO_ARRAY_USE,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "toArray",
            args: [null],
            expected: [],
            message: "An empty list (null) should give an empty array, without an error.",
          },
          {
            type: "call",
            fn: "toArray",
            args: [list("red", "amber", "green")],
            expected: ["red", "amber", "green"],
            message:
              "A list of three nodes should give all three values, from the head to the tail.",
          },
          {
            type: "call",
            fn: "toArray",
            args: [list(7)],
            expected: [7],
            message: "A list with a single node should give an array with that one value.",
          },
        ],
        hints: [
          "Start a variable at the head and move it along one node at a time, collecting each value.",
          "Loop while the current node is not `null`, push its `value`, then step to `node.next`. Testing `node.next` instead skips the tail. See the section on nodes and links and [linked list](/reference/linked-list).",
          "const values = [];\nlet node = head;\nwhile (node !== ____) {\n  values.push(node._____);\n  node = node.____;\n}\nreturn values;",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "from-array",
        type: "code",
        prompt:
          "Now go the other way. Write `fromArray(items)`, which builds a linked list of the items in the same order and returns its head. An empty array gives `null`. Building from the back is easiest: each new node goes in front of the list you have so far.",
        mode: "console",
        starter: {
          "main.js": js(
            "function fromArray(items) {",
            "  // your code here",
            "}",
            ...FROM_ARRAY_USE,
          ),
        },
        solution: {
          "main.js": js(
            "function fromArray(items) {",
            "  let head = null;",
            "  for (let i = items.length - 1; i >= 0; i--) {",
            "    head = { value: items[i], next: head };",
            "  }",
            "  return head;",
            "}",
            ...FROM_ARRAY_USE,
          ),
        },
        wrongExample: {
          "main.js": js(
            "function fromArray(items) {",
            "  let head = null;",
            "  for (const item of items) {",
            "    head = { value: item, next: head };",
            "  }",
            "  return head;",
            "}",
            ...FROM_ARRAY_USE,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "fromArray",
            args: [[]],
            expected: null,
            message: "An empty array should give an empty list, which is null.",
          },
          {
            type: "call",
            fn: "fromArray",
            args: [[5]],
            expected: list(5),
            message: "One item should give one node whose next is null.",
          },
          {
            type: "call",
            fn: "fromArray",
            args: [[1, 2, 3]],
            expected: list(1, 2, 3),
            message:
              "The list should keep the array's order: the head holds the first item and the tail the last.",
          },
        ],
        hints: [
          "Start with an empty list, `null`. Which item has to be added first if each new node goes in front?",
          "Walk the array from the last index down to 0, and each time make a node whose `next` is the current head. Walking forwards with the same line gives the list backwards. See the section on inserting and removing and [list node](/reference/list-node).",
          "let head = null;\nfor (let i = items.length - 1; i >= _; i--) {\n  head = { value: items[i], next: ____ };\n}\nreturn head;",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/04-inserting-and-removing.mdx"),
      example: {
        files: {
          "main.js": js(
            'const harbor = { value: "Harbor", next: null };',
            'let head = { value: "Station", next: harbor };',
            "",
            "// Insert Bridge after the head.",
            'const bridge = { value: "Bridge", next: head.next };',
            "head.next = bridge;",
            "",
            "// Remove the node after Bridge.",
            "bridge.next = bridge.next.next;",
            "",
            "// Insert Depot at the front.",
            'head = { value: "Depot", next: head };',
            "",
            "let node = head;",
            "while (node !== null) {",
            "  console.log(node.value);",
            "  node = node.next;",
            "}",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "remove-first",
        type: "fix",
        prompt:
          "`removeFirst(head, target)` should remove the first node whose value is `target` and return the head of the changed list. It works when the target sits in the middle. Run it: it never removes the head, and it crashes on an empty list. Fix both cases so all three lines print the right list.",
        mode: "console",
        starter: {
          "main.js": js(
            "function removeFirst(head, target) {",
            "  let node = head;",
            "  while (node.next !== null) {",
            "    if (node.next.value === target) {",
            "      node.next = node.next.next;",
            "      return head;",
            "    }",
            "    node = node.next;",
            "  }",
            "  return head;",
            "}",
            ...REMOVE_USE,
          ),
        },
        solution: {
          "main.js": js(
            "function removeFirst(head, target) {",
            "  if (head === null) {",
            "    return null;",
            "  }",
            "  if (head.value === target) {",
            "    return head.next;",
            "  }",
            "  let node = head;",
            "  while (node.next !== null) {",
            "    if (node.next.value === target) {",
            "      node.next = node.next.next;",
            "      return head;",
            "    }",
            "    node = node.next;",
            "  }",
            "  return head;",
            "}",
            ...REMOVE_USE,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "removeFirst",
            args: [list(1, 2, 3), 2],
            expected: list(1, 3),
            message: "Removing a value from the middle should still work.",
          },
          {
            type: "call",
            fn: "removeFirst",
            args: [list(1, 2, 3), 1],
            expected: list(2, 3),
            message:
              "When the head holds the target, the changed list should start at the second node.",
          },
          {
            type: "call",
            fn: "removeFirst",
            args: [null, 1],
            expected: null,
            message: "An empty list should come back as null, without an error.",
          },
          {
            type: "call",
            fn: "removeFirst",
            args: [list(1, 2, 3), 9],
            expected: list(1, 2, 3),
            message: "A value that is not in the list should leave the list as it was.",
          },
        ],
        hints: [
          "The loop only ever looks at `node.next`. Which node is never anyone's `next`?",
          "Deal with the special cases before the loop: an empty list has nothing to remove, and when the head holds the target the new head is the node after it. See the section on inserting and removing and [list node](/reference/list-node).",
          "if (head === ____) {\n  return null;\n}\nif (head.value === target) {\n  return head.____;\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/06-reverse-and-middle.mdx"),
      example: {
        files: {
          "main.js": js(
            ...MIDDLE,
            "",
            "const stops = {",
            '  value: "A",',
            '  next: { value: "B", next: { value: "C", next: { value: "D", next: { value: "E", next: null } } } },',
            "};",
            "console.log(middle(stops));",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "middle-predict",
        type: "predict",
        prompt:
          "This program uses the two-speed `middle` function on three lists: four items, two items and one item. A list with an even number of nodes has two middles. Which one does `slow` stop on? Type the three lines it prints, then run it to check.",
        mode: "console",
        starter: { "main.js": MIDDLE_PREDICT },
        solution: { "main.js": MIDDLE_PREDICT },
        answer: "30\n6\n8",
        wrongAnswer: "20\n5\n8",
        hints: [
          "Trace the four-item list by hand: write down where `slow` and `fast` are after each step.",
          "The loop keeps going while `fast` and `fast.next` are both real nodes. With four nodes, `fast` lands on the third node after one step and runs off the end after two. See the section on reversing and finding the middle and [list node](/reference/list-node).",
          "__\n_\n8",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "reverse-list",
        type: "code",
        prompt:
          "Write `reverse(head)`, which turns every arrow around in one walk and returns the new head. Change the nodes' `next` properties; do not copy the values into an array. An empty list stays `null`. The line at the bottom should print `3 → 2 → 1 → null`.",
        mode: "console",
        starter: {
          "main.js": js("function reverse(head) {", "  // your code here", "}", ...REVERSE_USE),
        },
        solution: {
          "main.js": js(
            "function reverse(head) {",
            "  let prev = null;",
            "  let node = head;",
            "  while (node !== null) {",
            "    const next = node.next;",
            "    node.next = prev;",
            "    prev = node;",
            "    node = next;",
            "  }",
            "  return prev;",
            "}",
            ...REVERSE_USE,
          ),
        },
        wrongExample: {
          "main.js": js(
            "function reverse(head) {",
            "  let prev = null;",
            "  let node = head;",
            "  while (node !== null) {",
            "    node.next = prev;",
            "    prev = node;",
            "    node = node.next;",
            "  }",
            "  return prev;",
            "}",
            ...REVERSE_USE,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "reverse",
            args: [null],
            expected: null,
            message: "Reversing an empty list should give null.",
          },
          {
            type: "call",
            fn: "reverse",
            args: [list("a")],
            expected: list("a"),
            message: "A list with one node should come back unchanged.",
          },
          {
            type: "call",
            fn: "reverse",
            args: [list(1, 2, 3, 4)],
            expected: list(4, 3, 2, 1),
            message:
              "A list of four nodes should come back with every arrow turned: the old tail is the new head.",
          },
          {
            type: "structure",
            rule: "lacks",
            construct: { is: "methodCall", name: "reverse" },
            message:
              "Turn the arrows around yourself, without the array method reverse: this exercise is about the nodes.",
          },
        ],
        hints: [
          "You need to remember three things as you walk: the reversed part so far, the current node and the node after it.",
          "Save `node.next` before you overwrite it, point `node.next` at `prev`, then move `prev` and `node` one step along. When `node` is `null`, `prev` is the new head. See the section on reversing and finding the middle and [linked list](/reference/linked-list).",
          "let prev = null;\nlet node = head;\nwhile (node !== null) {\n  const next = node.____;\n  node.next = ____;\n  prev = ____;\n  node = ____;\n}\nreturn prev;",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "linked-lists-tail",
      prompt: "In the lists of this lesson, what does the last node's `next` property hold?",
      options: [
        {
          id: "a",
          text: "`null`",
          explanation: "Right. `null` marks the end, so a traversal knows when to stop.",
        },
        {
          id: "b",
          text: "The head, so the list goes round in a circle",
          explanation:
            "No. A list like that exists, but here a loop that follows `next` would never stop.",
        },
        {
          id: "c",
          text: "The last value again",
          explanation: "No. `value` holds the item; `next` only ever holds a node or `null`.",
        },
        {
          id: "d",
          text: "The number of nodes in the list",
          explanation: "No. Nodes do not know how long the list is; you count by walking it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "linked-lists-index",
      prompt:
        "You often need the item at position 400 of a long sequence. Which structure gets it faster?",
      options: [
        {
          id: "a",
          text: "An array, because `items[400]` jumps straight to the slot",
          explanation: "Right. Indexing an array is one step, however long it is.",
        },
        {
          id: "b",
          text: "A linked list, because it follows arrows",
          explanation: "No. Following 400 arrows is 400 steps.",
        },
        {
          id: "c",
          text: "Both take the same time",
          explanation: "No. The list has to walk from the head; the array does not.",
        },
        {
          id: "d",
          text: "Neither can do it",
          explanation: "No. Both can, but one walks and the other jumps.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "linked-lists-insert-order",
      prompt:
        "To insert a node `added` right after `node`, which order of steps keeps the list whole?",
      options: [
        {
          id: "a",
          text: "Set `added.next = node.next`, then `node.next = added`",
          explanation:
            "Right. The new node holds on to the rest of the list before `node` lets go.",
        },
        {
          id: "b",
          text: "Set `node.next = added`, then `added.next = node.next`",
          explanation:
            "No. After the first line `node.next` is `added` itself, so the rest of the list is lost and `added` points at itself.",
        },
        {
          id: "c",
          text: "Either order works",
          explanation: "No. Only one order keeps a reference to the rest of the list.",
        },
        {
          id: "d",
          text: "Only `node.next = added` is needed",
          explanation: "No. Then `added.next` is never set, and everything after it is cut off.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "linked-lists-front",
      prompt: "Why is putting a new item at the front of a linked list fast, even for a long list?",
      options: [
        {
          id: "a",
          text: "Only the new node and the head variable change; no other node moves",
          explanation: "Right. One new node, one arrow, one reassignment.",
        },
        {
          id: "b",
          text: "JavaScript copies the list in the background",
          explanation: "No. Nothing is copied: the old nodes stay exactly where they are.",
        },
        {
          id: "c",
          text: "Linked lists are always kept sorted",
          explanation: "No. A linked list keeps whatever order you build.",
        },
        {
          id: "d",
          text: "Every node's `next` is updated at the same time",
          explanation: "No. Only the new node's `next` is set; the others are untouched.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "linked-lists-two-speeds",
      prompt:
        "`slow` moves one node per step and `fast` moves two. Where is `slow` when `fast` reaches the end?",
      options: [
        {
          id: "a",
          text: "In the middle of the list",
          explanation: "Right. It has gone half as far as `fast`.",
        },
        {
          id: "b",
          text: "Still at the head",
          explanation: "No. `slow` moves on every step, just more slowly.",
        },
        {
          id: "c",
          text: "At the tail",
          explanation: "No. That is where `fast` is heading.",
        },
        {
          id: "d",
          text: "One node before the tail",
          explanation: "No. That would mean it moved almost as fast as `fast`.",
        },
      ],
      correct: ["a"],
    },
  ],
});
