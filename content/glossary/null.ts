import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "null",
  title: "null",
  definition:
    "A value that means 'empty on purpose'. Programmers write `null` to say there is deliberately no value. Because of an old mistake in JavaScript, `typeof null` gives `\"object\"`.",
  example: {
    files: {
      "main.js":
        "const middleName = null;\nconsole.log(middleName);\nconsole.log(typeof middleName);\n",
    },
    mode: "console",
  },
  mistakes: [
    'Trusting `typeof` for null. It says `"object"`, but null is its own kind of value.',
    "Mixing up `null` and `0`. Zero is a number; null means no value at all.",
  ],
  lessons: ["first-steps/values-and-types"],
});
