import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "barrel-file",
  title: "Barrel file",
  definition:
    'A module, usually called `index.js`, that only re-exports what the other files in its folder export, so the rest of the program can import from one place: `export { addTask } from "./state.js";` passes on the listed names and `export * from "./render.js";` passes on every named export.',
  example: {
    files: {
      "main.js":
        'import { greet, shout } from "./words/index.js";\n\nconsole.log(greet("Ana"));\nconsole.log(shout("hi"));\n',
      "words/index.js": 'export { greet } from "./greet.js";\nexport * from "./shout.js";\n',
      "words/greet.js": "export function greet(name) {\n  return `Hello, ${name}`;\n}\n",
      "words/shout.js": "export function shout(text) {\n  return `${text.toUpperCase()}!`;\n}\n",
    },
    mode: "console",
  },
  mistakes: [
    "Importing from the barrel inside its own folder, which can close a circle through `index.js`.",
    "Expecting re-exported names to be usable inside the barrel itself. A re-export only passes them on.",
  ],
  lessons: ["modern-javascript/structuring-programs"],
});
