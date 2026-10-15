import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "bubble-sort",
  title: "Bubble sort",
  definition:
    "A sorting method that walks along the array comparing neighbours and swapping any pair in the wrong order. Each pass carries the largest remaining item to the end. It needs about `n × n / 2` comparisons for `n` items, so it is only practical for small arrays.",
  example: {
    files: {
      "main.js":
        'const items = [4, 1, 3, 2];\nfor (let pass = 1; pass < items.length; pass++) {\n  for (let i = 0; i < items.length - pass; i++) {\n    if (items[i] > items[i + 1]) {\n      [items[i], items[i + 1]] = [items[i + 1], items[i]];\n    }\n  }\n  console.log("after pass", pass, items.join(" "));\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Comparing `items[i]` with `items[i + 1]` while `i` runs to the last index, which reads past the end of the array.",
    "Expecting the smallest item to reach the front after one pass; it moves only one place left per pass.",
  ],
  lessons: ["algorithms/sorting-algorithms"],
});
