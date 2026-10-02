import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "module",
  title: "JavaScript module",
  definition:
    "A JavaScript file that keeps its own variables to itself and shares only what it marks with [export](/reference/export). Other files bring those values in with an [import](/reference/import). Every file in a Hoist program is a module.",
  example: {
    files: {
      "main.js": 'import { greet } from "./greetings.js";\n\nconsole.log(greet("Noor"));\n',
      "greetings.js": "export function greet(name) {\n  return `Hello, ${name}!`;\n}\n",
    },
    mode: "console",
  },
  mistakes: [
    'Leaving `.js` off the path, as in `from "./greetings"`. Hoist needs the full file name.',
    "Expecting another file's variables to be visible without importing them.",
  ],
  lessons: ["modern-javascript/import-and-export"],
});
