import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

interface TreeNode {
  value: number;
  children: TreeNode[];
}
const t = (value: number, ...children: TreeNode[]): TreeNode => ({ value, children });

interface BinaryNode {
  value: string;
  left: BinaryNode | null;
  right: BinaryNode | null;
}
const b = (value: string, left: BinaryNode | null = null, right: BinaryNode | null = null) => ({
  value,
  left,
  right,
});

const SUM_USE = [
  "",
  "const costs = {",
  "  value: 10,",
  "  children: [",
  "    { value: 4, children: [{ value: 1, children: [] }] },",
  "    { value: 6, children: [] },",
  "  ],",
  "};",
  "console.log(sumTree(costs));",
];

const ORDERS = js(
  "const leaf = (value) => ({ value, left: null, right: null });",
  "const tree = {",
  '  value: "D",',
  '  left: { value: "B", left: leaf("A"), right: leaf("C") },',
  '  right: leaf("E"),',
  "};",
  "",
  "const pre = [];",
  "const post = [];",
  "",
  "function walk(node) {",
  "  if (node === null) {",
  "    return;",
  "  }",
  "  pre.push(node.value);",
  "  walk(node.left);",
  "  walk(node.right);",
  "  post.push(node.value);",
  "}",
  "",
  "walk(tree);",
  'console.log(pre.join(" "));',
  'console.log(post.join(" "));',
);

const HEIGHT_USE = [
  "",
  "const leaf = (value) => ({ value, left: null, right: null });",
  'const tree = { value: "M", left: leaf("F"), right: { value: "T", left: null, right: leaf("W") } };',
  "console.log(height(tree));",
];

const BFS_USE = [
  "",
  'const lines = { A: ["B", "C"], B: ["D"], C: ["D", "E"], D: [], E: [] };',
  'console.log(bfsOrder(lines, "A").join(" "));',
];

const bfsLoop = (good: boolean) =>
  good
    ? [
        "  const order = [];",
        "  const visited = new Set([start]);",
        "  const queue = [start];",
        "  let head = 0;",
        "  while (head < queue.length) {",
        "    const node = queue[head];",
        "    head++;",
        "    order.push(node);",
        "    for (const next of graph[node]) {",
        "      if (!visited.has(next)) {",
        "        visited.add(next);",
        "        queue.push(next);",
        "      }",
        "    }",
        "  }",
        "  return order;",
      ]
    : [
        "  const order = [];",
        "  const visited = new Set();",
        "  const queue = [start];",
        "  let head = 0;",
        "  while (head < queue.length) {",
        "    const node = queue[head];",
        "    head++;",
        "    visited.add(node);",
        "    order.push(node);",
        "    for (const next of graph[node]) {",
        "      if (!visited.has(next)) {",
        "        queue.push(next);",
        "      }",
        "    }",
        "  }",
        "  return order;",
      ];

const hasCycle = (unchoose: string[]) =>
  js(
    "function hasCycle(graph) {",
    "  const done = new Set();",
    "  const onPath = new Set();",
    "",
    "  function visit(node) {",
    "    if (onPath.has(node)) {",
    "      return true;",
    "    }",
    "    if (done.has(node)) {",
    "      return false;",
    "    }",
    "    onPath.add(node);",
    "    for (const next of graph[node]) {",
    "      if (visit(next)) {",
    "        return true;",
    "      }",
    "    }",
    ...unchoose,
    "    done.add(node);",
    "    return false;",
    "  }",
    "",
    "  for (const node of Object.keys(graph)) {",
    "    if (visit(node)) {",
    "      return true;",
    "    }",
    "  }",
    "  return false;",
    "}",
    "",
    'console.log(hasCycle({ A: ["B"], B: ["C"], C: ["A"] }));',
    'console.log(hasCycle({ A: ["B", "C"], B: ["D"], C: ["D"], D: [] }));',
  );

const DIAMOND = { A: ["B", "C"], B: ["D"], C: ["D"], D: [] };

