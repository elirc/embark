import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "range-error",
  title: "RangeError",
  definition:
    'An error that means a value has the right type but lies outside the allowed range, such as `(5).toFixed(200)` or `"ab".repeat(-1)`. Throw one yourself with `throw new RangeError(message)` when a number is too small or too large for your function. Endless recursion also ends in `RangeError: Maximum call stack size exceeded`.',
  example: {
    files: {
      "main.js":
        'function setVolume(level) {\n  if (level < 0 || level > 10) {\n    throw new RangeError(`Volume must be from 0 to 10, not ${level}`);\n  }\n  return level;\n}\n\ntry {\n  setVolume(11);\n} catch (error) {\n  console.log(error.name, "-", error.message);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Throwing a TypeError for a number that is merely too big. The type is fine, so RangeError says more.",
    "Passing a number of digits above 100 to `toFixed`.",
  ],
  lessons: [
    "functions/recursion",
    "objects-and-classes/methods-getters-setters",
    "modern-javascript/error-types",
  ],
});
