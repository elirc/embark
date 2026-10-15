import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "quicksort",
  title: "Quicksort",
  definition:
    "A sorting method that picks one item as the pivot, splits the other items into those smaller than the pivot and those that are not, sorts both parts with [recursion](/reference/recursion) and joins them around the pivot. It is usually very fast, but a poor choice of pivot can make it as slow as bubble sort.",
  example: {
    files: {
      "main.js":
        "function quickSort(items) {\n  if (items.length <= 1) {\n    return items;\n  }\n  const [pivot, ...rest] = items;\n  const smaller = rest.filter((x) => x < pivot);\n  const notSmaller = rest.filter((x) => x >= pivot);\n  return [...quickSort(smaller), pivot, ...quickSort(notSmaller)];\n}\n\nconsole.log(quickSort([3, 6, 1, 3, 2]));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Splitting with `<` and `>`, so every other copy of the pivot value disappears.",
    "Always picking the first item as the pivot on data that is already sorted, which makes every split lopsided.",
  ],
  lessons: ["algorithms/sorting-algorithms"],
});
