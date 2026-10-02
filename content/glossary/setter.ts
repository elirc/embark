import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "setter",
  title: "Setter",
  definition:
    "A method written with `set` in front, such as `set level(value) { ... }`, that runs when you assign to that property: `volume.level = 7`. It is the place to check or tidy a value before storing it, usually in a property with a different name such as `_level`. It is normally paired with a [getter](/reference/getter) of the same name.",
  example: {
    files: {
      "main.js":
        "class Volume {\n  constructor(level) {\n    this.level = level;\n  }\n  get level() {\n    return this._level;\n  }\n  set level(value) {\n    this._level = Math.min(10, Math.max(0, value));\n  }\n}\nconst volume = new Volume(4);\nvolume.level = 15;\nconsole.log(volume.level);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Storing the value under the setter's own name, as in `set level(v) { this.level = v; }`. The assignment calls the setter again, forever, and the program stops with `RangeError: Maximum call stack size exceeded`.",
    "Forgetting the getter. With only a setter, reading the property gives `undefined`.",
  ],
  lessons: ["objects-and-classes/methods-getters-setters"],
});
