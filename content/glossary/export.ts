import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "export",
  title: "export",
  definition:
    "The keyword that shares a value from a [module](/reference/module) with other files: `export function area(r) { ... }`, `export const RATE = 3;` or `export default ...`. Anything not exported stays private to its file.",
  example: {
    files: {
      "main.js": 'import { area } from "./circle.js";\n\nconsole.log(area(2).toFixed(2));\n',
      "circle.js": "export function area(radius) {\n  return Math.PI * radius * radius;\n}\n",
    },
    mode: "console",
  },
  mistakes: [
    'Writing the function but forgetting `export`, so the import stops with "does not export anything called ...".',
    "Exporting a name with a typo, so the import line and the export no longer match.",
  ],
  lessons: ["modern-javascript/import-and-export"],
});
