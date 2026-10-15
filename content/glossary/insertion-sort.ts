import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "insertion-sort",
  title: "Insertion sort",
  definition:
    "A sorting method that grows a sorted part at the start of the array: it takes the next item and shifts every bigger item one place right until the item's spot is free. It is fast on arrays that are almost sorted and slow (about `n × n / 2` comparisons) on arrays in reverse order. It is stable when it shifts only strictly bigger items.",
  example: {
    files: {
      "main.js":
        "const items = [3, 1, 2];\nfor (let i = 1; i < items.length; i++) {\n  const current = items[i];\n  let j = i - 1;\n  while (j >= 0 && items[j] > current) {\n    items[j + 1] = items[j];\n    j--;\n  }\n  items[j + 1] = current;\n}\nconsole.log(items);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Writing `>=` in the shifting condition, which moves equal items past each other and makes the sort unstable.",
    "Putting `current` back at `items[j]` instead of `items[j + 1]`; when the loop stops, `j` is just left of the gap.",
  ],
  lessons: ["algorithms/sorting-algorithms"],
});
