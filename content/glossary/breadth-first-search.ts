import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "breadth-first-search",
  title: "Breadth-first search",
  definition:
    "Exploring a graph in rings: the start, then all its neighbours, then their neighbours, and so on. A [queue](/reference/queue) holds the nodes waiting to be explored and a visited Set stops repeats. Because it reaches every node by the fewest edges, it finds shortest paths when every step costs the same. Short form: BFS.",
  example: {
    files: {
      "main.js":
        'const graph = { A: ["B", "C"], B: ["D"], C: ["D"], D: [] };\nconst steps = new Map([["A", 0]]);\nconst queue = ["A"];\nlet head = 0;\nwhile (head < queue.length) {\n  const node = queue[head];\n  head++;\n  for (const next of graph[node]) {\n    if (!steps.has(next)) {\n      steps.set(next, steps.get(node) + 1);\n      queue.push(next);\n    }\n  }\n}\nconsole.log(steps);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Marking a node as visited only when it leaves the queue, so it can join the queue several times.",
    "Taking the newest node instead of the oldest (`pop` instead of the front of the queue), which turns the search into a depth-first one.",
  ],
  lessons: ["algorithms/stacks-and-queues", "algorithms/trees-and-graphs"],
});
