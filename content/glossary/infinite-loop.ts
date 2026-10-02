import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "infinite-loop",
  title: "Infinite loop",
  definition:
    "A loop whose condition never becomes false, so it never ends. In a normal browser tab it freezes the page. Hoist stops any loop that runs for more than 3 seconds with a `LoopGuardError`.",
  example: {
    files: {
      "main.js":
        "// This loop ends because n changes on every iteration.\n// Delete the line n++; and run it to see Hoist stop the loop.\nlet n = 0;\nwhile (n < 3) {\n  n++;\n}\nconsole.log(n);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting the line that changes the counter.",
    "Changing the counter in the wrong direction, such as `n++` when the condition waits for n to drop below 0.",
    "Skipping the counter update with `continue` in a while loop.",
  ],
  lessons: ["decisions-and-loops/while-loops"],
});
