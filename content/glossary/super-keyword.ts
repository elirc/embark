import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "super-keyword",
  title: "super keyword",
  definition:
    "Inside a [subclass](/reference/subclass), `super` reaches the parent class. In a constructor, `super(...)` runs the parent's constructor and must come before any use of `this`. In a method, `super.name(...)` calls the parent's version of a method the subclass [overrides](/reference/method-overriding).",
  example: {
    files: {
      "main.js":
        'class Greeter {\n  greet(name) {\n    return `Hello, ${name}`;\n  }\n}\n\nclass PoliteGreeter extends Greeter {\n  greet(name) {\n    return `${super.greet(name)}, nice to meet you`;\n  }\n}\n\nconsole.log(new PoliteGreeter().greet("Ada"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing `this.greet(name)` inside an override of `greet` to reach the parent. That calls the override itself, forever.",
    "Calling `super(...)` after a line that uses `this` in a subclass constructor.",
  ],
  lessons: ["objects-and-classes/inheritance"],
});
