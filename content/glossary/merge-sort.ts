import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "merge-sort",
  title: "Merge sort",
  definition:
    "A sorting method that splits the array in half, sorts each half with [recursion](/reference/recursion), and merges the two sorted halves by repeatedly taking the smaller front item. It needs about `n × log₂ n` steps and is stable.",
  example: {
    files: {
      "main.js":
        "function merge(left, right) {\n  const result = [];\n  let i = 0;\n  let j = 0;\n  while (i < left.length && j < right.length) {\n    if (left[i] <= right[j]) {\n      result.push(left[i++]);\n    } else {\n      result.push(right[j++]);\n    }\n  }\n  return [...result, ...left.slice(i), ...right.slice(j)];\n}\n\nfunction mergeSort(items) {\n  if (items.length <= 1) {\n    return items;\n  }\n  const mid = Math.floor(items.length / 2);\n  return merge(mergeSort(items.slice(0, mid)), mergeSort(items.slice(mid)));\n}\n\nconsole.log(mergeSort([5, 2, 4, 1, 3]));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Using `items.length === 0` as the only base case: a one-item array then splits into itself forever and overflows the stack.",
    "Forgetting the items left over in one half when the other half runs out during the merge.",
  ],
  lessons: ["algorithms/sorting-algorithms"],
});
