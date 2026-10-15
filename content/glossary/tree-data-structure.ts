import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "tree-data-structure",
  title: "Tree (data structure)",
  definition:
    "A structure of nodes where each node can have several children and every node except the top one, the root, has exactly one parent. Nodes without children are leaves. Each child is the root of a smaller tree, so trees are usually walked with [recursion](/reference/recursion).",
  example: {
    files: {
      "main.js":
        'const root = {\n  value: "home",\n  children: [\n    { value: "photos", children: [] },\n    { value: "music", children: [{ value: "song.mp3", children: [] }] },\n  ],\n};\n\nfunction count(node) {\n  let total = 1;\n  for (const child of node.children) {\n    total += count(child);\n  }\n  return total;\n}\n\nconsole.log(count(root), "nodes");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting that a leaf has an empty `children` array (or `null` children in a binary tree), and reading properties of a child that is not there.",
    "Handling only the root's direct children instead of recursing into every level.",
  ],
  lessons: ["algorithms/trees-and-graphs"],
  commonWord: true,
});
