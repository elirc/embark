import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "protocol",
  title: "Protocol",
  definition:
    'An agreement between an object and the language: when the object has a method with a certain name, JavaScript calls it at a certain moment. `for...of` calls `[Symbol.iterator]()`, a template literal calls `[Symbol.toPrimitive]("string")`, and `JSON.stringify` calls `toJSON()`.',
  example: {
    files: {
      "main.js":
        'const distance = {\n  metres: 1500,\n  [Symbol.toPrimitive](hint) {\n    if (hint === "number") return this.metres;\n    return `${this.metres / 1000} km`;\n  },\n};\nconsole.log(`Run ${distance} today`);\nconsole.log(distance - 500);\nconsole.log(distance * 2);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Misspelling the method name, so JavaScript never calls it and nothing tells you why.",
    "Returning an object from `Symbol.toPrimitive`, which throws a TypeError. It must return a simple value.",
  ],
  lessons: [
    "modern-javascript/iterators-and-generators",
    "modern-javascript/symbols-and-protocols",
  ],
});
