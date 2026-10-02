import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "named-export",
  title: "Named export",
  definition:
    'A value a [module](/reference/module) shares under its own name, imported by that name in curly brackets: `import { area, RATE } from "./shapes.js";`. A file can have any number of them. Rename one on import with `as`.',
  example: {
    files: {
      "main.js":
        'import { WIDTH, HEIGHT as tall } from "./sizes.js";\n\nconsole.log(WIDTH, tall);\n',
      "sizes.js": "export const WIDTH = 400;\nexport const HEIGHT = 300;\n",
    },
    mode: "console",
  },
  mistakes: [
    "Leaving out the curly brackets, which asks for the default export instead.",
    "Importing two values with the same name from two files without renaming one with `as`.",
  ],
  lessons: ["modern-javascript/import-and-export"],
});
