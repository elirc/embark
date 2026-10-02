import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "undefined",
  title: "undefined",
  definition:
    "A value that means 'no value has been given yet'. JavaScript uses it by itself, for example for a variable declared with `let` but not yet assigned, or for a function call that gives nothing back. Its type is also called undefined.",
  example: {
    files: {
      "main.js": "let answer;\nconsole.log(answer);\nconsole.log(typeof answer);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Seeing `undefined` in the output and not asking why. It usually means something was never given a value.",
    'Writing `"undefined"` in quotes, which is a string, not the undefined value.',
  ],
  lessons: ["first-steps/values-and-types"],
});
