import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "prefix-sum",
  title: "Prefix sum",
  definition:
    "An array whose item at position `i` is the total of the first `i` numbers of another array, starting with `0`. Building it takes one pass; after that, the total of any range from `from` to `to` (both included) is one subtraction: `prefix[to + 1] - prefix[from]`.",
  example: {
    files: {
      "main.js":
        "const sales = [4, 1, 6, 3];\nconst prefix = [0];\nfor (const n of sales) {\n  prefix.push(prefix[prefix.length - 1] + n);\n}\nconsole.log(prefix);\nconsole.log(prefix[3] - prefix[1]); // sales[1] + sales[2]\n",
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting the starting `0`, so every index is one off and ranges that begin at index 0 cannot be answered.",
    "Writing `prefix[to] - prefix[from]`, which leaves out the item at `to`.",
  ],
  lessons: ["algorithms/string-and-array-patterns"],
});
