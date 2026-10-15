import { defineChallenge } from "@/lib/content/define";

const node = (value: number, left: unknown = null, right: unknown = null) => ({ value, left, right });

const sample = node(1, node(2, node(4), node(5)), node(3, null, node(6)));

export default defineChallenge({
  id: "tree-levels",
  track: "algorithms",
  title: "A tree, level by level",
  difficulty: "medium",
  access: "pro",
  concepts: ["binary-tree", "breadth-first-search", "queue", "tree-data-structure"],
  statement: `A company chart is a **binary tree**: each node is \`{ value, left, right }\`, where \`left\` and \`right\` are nodes or \`null\`. Write \`levelReport(tree)\` that returns:

- \`levels\`: the values on each level, top to bottom, each level left to right;
- \`rightView\`: the last value of each level (what you would see looking at the tree from the right);
- \`widest\`: the index of the level with the most nodes (the first such level if there is a tie), or \`-1\` for an empty tree.

\`\`\`text
        1
      /   \\
     2     3
    / \\     \\
   4   5     6
\`\`\`

| Call | Returns |
| --- | --- |
| \`levelReport(the tree above)\` | \`{ levels: [[1], [2, 3], [4, 5, 6]], rightView: [1, 3, 6], widest: 2 }\` |
| \`levelReport(null)\` | \`{ levels: [], rightView: [], widest: -1 }\` |

**Breadth-first search** visits a tree level by level: keep a **queue** of the nodes of the current level, and build the next level from their children, left child first.

Constraints: up to 10,000 nodes.`,
  functionName: "levelReport",
  starter: `function levelReport(tree) {
  // 1. Start with the root as the only node of level 0 (no levels for null).
  // 2. While the current level has nodes: record their values, then collect
  //    their children, left before right, as the next level.
  // 3. Work out rightView and widest from the levels.
  // This visits depth first, so the values come out in the wrong order and all in one list.
  const values = [];
  function visit(node) {
    if (node === null) {
      return;
    }
    values.push(node.value);
    visit(node.left);
    visit(node.right);
  }
  visit(tree);
  return { levels: [values], rightView: [], widest: 0 };
}
`,
  visibleTests: [
    { args: [sample], expected: { levels: [[1], [2, 3], [4, 5, 6]], rightView: [1, 3, 6], widest: 2 } },
    { args: [null], expected: { levels: [], rightView: [], widest: -1 } },
  ],
  hiddenTests: [
    { args: [node(7)], expected: { levels: [[7]], rightView: [7], widest: 0 }, label: "a single node" },
    {
      args: [node(1, node(2, node(3, node(4))))],
      expected: { levels: [[1], [2], [3], [4]], rightView: [1, 2, 3, 4], widest: 0 },
      label: "a chain to the left: every level ties, the first wins",
    },
    {
      args: [node(1, node(2, null, node(4)), node(3))],
      expected: { levels: [[1], [2, 3], [4]], rightView: [1, 3, 4], widest: 1 },
      label: "the right view can come from the left side",
    },
    {
      args: [node(0, node(-1, node(-3), node(-2)), node(1, node(2), node(3)))],
      expected: { levels: [[0], [-1, 1], [-3, -2, 2, 3]], rightView: [0, 1, 3], widest: 2 },
      label: "zero and negative values",
    },
    {
      args: [node(1, node(2, node(4), node(5)), node(3, node(6), node(7, node(8))))],
      expected: { levels: [[1], [2, 3], [4, 5, 6, 7], [8]], rightView: [1, 3, 7, 8], widest: 2 },
      label: "the widest level is not the last",
    },
  ],
  solution: `function levelReport(tree) {
  const levels = [];
  let current = tree === null ? [] : [tree];
  while (current.length > 0) {
    levels.push(current.map((n) => n.value));
    const next = [];
    for (const n of current) {
      if (n.left !== null) {
        next.push(n.left);
      }
      if (n.right !== null) {
        next.push(n.right);
      }
    }
    current = next;
  }
  const rightView = levels.map((level) => level[level.length - 1]);
  let widest = -1;
  levels.forEach((level, i) => {
    if (widest === -1 || level.length > levels[widest].length) {
      widest = i;
    }
  });
  return { levels, rightView, widest };
}
`,
  explanation: `Depth-first search, like the starter's recursive \`visit\`, goes as deep as it can before coming back, so values from different levels are mixed together. **Breadth-first search** finishes one level before starting the next.

The solution keeps the whole current level in an array. Each round:

1. its values become one entry of \`levels\`;
2. its children, left child before right child, become the next level.

Because each level is built from the one before in left-to-right order, every level comes out left to right. When a level has no children, the next level is empty and the loop ends. Every node is visited once: **O(n)** time.

With the levels in hand, the other answers are small: the last value of each level is the right view, and the widest level is found with a strict \`>\`, so on a tie the first level keeps its place.

A classic slip in the right view is to follow only \`right\` pointers from the root. The third hidden test shows why that fails: node 4 is visible from the right even though it hangs off the left side.`,
  alternative: {
    code: `function levelReport(tree) {
  const levels = [];
  const queue = tree === null ? [] : [{ node: tree, depth: 0 }];
  let head = 0;
  while (head < queue.length) {
    const { node, depth } = queue[head];
    head++;
    if (levels.length === depth) {
      levels.push([]);
    }
    levels[depth].push(node.value);
    for (const child of [node.left, node.right]) {
      if (child !== null) {
        queue.push({ node: child, depth: depth + 1 });
      }
    }
  }
  const sizes = levels.map((level) => level.length);
  return {
    levels,
    rightView: levels.map((level) => level.at(-1)),
    widest: sizes.length === 0 ? -1 : sizes.indexOf(Math.max(...sizes)),
  };
}
`,
    note: "One queue for the whole tree, where each entry remembers its depth. A head index instead of shift keeps taking from the front O(1). indexOf returns the first position of the largest size, which handles ties.",
  },
});