export default defineLesson({
  slug: "trees-and-graphs",
  track: "algorithms",
  title: "Trees and graphs",
  summary:
    "Store trees as nested nodes and walk them depth first with recursion, then store graphs as adjacency lists, explore them breadth first with a queue, find shortest paths on a grid and spot cycles.",
  minutes: 30,
  access: "pro",
  concepts: [
    "trees",
    "binary-trees",
    "graphs",
    "depth-first-search",
    "breadth-first-search",
    "recursion",
    "queues",
    "sets",
    "grid",
  ],
  glossary: [
    "tree-data-structure",
    "depth-first-search",
    "binary-tree",
    "graph-data-structure",
    "adjacency-list",
    "breadth-first-search",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-trees-and-depth-first.mdx"),
      example: {
        files: {
          "main.js": js(
            "const home = {",
            '  value: "home",',
            "  children: [",
            '    { value: "photos", children: [{ value: "beach.jpg", children: [] }] },',
            '    { value: "notes.txt", children: [] },',
            "  ],",
            "};",
            "",
            "function show(node, depth) {",
            '  console.log("  ".repeat(depth) + node.value);',
            "  for (const child of node.children) {",
            "    show(child, depth + 1);",
            "  }",
            "}",
            "",
            "show(home, 0);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "sum-tree",
        type: "code",
        prompt:
          "Each node of this tree has a number `value` and an array of `children`. Write `sumTree(node)`, which returns the sum of every value in the tree, however deep it goes. The tree of costs at the bottom should give `21`.",
        mode: "console",
        starter: {
          "main.js": js("function sumTree(node) {", "  // your code here", "}", ...SUM_USE),
        },
        solution: {
          "main.js": js(
            "function sumTree(node) {",
            "  let total = node.value;",
            "  for (const child of node.children) {",
            "    total += sumTree(child);",
            "  }",
            "  return total;",
            "}",
            ...SUM_USE,
          ),
        },
        wrongExample: {
          "main.js": js(
            "function sumTree(node) {",
            "  let total = node.value;",
            "  for (const child of node.children) {",
            "    total += child.value;",
            "  }",
            "  return total;",
            "}",
            ...SUM_USE,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "sumTree",
            args: [t(5)],
            expected: 5,
            message: "A single leaf should give its own value.",
          },
          {
            type: "call",
            fn: "sumTree",
            args: [t(10, t(4, t(1)), t(6))],
            expected: 21,
            message: "Every value should count, including the children of children.",
          },
          {
            type: "call",
            fn: "sumTree",
            args: [t(1, t(2, t(3, t(4, t(5)))))],
            expected: 15,
            message: "A tree five levels deep should still add up every value.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "recursiveCall", name: "sumTree" },
            message: "Walk the tree with recursion: sumTree should call itself for each child.",
          },
        ],
        hints: [
          "The total for a node is its own value plus the totals of the trees below it.",
          "Start with `node.value`, then loop over `node.children` and add `sumTree(child)` for each. A leaf has an empty array, so its loop adds nothing. See the section on trees and depth-first search and [depth-first search](/reference/depth-first-search).",
          "let total = node._____;\nfor (const child of node.________) {\n  total += _______(child);\n}\nreturn total;",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "pre-and-post",
        type: "predict",
        prompt:
          "`walk` visits a binary tree depth first. It records each node twice: in `pre` before visiting its children, and in `post` after. Type the two lines it prints, then run it to check.",
        mode: "console",
        starter: { "main.js": ORDERS },
        solution: { "main.js": ORDERS },
        answer: "D B A C E\nA C B E D",
        wrongAnswer: "D B A C E\nE C A B D",
        hints: [
          "Draw the tree: D at the top, B and E below it, A and C below B.",
          "Pre-order records a node on the way down, before its children. Post-order records it on the way back up, once both of its subtrees are finished, so the root comes last. See the section on trees and depth-first search and [binary tree](/reference/binary-tree).",
          "D B A C E\nA _ _ _ D",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "tree-height",
        type: "code",
        prompt:
          "Write `height(node)` for a binary tree: the number of nodes on the longest path from `node` down to a leaf. An empty tree, `null`, has height 0, and a single node has height 1. The tree at the bottom should give `3`.",
        mode: "console",
        starter: {
          "main.js": js("function height(node) {", "  // your code here", "}", ...HEIGHT_USE),
        },
        solution: {
          "main.js": js(
            "function height(node) {",
            "  if (node === null) {",
            "    return 0;",
            "  }",
            "  return 1 + Math.max(height(node.left), height(node.right));",
            "}",
            ...HEIGHT_USE,
          ),
        },
        wrongExample: {
          "main.js": js(
            "function height(node) {",
            "  if (node === null) {",
            "    return 0;",
            "  }",
            "  return 1 + height(node.left);",
            "}",
            ...HEIGHT_USE,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "height",
            args: [null],
            expected: 0,
            message: "An empty tree (null) should have height 0.",
          },
          {
            type: "call",
            fn: "height",
            args: [b("A")],
            expected: 1,
            message: "A single node should have height 1.",
          },
          {
            type: "call",
            fn: "height",
            args: [b("M", b("F"), b("T", null, b("W")))],
            expected: 3,
            message: "The height should follow the longest path, whichever side it is on.",
          },
          {
            type: "call",
            fn: "height",
            args: [b("A", b("B", b("C", b("D"))), b("E"))],
            expected: 4,
            message:
              "A tree whose longest path goes down the left side should count every node on it.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "recursiveCall", name: "height" },
            message: "Measure the subtrees with recursion: height should call itself.",
          },
        ],
        hints: [
          "The base case is the empty tree. For a real node, how does its height relate to the heights of its two subtrees?",
          "A node adds 1 to the taller of its two subtrees. `Math.max(a, b)` gives the bigger of two numbers. See the section on trees and depth-first search and [binary tree](/reference/binary-tree).",
          "if (node === null) {\n  return _;\n}\nreturn 1 + Math.max(height(node.____), height(node._____));",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/05-graphs-and-breadth-first.mdx"),
      example: {
        files: {
          "main.js": js(
            'import { size, setCell } from "hoist/grid";',
            "",
            "const maze = [",
            '  "..#....",',
            '  ".##.##.",',
            '  "...#...",',
            '  "#.....#",',
            '  "..##...",',
            "];",
            "const rows = maze.length;",
            "const cols = maze[0].length;",
            "",
            "// Breadth-first search from the top-left corner.",
            'const distance = new Map([["0,0", 0]]); // also the visited set',
            "const queue = [[0, 0]];",
            "let head = 0;",
            "const moves = [[1, 0], [-1, 0], [0, 1], [0, -1]];",
            "while (head < queue.length) {",
            "  const [x, y] = queue[head];",
            "  head++;",
            "  for (const [dx, dy] of moves) {",
            "    const nx = x + dx;",
            "    const ny = y + dy;",
            "    const key = `${nx},${ny}`;",
            '    const open = nx >= 0 && nx < cols && ny >= 0 && ny < rows && maze[ny][nx] === ".";',
            "    if (open && !distance.has(key)) {",
            "      distance.set(key, distance.get(`${x},${y}`) + 1);",
            "      queue.push([nx, ny]);",
            "    }",
            "  }",
            "}",
            "",
            "// Walls are dark grey; open cells get darker the further they are.",
            "size(cols, rows);",
            "for (let y = 0; y < rows; y++) {",
            "  for (let x = 0; x < cols; x++) {",
            "    const steps = distance.get(`${x},${y}`);",
            '    if (maze[y][x] === "#") {',
            '      setCell(x, y, "#334155");',
            "    } else if (steps !== undefined) {",
            "      setCell(x, y, `hsl(205 75% ${88 - steps * 4}%)`);",
            "    }",
            "  }",
            "}",
            'console.log("Steps to the bottom-right corner:", distance.get(`${cols - 1},${rows - 1}`));',
          ),
        },
        mode: "canvas",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "bfs-order",
        type: "code",
        prompt:
          "Write `bfsOrder(graph, start)`, which runs breadth-first search on an adjacency list from `start` and returns the nodes in the order they are visited. Visit neighbours in the order their array lists them, and visit each node only once, even when several edges lead to it. The line at the bottom should print `A B C D E`.",
        mode: "console",
        starter: {
          "main.js": js(
            "function bfsOrder(graph, start) {",
            "  // your code here",
            "}",
            ...BFS_USE,
          ),
        },
        solution: {
          "main.js": js("function bfsOrder(graph, start) {", ...bfsLoop(true), "}", ...BFS_USE),
        },
        wrongExample: {
          "main.js": js("function bfsOrder(graph, start) {", ...bfsLoop(false), "}", ...BFS_USE),
        },
        checks: [
          {
            type: "call",
            fn: "bfsOrder",
            args: [{ X: [] }, "X"],
            expected: ["X"],
            message: "A start with no neighbours should give just the start.",
          },
          {
            type: "call",
            fn: "bfsOrder",
            args: [{ A: ["B", "C"], B: ["D"], C: ["D", "E"], D: [], E: [] }, "A"],
            expected: ["A", "B", "C", "D", "E"],
            message: "Every node should appear once, even when two edges lead to it.",
          },
          {
            type: "call",
            fn: "bfsOrder",
            args: [{ A: ["B", "C"], B: ["D"], C: [], D: [] }, "A"],
            expected: ["A", "B", "C", "D"],
            message:
              "The search should finish each ring before the next: all of the start's neighbours before any of theirs.",
          },
          {
            type: "call",
            fn: "bfsOrder",
            args: [{ A: ["B"], B: ["C"], C: ["A"] }, "B"],
            expected: ["B", "C", "A"],
            message: "A graph with a cycle should still end, with each node visited once.",
          },
        ],
        hints: [
          "You need three things: an array for the visit order, a Set of nodes already seen and a queue of nodes waiting.",
          "Put `start` in the queue and in the Set. Take nodes from the front with a head index, record each one, and push every neighbour that is not yet in the Set, adding it to the Set at the same moment, so it cannot join the queue twice. See the section on graphs and breadth-first search and [breadth-first search](/reference/breadth-first-search).",
          "while (head < queue.length) {\n  const node = queue[head];\n  head++;\n  order.push(node);\n  for (const next of graph[node]) {\n    if (!visited.has(____)) {\n      visited.add(____);\n      queue.push(____);\n    }\n  }\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "which-have-cycles",
        type: "choice",
        prompt:
          'Each object is the adjacency list of a graph whose edges have a direction: `A: ["B"]` means you can go from A to B, but not back.',
        question: {
          id: "which-have-cycles",
          prompt: "Which of these graphs contain a cycle? Choose every one that does.",
          multi: true,
          options: [
            {
              id: "a",
              text: '`{ A: ["B"], B: ["C"], C: ["A"] }`',
              explanation: "A cycle. A → B → C → A leads back to the start.",
            },
            {
              id: "b",
              text: '`{ A: ["B", "C"], B: ["D"], C: ["D"], D: [] }`',
              explanation:
                "No cycle. Two paths meet at D, but D leads nowhere, so you never get back to a node you came from.",
            },
            {
              id: "c",
              text: '`{ A: ["A"] }`',
              explanation: "A cycle. An edge from a node to itself is the shortest cycle there is.",
            },
            {
              id: "d",
              text: '`{ A: ["B"], B: [], C: ["A"] }`',
              explanation: "No cycle. C → A → B is a dead end, and nothing leads back to C.",
            },
            {
              id: "e",
              text: '`{ A: ["B"], B: ["C"], C: ["B"] }`',
              explanation: "A cycle. B → C → B goes round, even though A is not part of it.",
            },
          ],
          correct: ["a", "c", "e"],
        },
        hints: [
          "For each graph, start at every node in turn and follow the arrows. Can you get back to a node that is already on your path?",
          "Reaching the same node along two different paths is not a cycle. A cycle needs a path that returns to a node on itself. See the section on graphs and breadth-first search and [adjacency list](/reference/adjacency-list).",
          "Three of the five graphs contain a cycle.",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "cycle-on-path",
        type: "fix",
        prompt:
          "`hasCycle(graph)` uses depth-first search with two Sets: `onPath` for the nodes on the current path and `done` for nodes fully explored. It finds the cycle in the first graph, but it also reports one in the second graph, where two paths only meet at D. Find what the function forgets to undo and fix it.",
        mode: "console",
        starter: { "main.js": hasCycle([]) },
        solution: { "main.js": hasCycle(["    onPath.delete(node);"]) },
        checks: [
          {
            type: "call",
            fn: "hasCycle",
            args: [{ A: ["B"], B: ["C"], C: ["A"] }],
            expected: true,
            message: "A graph that leads back round to a node should have a cycle.",
          },
          {
            type: "call",
            fn: "hasCycle",
            args: [DIAMOND],
            expected: false,
            message: "Two paths that meet at the same node should not count as a cycle.",
          },
          {
            type: "call",
            fn: "hasCycle",
            args: [{ A: ["B"], B: [], C: ["A"] }],
            expected: false,
            message:
              "Starting a new search from another node should not count earlier, finished paths as a cycle.",
          },
          {
            type: "call",
            fn: "hasCycle",
            args: [{ A: ["A"] }],
            expected: true,
            message: "A node with an edge to itself should count as a cycle.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "recursiveCall", name: "visit" },
            message: "Keep the depth-first search: visit should still call itself.",
          },
        ],
        hints: [
          "Trace the second graph: after B → D is finished, which nodes are still in `onPath` when the search reaches D again from C?",
          "`onPath` should hold only the nodes on the current path. A node joins it before its neighbours are explored, so it must leave once they are done: choose, explore, unchoose. See the section on graphs and breadth-first search and [backtracking](/reference/backtracking).",
          "onPath.add(node);\nfor (const next of graph[node]) {\n  ...\n}\nonPath.______(node);\ndone.add(node);",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "trees-leaf",
      prompt: "In a tree, what is a leaf?",
      options: [
        {
          id: "a",
          text: "A node with no children",
          explanation: "Right. Leaves are where depth-first recursion stops going deeper.",
        },
        {
          id: "b",
          text: "The node at the top",
          explanation: "No. That is the root, the one node without a parent.",
        },
        {
          id: "c",
          text: "Any node with exactly one child",
          explanation: "No. A node with a child still has something below it.",
        },
        {
          id: "d",
          text: "The node with the smallest value",
          explanation: "No. Being a leaf is about position in the tree, not the value.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "trees-post-order",
      prompt:
        "You want the total size of every folder, which needs the sizes of everything inside it first. Which order fits?",
      options: [
        {
          id: "a",
          text: "Post-order: handle each node after its children",
          explanation: "Right. The children's totals are ready when the parent adds them up.",
        },
        {
          id: "b",
          text: "Pre-order: handle each node before its children",
          explanation: "No. The parent would be handled before its children's sizes are known.",
        },
        {
          id: "c",
          text: "Breadth-first: handle each ring in turn",
          explanation: "No. That visits parents before children too.",
        },
        {
          id: "d",
          text: "Any order gives the same totals",
          explanation: "No. A parent's total depends on its children being finished.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "graphs-bfs-queue",
      prompt: "Which structure decides what breadth-first search visits next?",
      options: [
        {
          id: "a",
          text: "A queue: the oldest waiting node goes first",
          explanation: "Right. First in, first out keeps the search ring by ring.",
        },
        {
          id: "b",
          text: "A stack: the newest waiting node goes first",
          explanation: "No. Newest first dives deep, which is depth-first search.",
        },
        {
          id: "c",
          text: "A sorted array of node names",
          explanation: "No. Alphabetical order has nothing to do with distance from the start.",
        },
        {
          id: "d",
          text: "The visited Set",
          explanation: "No. The Set only remembers where you have been; it has no order to follow.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "graphs-visited",
      prompt: "Why does a graph search need a visited Set when a walk over a tree does not?",
      options: [
        {
          id: "a",
          text: "A graph can reach the same node by several paths, or go round a cycle",
          explanation: "Right. Without the Set it repeats work, or never ends on a cycle.",
        },
        {
          id: "b",
          text: "Graphs have more nodes than trees",
          explanation: "No. Size is not the reason; shape is.",
        },
        {
          id: "c",
          text: "Sets are faster than arrays for every job",
          explanation: "No. The Set is there to avoid visiting nodes again.",
        },
        {
          id: "d",
          text: "To store the order of the visits",
          explanation: "No. The order goes in a separate array.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "graphs-shortest",
      prompt:
        "In a grid maze where every step costs the same, which search finds the shortest path from the start?",
      options: [
        {
          id: "a",
          text: "Breadth-first search",
          explanation: "Right. It reaches every cell by the fewest steps, ring by ring.",
        },
        {
          id: "b",
          text: "Depth-first search",
          explanation: "No. It finds a path, but it may wander a long way round first.",
        },
        {
          id: "c",
          text: "Binary search",
          explanation: "No. Binary search looks for a value in a sorted array.",
        },
        {
          id: "d",
          text: "Sorting the cells first",
          explanation: "No. Sorting does not tell you which cells connect.",
        },
      ],
      correct: ["a"],
    },
  ],
});
