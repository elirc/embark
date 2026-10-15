import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "graph-data-structure",
  title: "Graph (data structure)",
  definition:
    "A set of nodes joined by edges, with no fixed shape: no root, any node may link to any other, and edges can form cycles. Edges may have a direction (A to B only) or go both ways. Graphs are usually stored as an [adjacency list](/reference/adjacency-list).",
  example: {
    files: {
      "main.js":
        'const follows = { ana: ["bo", "cy"], bo: ["cy"], cy: ["ana"] };\nfor (const person of Object.keys(follows)) {\n  console.log(person, "follows", follows[person].join(" and "));\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Treating a graph like a tree and walking it without remembering visited nodes, which loops forever on a cycle.",
    "Calling two paths that meet at the same node a cycle; a cycle has to lead back to a node on the same path.",
  ],
  lessons: ["algorithms/trees-and-graphs"],
});
