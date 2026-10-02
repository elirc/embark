import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "remainder",
  title: "Remainder (%)",
  definition:
    "The `%` operator. It divides the left number by the right one in whole numbers and gives what is left over: `17 % 5` is `2`. `n % 2` is `0` for even numbers and `1` for odd ones.",
  example: {
    files: {
      "main.js":
        "console.log(17 % 5);\nconsole.log(12 % 4);\nconsole.log(7 % 2);\nconsole.log(200 % 60);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Reading `%` as 'percent'. It has nothing to do with percentages.",
    "Expecting `17 % 5` to give how many times 5 fits (3). It gives what is left over (2).",
  ],
  lessons: ["first-steps/numbers"],
});
