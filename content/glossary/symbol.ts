import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "symbol",
  title: "Symbol value",
  definition:
    'A simple value made with `Symbol("description")` that is equal only to itself, so it makes a property key that can never clash with another. Symbol-keyed properties are left out of `Object.keys`, `for...in` and `JSON.stringify`. `typeof` gives `"symbol"`.',
  example: {
    files: {
      "main.js":
        'const SEEN = Symbol("seen");\nconst note = { text: "Buy bread" };\nnote[SEEN] = true;\nconsole.log(note[SEEN], JSON.stringify(note));\nconsole.log(Symbol("seen") === SEEN);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting two symbols with the same description to be equal.",
    "Joining a symbol to text with `+`, which throws a TypeError. Use `.description` or `String(symbol)`.",
    "Writing `note.SEEN` instead of `note[SEEN]`, which reads a string key called SEEN.",
  ],
  lessons: ["modern-javascript/symbols-and-protocols"],
});
