import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "sliding-window",
  title: "Sliding window",
  definition:
    "A stretch of items in a row, between a `left` and a `right` index, that moves along an array or string. As it slides you update what you know about it (add what enters, remove what leaves) instead of recomputing the whole stretch. A fixed window keeps its size; a growing window extends on the right and shrinks on the left when a rule breaks. Either way the work is O(n).",
  example: {
    files: {
      "main.js":
        "const temps = [3, 8, 1, 9, 4];\nconst k = 2;\nlet sum = temps[0] + temps[1];\nlet best = sum;\nfor (let right = k; right < temps.length; right++) {\n  sum += temps[right] - temps[right - k];\n  best = Math.max(best, sum);\n}\nconsole.log(best);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Recomputing every window with an inner loop, which costs about n × k instead of n.",
    "Starting `best` at 0, which is wrong when every window sum is negative. Start from the first window.",
  ],
  lessons: ["algorithms/two-pointers-and-sliding-windows"],
});
