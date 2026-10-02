import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "while-loop",
  title: "while loop",
  definition:
    "A loop written `while (condition) { ... }`. Before every run of the block it checks the condition: while it is `true`, the block runs again; once it is `false`, the program moves on to the line after the loop. Use it when you do not know in advance how many times to repeat.",
  example: {
    files: {
      "main.js":
        "let height = 2;\nlet weeks = 0;\nwhile (height < 50) {\n  height *= 2;\n  weeks++;\n}\nconsole.log(weeks, height);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Not changing anything inside the block that the condition uses, which makes an infinite loop.",
    "Expecting the loop to stop in the middle of the block the moment the condition turns false. The condition is only checked at the top, before each run.",
  ],
  lessons: ["decisions-and-loops/while-loops"],
});
