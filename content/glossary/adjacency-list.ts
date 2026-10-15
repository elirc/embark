import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "adjacency-list",
  title: "Adjacency list",
  definition:
    'A way to store a [graph](/reference/graph-data-structure): an object (or Map) whose keys are the nodes and whose values are arrays of each node\'s neighbours. `{ A: ["B"], B: [] }` has one edge, from A to B.',
  example: {
    files: {
      "main.js":
        'const lines = { A: ["B", "C"], B: ["C"], C: [] };\nconsole.log("A connects to", lines.A);\nconsole.log("Edges:", Object.values(lines).flat().length);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Leaving out nodes that have no neighbours, so `graph[node]` is `undefined` and a loop over it fails.",
    "Adding an edge in only one direction when the connection should go both ways.",
  ],
  lessons: ["algorithms/trees-and-graphs"],
});
