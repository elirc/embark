import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "import",
  title: "Import",
  definition:
    'A line at the top of a file that brings named functions in from a library: `import { move, turn } from "hoist/pen";`. List every name you need between the curly brackets, separated by commas.',
  example: {
    files: {
      "main.js": 'import { circle, color } from "hoist/pen";\n\ncolor("crimson");\ncircle(40);\n',
    },
    mode: "canvas",
  },
  mistakes: [
    "Forgetting to add a function to the import line, so calling it gives `... is not defined`.",
    "Leaving out the curly brackets or the quotes around the library name.",
    "Importing a name the library does not have, such as `draw`. The error lists the names it does export.",
  ],
  lessons: ["first-steps/calling-functions", "modern-javascript/import-and-export"],
});
