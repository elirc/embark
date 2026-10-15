import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "bisection",
  title: "Bisecting a bug",
  definition:
    "Halving the search for a bug again and again. Check the value in the middle of a program: if it is right, the bug is in the second half; if it is wrong, it is in the first half. Then check the middle of that half. Ten steps need only about three checks.",
  example: {
    files: {
      "main.js":
        'const text = " 12, 15 ";\nconst parts = text.split(",");\nconsole.log("middle probe:", parts); // right so far\nconst numbers = parts.map((part) => Number(part.trim()));\nconsole.log("result:", numbers);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Checking every step from the start, one by one, when probing the middle would halve the search.",
    "Moving on to the next half before you are sure whether the middle value is right.",
  ],
  lessons: ["debugging-and-testing/debugging-method"],
});
