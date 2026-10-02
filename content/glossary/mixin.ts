import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "mixin",
  title: "Mixin",
  definition:
    "A plain object of methods that you copy into other objects, usually with `Object.assign(target, ...sources)`. The methods use `this`, so they work on whichever object they are copied onto. When two sources share a name, the later one wins.",
  example: {
    files: {
      "main.js":
        'const canSing = {\n  sing() {\n    return `${this.name} sings la la`;\n  },\n};\n\nconst bird = Object.assign({ name: "Wren" }, canSing);\nconsole.log(bird.sing());\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing mixin methods as arrow functions. They have no `this` of their own, so they cannot reach the object they are copied onto.",
    "Expecting the earlier of two same-named methods to survive. `Object.assign` copies left to right, so the last one wins.",
  ],
  lessons: ["objects-and-classes/composition"],
});
