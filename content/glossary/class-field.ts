import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "class-field",
  title: "Class field",
  definition:
    "A property declared directly in a [class](/reference/class) body, such as `count = 0;`. Every new [instance](/reference/instance) gets its own copy, set before the constructor's own lines run. Fields suit starting values that do not come from arguments.",
  example: {
    files: {
      "main.js":
        'class Counter {\n  count = 0;\n  constructor(label) {\n    this.label = label;\n  }\n  add() {\n    this.count = this.count + 1;\n  }\n}\nconst laps = new Counter("Laps");\nlaps.add();\nconsole.log(laps);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing `let count = 0;` or `this.count = 0;` in the class body. A field is just the name, `=` and the value.",
    "Using a field as a variable inside a method, as in `count + 1`. Read it with `this.count`.",
  ],
  lessons: ["objects-and-classes/classes"],
});
