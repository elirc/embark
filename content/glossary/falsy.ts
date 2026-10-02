import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "falsy",
  title: "Falsy",
  definition:
    'A value that counts as false when JavaScript needs a boolean, for example in a condition. There are exactly six: `false`, `0`, `""` (the empty string), `null`, `undefined` and `NaN`. Every other value is [truthy](/reference/truthy).',
  example: {
    files: {
      "main.js":
        'console.log(Boolean(0));\nconsole.log(Boolean(""));\nconsole.log(Boolean(NaN));\nconst typed = "";\nconsole.log(typed || "Guest");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using `||` or `if (value)` when `0` or an empty string is a real answer. Both treat it as missing; compare with `undefined` instead.",
    'Forgetting that the string `"0"` is not falsy. Only the number `0` is.',
  ],
  lessons: ["decisions-and-loops/truthy-and-falsy"],
});
