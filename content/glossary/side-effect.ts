import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "side-effect",
  title: "Side effect",
  definition:
    "Anything a function does besides returning a value that the rest of the program or the person watching can notice: printing with `console.log`, drawing with the pen, or changing a variable declared outside the function.",
  example: {
    files: {
      "main.js":
        "let total = 0;\nfunction add(n) {\n  total = total + n; // side effect\n  return total;\n}\nconsole.log(add(5));\nconsole.log(add(5));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Hiding side effects inside functions whose name suggests they only work something out.",
    "Trying to remove every side effect. A program must print or draw something; keep those parts in a few clear places.",
  ],
  lessons: ["functions/pure-functions"],
});
