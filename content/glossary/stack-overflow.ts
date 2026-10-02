import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "stack-overflow",
  title: "Stack overflow",
  definition:
    "The error you get when the [call stack](/reference/call-stack) runs out of room, almost always because a recursive function never reaches its base case. Chrome reports it as `RangeError: Maximum call stack size exceeded`; other browsers may say `too much recursion`.",
  example: {
    files: {
      "main.js":
        'function countdown(n) {\n  if (n <= 0) {\n    return; // without this check the stack overflows\n  }\n  countdown(n - 1);\n}\ncountdown(5);\nconsole.log("Stopped safely");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Looking for a loop that runs too long. A stack overflow comes from calls that never return, not from loops.",
    "Adding a base case that the input skips past, such as `n === 0` when each call subtracts 2 from an odd number.",
  ],
  lessons: ["functions/recursion"],
});
