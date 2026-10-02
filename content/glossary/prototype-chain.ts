import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "prototype-chain",
  title: "Prototype chain",
  definition:
    "The line of [prototypes](/reference/prototype) JavaScript follows when it looks up a property: the object itself, then its prototype, then that object's prototype, until it reaches `null`. An array's chain is the array, then `Array.prototype` (where `map` and `push` live), then `Object.prototype`, then `null`. If no link has the property, the result is `undefined`.",
  example: {
    files: {
      "main.js":
        "const scores = [3, 7];\nconsole.log(Object.getPrototypeOf(scores) === Array.prototype);\nconsole.log(Object.getPrototypeOf(Array.prototype) === Object.prototype);\nconsole.log(Object.getPrototypeOf(Object.prototype));\nconsole.log(scores.map === [].map);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Thinking each array carries its own copy of `map`, `filter` and `push`. They live once on `Array.prototype` and every array finds them through the chain.",
    "Expecting a missing property to be an error. The lookup just reaches `null` and gives `undefined`.",
  ],
  lessons: ["objects-and-classes/prototypes"],
});
