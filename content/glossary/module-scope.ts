import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "module-scope",
  title: "Module scope",
  definition:
    "The [scope](/reference/scope) of a whole [module](/reference/module) file. A variable declared at the top of a file belongs to that file: other files cannot read it unless it is exported, and two files can use the same name without a clash.",
  example: {
    files: {
      "main.js":
        'import { visit } from "./visits.js";\n\nvisit();\nconsole.log(visit());\nconsole.log(typeof total);\n',
      "visits.js":
        "let total = 0;\n\nexport function visit() {\n  total += 1;\n  return total;\n}\n",
    },
    mode: "console",
  },
  mistakes: [
    "Trying to read another file's variable directly. Export a function that gives it back instead.",
    "Expecting a module's code to run again on every import. It runs once, and every importer shares it.",
  ],
  lessons: ["modern-javascript/import-and-export"],
});
