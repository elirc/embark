import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "linked-list",
  title: "Linked list",
  definition:
    "A list built from separate [list nodes](/reference/list-node), where each node holds a value and a reference to the next node. You keep only the first node, the head; the last node's `next` is `null`. Inserting or removing next to a node you hold is one step, but reaching item `n` means following `n` links.",
  example: {
    files: {
      "main.js":
        'const head = { value: "A", next: { value: "B", next: { value: "C", next: null } } };\n\nlet node = head;\nwhile (node !== null) {\n  console.log(node.value);\n  node = node.next;\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Looping while `node.next !== null`, which skips the last node and crashes on an empty list.",
    "Overwriting `node.next` before saving where it pointed, so the rest of the list is lost.",
  ],
  lessons: ["algorithms/linked-lists"],
});
