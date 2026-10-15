import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "stack-trace",
  title: "Stack trace",
  definition:
    "The record of the function calls that were running when an error was thrown: the error's name and message, then one [stack frame](/reference/stack-frame) per call. The top frame is where the error was thrown; each frame called the one above it; the bottom frame is where it all started.",
  example: {
    files: {
      "main.js":
        '// Without the try...catch, Hoist would record this trace:\n// RangeError: qty cannot be negative\n//     at lineTotal (main.js:7:11)\n//     at main.js:12:3\nfunction lineTotal(qty) {\n  if (qty < 0) {\n    throw new RangeError("qty cannot be negative");\n  }\n  return qty * 4;\n}\ntry {\n  lineTotal(-1);\n} catch (error) {\n  console.log(error.name, error.message);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Fixing only the top frame's line. It is where the problem was noticed; the bad value often came from a frame further down.",
    "Reading library frames first. Look for the first frame in your own files.",
  ],
  lessons: ["debugging-and-testing/stack-traces"],
});
