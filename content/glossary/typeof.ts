import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "typeof",
  title: "typeof",
  definition:
    'An operator that gives back the name of a value\'s type, as a string. Write it before the value: `typeof 42` gives `"number"` and `typeof "hi"` gives `"string"`.',
  example: {
    files: {
      "main.js":
        'console.log(typeof 42);\nconsole.log(typeof "hi");\nconsole.log(typeof true);\nconsole.log(typeof undefined);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting `typeof` to print something by itself. Put it inside `console.log` to see the result.",
    'Being surprised by `typeof null`, which gives `"object"` because of an old mistake in the language.',
  ],
  lessons: ["first-steps/values-and-types"],
});
