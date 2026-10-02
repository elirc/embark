import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "decrement",
  title: "Decrement",
  definition:
    "To take 1 away from a variable. `count--` is the short way to write `count = count - 1` or `count -= 1`. Loops that count down use it.",
  example: {
    files: {
      "main.js":
        'let seconds = 3;\nwhile (seconds > 0) {\n  console.log(seconds);\n  seconds--;\n}\nconsole.log("Go!");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using `++` in a loop that counts down. The counter moves away from the end and the loop never stops.",
  ],
  lessons: ["decisions-and-loops/while-loops"],
});
