import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call findLoop. Leave it as it is.
// It builds a linked list from values (or, for { size }, a big list of that many
// nodes with the values 0 to 6 repeating); if loopTo is a number, the last node's
// next points back at the node with that index. It returns the index of the
// node your loopStart returns, or -1 for null.
function findLoop(values, loopTo) {
  let list = values;
  if (!Array.isArray(values)) {
    list = [];
    for (let i = 0; i < values.size; i++) {
      list.push(i % 7);
    }
  }
  const nodes = list.map((value) => ({ value, next: null }));
  for (let i = 0; i + 1 < nodes.length; i++) {
    nodes[i].next = nodes[i + 1];
  }
  if (loopTo !== null && nodes.length > 0) {
    nodes[nodes.length - 1].next = nodes[loopTo];
  }
  const start = loopStart(nodes.length > 0 ? nodes[0] : null);
  return start === null ? -1 : nodes.indexOf(start);
}
`;

export default defineChallenge({
  id: "list-has-loop",
  track: "algorithms",
  title: "Where does the loop begin?",
  difficulty: "medium",
  access: "pro",
  concepts: ["linked-list", "two-pointers", "list-node", "time-complexity"],
  statement: `In a linked list, each node is \`{ value, next }\`, and the last node's \`next\` is \`null\`. A bug can make the last node point back into the list, so walking it never ends. Write \`loopStart(head)\` that returns the **node** where the loop begins (the first node you would visit twice), or \`null\` if the list ends. \`head\` is \`null\` for an empty list.

Values can repeat, so compare **nodes** (with \`===\`), not values.

\`\`\`text
a -> b -> c -> d -> e
          ^         |
          +---------+        loopStart(a) is c
\`\`\`

A list with a loop cannot be written down as a test value, so the starter includes \`findLoop(values, loopTo)\`, which builds one: it makes a list from \`values\` (or, for \`{ size }\`, a list of that many nodes), makes the last node point at index \`loopTo\` (or nowhere when it is \`null\`), and reports the index of the node you return, or \`-1\` for \`null\`. The tests call \`findLoop\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`findLoop(["a", "b", "c", "d", "e"], 2)\` | \`2\` |
| \`findLoop(["a", "b", "c"], null)\` | \`-1\` |
| \`findLoop(["x"], 0)\` | \`0\` |

Constraints: up to 200,000 nodes. Checking every node against all the nodes before it is O(n²): too slow for the largest hidden test. Aim for **O(n)** time; a \`Set\` of visited nodes works, and **Floyd's method** with two pointers needs only O(1) extra memory:

1. Move a slow pointer one step and a fast pointer two steps at a time. If the fast one reaches \`null\`, there is no loop. Otherwise they meet inside the loop.
2. Then put one pointer back at \`head\` and move both one step at a time. They meet exactly at the start of the loop.`,
  functionName: "findLoop",
  starter: `function loopStart(head) {
  // 1. Phase one: slow moves 1, fast moves 2, until fast reaches the end (no loop)
  //    or they meet.
  // 2. Phase two: one pointer back to head; move both by 1 until they meet.
  // This stops after phase one and returns where the pointers met,
  // which is somewhere in the loop but usually not its start.
  let slow = head;
  let fast = head;
  while (fast !== null && fast.next !== null) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) {
      return slow;
    }
  }
  return null;
}

${DRIVER}`,
  visibleTests: [
    { args: [["a", "b", "c", "d", "e"], 2], expected: 2 },
    { args: [["a", "b", "c"], null], expected: -1 },
    { args: [["x"], 0], expected: 0 },
  ],
  hiddenTests: [
    { args: [[], null], expected: -1, label: "an empty list" },
    { args: [["x"], null], expected: -1, label: "one node, no loop" },
    { args: [[1, 2, 3, 4, 5, 6], 0], expected: 0, label: "the loop goes back to the head" },
    { args: [[1, 2, 3, 4, 5, 6], 5], expected: 5, label: "the last node points at itself" },
    { args: [[7, 7, 7, 7, 7], 3], expected: 3, label: "every value is the same" },
    { args: [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 1], expected: 1, label: "a long loop near the head" },
    { args: [{ size: 200_000 }, 123_456], expected: 123_456, label: "200,000 nodes (too slow at O(n²))" },
  ],
  solution: `function loopStart(head) {
  let slow = head;
  let fast = head;
  while (fast !== null && fast.next !== null) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) {
      let finder = head;
      while (finder !== slow) {
        finder = finder.next;
        slow = slow.next;
      }
      return finder;
    }
  }
  return null;
}

${DRIVER}`,
  explanation: `**Phase one** finds out whether there is a loop. The fast pointer gains one node on the slow one at every step. Without a loop, it simply reaches the end. With a loop, once both are inside it, the gap shrinks by one each step, so they must land on the same node: they cannot jump over each other.

**Phase two** finds where the loop starts. Say the loop starts \`k\` steps from the head and the pointers met \`m\` steps into the loop, in a loop of length \`L\`. The slow pointer walked \`k + m\` steps and the fast one twice that, and the extra \`k + m\` steps were whole laps of the loop. So \`k + m\` is a multiple of \`L\`, which means: walking \`k\` more steps from the meeting point lands exactly on the loop's start. Walking \`k\` steps from the head lands there too. Move one pointer from the head and one from the meeting point, one step at a time, and they meet at the start.

Both phases take O(n) steps, and the memory is two or three variables: **O(1)**.

The starter stops after phase one. Its meeting node is inside the loop but, as in the first example, usually not the start. Comparing values instead of nodes is the other classic mistake: with repeated values, a value seen twice does not mean a node seen twice.`,
  alternative: {
    code: `function loopStart(head) {
  const seen = new Set();
  let node = head;
  while (node !== null) {
    if (seen.has(node)) {
      return node;
    }
    seen.add(node);
    node = node.next;
  }
  return null;
}

${DRIVER}`,
    note: "Remember every node you pass in a Set: the first node you meet again is where the loop starts. A Set compares objects by reference, so repeated values do not matter. O(n) time like Floyd's method, but O(n) memory instead of O(1).",
  },
});
