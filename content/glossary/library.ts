import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "library",
  title: "Library",
  definition:
    "A collection of ready-made functions written for other programs to use. You bring a library's functions into your file with an [import](/reference/import). Hoist provides helper libraries such as `hoist/pen` for drawing.",
  example: {
    files: {
      "main.js": 'import { move, turn } from "hoist/pen";\n\nmove(60);\nturn(90);\nmove(60);\n',
    },
    mode: "canvas",
  },
  mistakes: [
    "Calling a library function without importing it first, which gives `... is not defined`.",
    'Misspelling the library name in the import, such as `"hoist/pens"`.',
  ],
  lessons: ["first-steps/calling-functions"],
});
