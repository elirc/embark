import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "camel-case",
  title: "Camel case",
  definition:
    "The usual style for JavaScript names made of several words: the first word in small letters and each following word starting with a capital, as in `moonCount` or `firstName`.",
  example: {
    files: {
      "main.js":
        'const firstName = "Lin";\nconst moonCount = 2;\nconsole.log(firstName, moonCount);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Putting spaces or dashes in a name. `moon count` and `moon-count` are not valid names.",
    "Mixing styles, so the same variable is typed `moonCount` in one place and `mooncount` in another.",
  ],
  lessons: ["first-steps/variables"],
});
