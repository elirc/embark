import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "own-property",
  title: "Own property",
  definition:
    "A property stored on the object itself, not found through its [prototype](/reference/prototype). `Object.hasOwn(obj, key)` (or `obj.hasOwnProperty(key)`) is true only for own properties, while `key in obj` is true for inherited ones too. `Object.keys`, `console.log` and the card helper show own properties only.",
  example: {
    files: {
      "main.js":
        'const base = { wheels: 2 };\nconst bike = Object.create(base);\nbike.color = "red";\n\nconsole.log(Object.hasOwn(bike, "color"));\nconsole.log(Object.hasOwn(bike, "wheels"));\nconsole.log("wheels" in bike);\nconsole.log(Object.keys(bike));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using `in` to ask whether an object set a value itself. `in` also finds inherited properties; use `Object.hasOwn`.",
    'Writing `Object.hasOwn("color", bike)`. The object comes first, then the key.',
  ],
  lessons: ["objects-and-classes/prototypes"],
});
