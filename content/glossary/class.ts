import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "class",
  title: "JavaScript class",
  definition:
    "A blueprint for making many objects of the same shape. `class Name { ... }` holds a [constructor](/reference/constructor) that sets up each new object and methods that every object shares (they live on `Name.prototype`). You make an object from it with [`new`](/reference/new-operator), and each one is an [instance](/reference/instance) of the class. Class names start with a capital letter.",
  example: {
    files: {
      "main.js":
        'class Plant {\n  constructor(name, waterEvery) {\n    this.name = name;\n    this.waterEvery = waterEvery;\n  }\n  describe() {\n    return `${this.name}: water every ${this.waterEvery} days`;\n  }\n}\nconst fern = new Plant("Fern", 3);\nconsole.log(fern.describe());\nconsole.log(fern);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Calling the class without `new`, as in `Plant(\"Fern\", 3)`. The program stops with `TypeError: Class constructor Plant cannot be invoked without 'new'`.",
    "Using a class above the line that declares it. Unlike a function declaration, a class cannot be used before its declaration.",
    "Putting commas between methods, as in an object literal. Methods in a class body have no commas.",
  ],
  lessons: ["objects-and-classes/classes"],
});
