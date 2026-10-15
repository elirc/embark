import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "list-node",
  title: "List node",
  definition:
    "One link of a [linked list](/reference/linked-list): a small object with a `value` and a `next` property. `next` holds the following node, or `null` when this node is the last one.",
  example: {
    files: {
      "main.js":
        'const tail = { value: "last", next: null };\nconst head = { value: "first", next: tail };\nconsole.log(head.value, head.next.value, head.next.next);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Storing a copy of the next node instead of the node itself; `next` should be a reference, so changes show up everywhere.",
    "Forgetting that the head node has no node pointing at it, so removing it needs its own case.",
  ],
  lessons: ["algorithms/linked-lists"],
});
