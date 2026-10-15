import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "selection-sort",
  title: "Selection sort",
  definition:
    "A sorting method that fills the array one position at a time: in pass `i` it finds the smallest item from position `i` to the end and swaps it into position `i`. It always makes about `n × n / 2` comparisons, and its long-distance swaps make it unstable.",
  example: {
    files: {
      "main.js":
        'const items = [4, 1, 3, 2];\nfor (let i = 0; i < items.length - 1; i++) {\n  let smallest = i;\n  for (let j = i + 1; j < items.length; j++) {\n    if (items[j] < items[smallest]) {\n      smallest = j;\n    }\n  }\n  [items[i], items[smallest]] = [items[smallest], items[i]];\n  console.log("after pass", i, items.join(" "));\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Stopping the inner search one item early, so the last item is never considered as the smallest.",
    "Swapping inside the inner loop every time a smaller item is found, instead of once after the search.",
  ],
  lessons: ["algorithms/sorting-algorithms"],
});
