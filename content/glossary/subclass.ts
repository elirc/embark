import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "subclass",
  title: "Subclass",
  definition:
    "A class declared with `extends`, so that it builds on a parent class. It is also called a child class or derived class. Its constructor must call `super(...)` before it uses `this`.",
  example: {
    files: {
      "main.js":
        'class Lamp {\n  constructor(watts) {\n    this.watts = watts;\n  }\n}\n\nclass DeskLamp extends Lamp {\n  constructor(watts, arm) {\n    super(watts);\n    this.arm = arm;\n  }\n}\n\nconst lamp = new DeskLamp(8, "bendy");\nconsole.log(lamp.watts, lamp.arm);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using `this` before `super(...)` in the subclass constructor, which throws a ReferenceError.",
    "Forgetting to pass the parent's values to `super(...)`, so the parent's properties end up undefined.",
  ],
  lessons: ["objects-and-classes/inheritance"],
});
