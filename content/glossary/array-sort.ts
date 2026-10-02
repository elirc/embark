import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "array-sort",
  title: "sort (array method)",
  definition:
    "`list.sort()` puts the items of an array in order and changes that array ([mutation](/reference/mutation)). With no argument it compares items as text, so numbers need a [compare function](/reference/compare-function). `list.toSorted()` does the same on a copy and leaves the original alone.",
  example: {
    files: {
      "main.js":
        "const nums = [10, 9, 1, 100];\nconsole.log(nums.toSorted());\nconsole.log(nums.toSorted((a, b) => a - b));\nconsole.log(nums);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Sorting numbers without a compare function, which puts 100 before 9.",
    "Calling `sort()` on an array you still need in its old order. Sort a copy made with `slice()`, or use `toSorted()`.",
  ],
  lessons: ["arrays-and-objects/sorting-and-searching"],
});
