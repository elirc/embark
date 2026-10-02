import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "live-binding",
  title: "Live binding",
  definition:
    "The link between an imported name and the exporting module's variable. An import is not a copy: when the exporting module changes the variable, every importer sees the new value. The link is read-only on the importing side, so assigning to an imported name throws `TypeError: Assignment to constant variable.`",
  example: {
    files: {
      "main.js":
        'import { count, increment } from "./counter.js";\n\nconsole.log(count);\nincrement();\nincrement();\nconsole.log(count);\n',
      "counter.js":
        "export let count = 0;\n\nexport function increment() {\n  count = count + 1;\n}\n",
    },
    mode: "console",
  },
  mistakes: [
    "Expecting an imported value to stay as it was when the import ran.",
    "Assigning to an imported variable. Export a function from its module that changes it instead.",
  ],
  lessons: ["modern-javascript/structuring-programs"],
});
