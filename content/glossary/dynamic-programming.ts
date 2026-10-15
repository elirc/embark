import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "dynamic-programming",
  title: "Dynamic programming",
  definition:
    "Solving a problem by building its answer from the answers to smaller versions of the same problem, and storing each smaller answer so it is worked out only once, usually in a table. It turns many slow [recursive](/reference/recursion) solutions that repeat work into fast ones.",
  example: {
    files: {
      "main.js":
        "// Ways to climb n stairs taking 1 or 2 steps at a time.\n// ways[i] is built from the two smaller answers before it.\nconst n = 10;\nconst ways = [1, 1];\nfor (let i = 2; i <= n; i++) {\n  ways[i] = ways[i - 1] + ways[i - 2];\n}\nconsole.log(ways[n]); // 89\n",
    },
    mode: "console",
  },
  mistakes: [
    "Writing the recursion but not storing the answers, so the same smaller problem is solved again and again and the time grows exponentially.",
    "Filling the table in an order where a cell is needed before it has been worked out.",
  ],
  lessons: [],
});
