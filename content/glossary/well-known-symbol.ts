import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "well-known-symbol",
  title: "Well-known symbol",
  definition:
    "A [symbol](/reference/symbol) built into JavaScript and kept on `Symbol`, used to name the methods of a [protocol](/reference/protocol): `Symbol.iterator` (for...of and spread), `Symbol.toPrimitive` (turning an object into a number or text) and `Symbol.toStringTag` (the name in `[object Name]`).",
  example: {
    files: {
      "main.js":
        'const dice = {\n  *[Symbol.iterator]() {\n    yield 1;\n    yield 2;\n    yield 3;\n  },\n  [Symbol.toStringTag]: "Dice",\n};\nconsole.log([...dice]);\nconsole.log(String(dice));\n',
    },
    mode: "console",
  },
  mistakes: [
    'Writing `Symbol("iterator")`, which makes a new unrelated symbol, instead of `Symbol.iterator`.',
    "Writing the key without square brackets, which makes a string key called `Symbol`.",
  ],
  lessons: ["modern-javascript/symbols-and-protocols"],
});
