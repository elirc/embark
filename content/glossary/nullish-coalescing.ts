import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "nullish-coalescing",
  title: "Nullish coalescing",
  definition:
    'The `??` operator: `a ?? b` gives `b` when `a` is null or undefined (the two nullish values), and `a` otherwise. Unlike `||`, it keeps `0`, `""` and `false`, so it is the right fallback for values that may be missing.',
  example: {
    files: {
      "main.js":
        "const volume = 0;\nconsole.log(volume || 50);\nconsole.log(volume ?? 50);\nconsole.log(undefined ?? 50);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Using `||` for a default when 0 or an empty string is a real value.",
    "Mixing `??` with `||` or `&&` without brackets, which is a SyntaxError.",
  ],
  lessons: ["modern-javascript/optional-chaining-and-nullish"],
});
