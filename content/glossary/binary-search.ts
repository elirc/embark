import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "binary-search",
  title: "Binary search",
  definition:
    "A way to find a value in a **sorted** array by looking at the middle item and throwing away the half that cannot hold the target, again and again. Two indexes, `lo` and `hi`, mark the part still in play. It needs about log₂ n steps: 20 for a million items.",
  example: {
    files: {
      "main.js":
        "function binarySearch(items, target) {\n  let lo = 0;\n  let hi = items.length - 1;\n  while (lo <= hi) {\n    const mid = Math.floor((lo + hi) / 2);\n    if (items[mid] === target) {\n      return mid;\n    } else if (items[mid] < target) {\n      lo = mid + 1;\n    } else {\n      hi = mid - 1;\n    }\n  }\n  return -1;\n}\n\nconsole.log(binarySearch([3, 8, 15, 21, 40], 21));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Running it on an array that is not sorted: it does not crash, it just gives wrong answers.",
    "Looping while `lo < hi`, which never checks the last remaining candidate.",
    "Writing `lo = mid` instead of `lo = mid + 1`, which can leave the loop stuck forever.",
  ],
  lessons: ["algorithms/binary-search"],
});
