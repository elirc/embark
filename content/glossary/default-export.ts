import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "default-export",
  title: "Default export",
  definition:
    'The one main value of a [module](/reference/module), marked `export default`. It is imported without curly brackets, under any name you choose: `import formatPrice from "./money.js";`. A file has at most one.',
  example: {
    files: {
      "main.js": 'import shout from "./shout.js";\n\nconsole.log(shout("ready"));\n',
      "shout.js": "export default function (text) {\n  return `${text.toUpperCase()}!`;\n}\n",
    },
    mode: "console",
  },
  mistakes: [
    "Putting a default import in curly brackets, which asks for a named export instead.",
    "Writing `export default` twice in one file.",
  ],
  lessons: ["modern-javascript/import-and-export"],
});
