import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "nullish-assignment",
  title: "Nullish assignment",
  definition:
    "The `??=` operator: `x ??= value` assigns `value` only when `x` is null or undefined. It is short for `x = x ?? value` and is handy for filling in missing settings: `options.size ??= 10;`.",
  example: {
    files: {
      "main.js":
        'const options = { size: 0 };\noptions.size ??= 10;\noptions.color ??= "teal";\nconsole.log(options);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using `||=` instead, which also replaces 0, empty strings and false.",
    "Using it on a `const` variable itself (`limit ??= 5` where `limit` is a const), which throws when it tries to assign.",
  ],
  lessons: ["modern-javascript/optional-chaining-and-nullish"],
});
