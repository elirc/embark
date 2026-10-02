import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "object-freeze",
  title: "Object.freeze",
  definition:
    "A built-in function that locks an object's own properties: none can be changed, added or deleted. In strict mode, which Hoist uses, trying throws a TypeError. It is shallow: objects and arrays inside the frozen object can still change.",
  example: {
    files: {
      "main.js":
        'const colours = Object.freeze({ main: "teal", extras: ["gold"] });\nconsole.log(Object.isFrozen(colours));\ncolours.extras.push("plum");\nconsole.log(colours.extras);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting `Object.freeze` to lock nested objects and arrays too. Freeze each inner one, or simply never mutate them.",
    "Mixing it up with `const`, which locks the variable, not the object.",
  ],
  lessons: ["objects-and-classes/immutability"],
});
