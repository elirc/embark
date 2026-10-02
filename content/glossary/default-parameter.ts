import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "default-parameter",
  title: "Default parameter",
  definition:
    'A [parameter](/reference/parameter) with a fallback value written after `=`, as in `function greet(name = "friend")`. The default is used when the argument is missing or `undefined`; any other value, even `0` or `null`, is used as given.',
  example: {
    files: {
      "main.js":
        'function greet(name = "friend") {\n  return `Hello, ${name}!`;\n}\n\nconsole.log(greet("Ada"));\nconsole.log(greet());\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting the default to replace `0` or an empty string. Only a missing or `undefined` argument uses it.",
    "Putting a parameter with a default before one without, so callers must pass `undefined` to reach the second one.",
  ],
  lessons: ["functions/default-and-rest-parameters"],
});
