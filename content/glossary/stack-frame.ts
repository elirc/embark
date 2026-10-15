import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "stack-frame",
  title: "Stack frame",
  definition:
    "One call on the [call stack](/reference/call-stack), and one line of a [stack trace](/reference/stack-trace). `at lineTotal (cart.js:2:15)` means: inside the function `lineTotal`, in the file `cart.js`, on line 2, at column 15. A frame with no function name, such as `at main.js:15:23`, is top-level code or a nameless callback.",
  example: {
    files: {
      "main.js":
        'function inner() {\n  console.log("inner: the newest frame, on top");\n}\nfunction outer() {\n  console.log("outer: waiting below inner");\n  inner();\n}\nouter(); // the top level is the bottom frame\n',
    },
    mode: "console",
  },
  mistakes: [
    "Reading the second number as the line. The numbers after the file name are line, then column.",
    "Assuming every frame is your code. Frames such as `at Array.map (<anonymous>)` come from built-in methods.",
  ],
  lessons: ["debugging-and-testing/stack-traces"],
});
