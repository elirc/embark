import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "depth-first-search",
  title: "Depth-first search",
  definition:
    "Exploring a tree or graph by going as deep as possible along one branch before backing up to try the next. It is usually written with [recursion](/reference/recursion), or with a [stack](/reference/stack) of nodes still to visit. Short form: DFS.",
  example: {
    files: {
      "main.js":
        'const graph = { A: ["B", "C"], B: ["D"], C: [], D: [] };\nconst visited = new Set();\n\nfunction dfs(node) {\n  if (visited.has(node)) return;\n  visited.add(node);\n  console.log(node);\n  for (const next of graph[node]) {\n    dfs(next);\n  }\n}\n\ndfs("A");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Searching a graph without a visited Set, so a cycle makes the calls go round until the stack overflows.",
    "Expecting depth-first search to find the shortest path; it finds a path, not necessarily the shortest.",
  ],
  lessons: ["algorithms/trees-and-graphs"],
});
