import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "greedy-algorithm",
  title: "Greedy algorithm",
  definition:
    "An algorithm that makes the choice that looks best right now at every step and never goes back on it. It is quick and often good enough, but because it never reconsiders, it can miss the best answer, which a search such as [backtracking](/reference/backtracking) would find.",
  example: {
    files: {
      "main.js":
        "// Pay 6 with coins of 4, 3 and 1, always taking the biggest coin that fits.\nconst coins = [4, 3, 1];\nlet left = 6;\nconst used = [];\nfor (const coin of coins) {\n  while (coin <= left) {\n    used.push(coin);\n    left -= coin;\n  }\n}\nconsole.log(used); // [4, 1, 1]: three coins, but 3 + 3 needs only two\n",
    },
    mode: "console",
  },
  mistakes: [
    "Assuming the greedy answer is the best one. Check it, or compare it with a search that tries every choice.",
    "Forgetting that the order of the items changes the greedy answer: the same rule applied in another order can give a better or worse result.",
  ],
  lessons: [],
});
