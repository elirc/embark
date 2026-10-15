import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "binary-tree",
  title: "Binary tree",
  definition:
    "A [tree](/reference/tree-data-structure) in which every node has at most two children, stored as `left` and `right`, with `null` for a missing child. Its depth-first orders are pre-order (node, left, right), in-order (left, node, right) and post-order (left, right, node).",
  example: {
    files: {
      "main.js":
        "const leaf = (value) => ({ value, left: null, right: null });\nconst root = { value: 5, left: leaf(2), right: { value: 8, left: leaf(7), right: null } };\n\nfunction inOrder(node, out) {\n  if (node === null) return out;\n  inOrder(node.left, out);\n  out.push(node.value);\n  inOrder(node.right, out);\n  return out;\n}\n\nconsole.log(inOrder(root, []));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Reading `node.left.value` without checking that `node.left` is not `null`.",
    "Following only the left side when measuring the height, so a deep right side is missed.",
  ],
  lessons: ["algorithms/trees-and-graphs"],
});
