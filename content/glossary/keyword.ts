import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "keyword",
  title: "Keyword",
  definition:
    "A word with a special meaning in JavaScript, such as `const`, `let`, `typeof`, `true` or `null`. Keywords are always written in small letters, and you cannot use them as variable names.",
  example: {
    files: {
      "main.js":
        "// const and typeof are keywords; age is a name we chose.\nconst age = 12;\nconsole.log(typeof age);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Writing a keyword with a capital letter, such as `Const` or `True`.",
    "Trying to name a variable after a keyword, such as `const let = 5;`.",
  ],
  lessons: ["first-steps/variables"],
});
