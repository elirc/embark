import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "json",
  title: "JSON",
  definition:
    "JavaScript Object Notation: a text format for data that looks like object and array literals with stricter rules (double quotes on every key and string, no trailing commas, no comments, no functions or `undefined`). `JSON.stringify(value)` turns a value into JSON text, `JSON.stringify(value, null, 2)` pretty-prints it, and `JSON.parse(text)` reads it back.",
  example: {
    files: {
      "main.js":
        'const kite = { title: "Kite", colors: ["red", "gold"] };\nconst text = JSON.stringify(kite);\nconsole.log(text);\nconsole.log(JSON.parse(text).colors[1]);\nconsole.log(JSON.stringify(kite, null, 2));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing JSON with single quotes or keys without quotes. `JSON.parse` stops with a SyntaxError such as `Expected property name or '}' in JSON at position 1`.",
    "Leaving a comma after the last property, which JavaScript allows but JSON does not.",
    "Expecting a Date, Map, Set or method to survive a round trip. Dates come back as strings, Maps and Sets as `{}`, and methods are dropped.",
  ],
  lessons: ["arrays-and-objects/json"],
});
