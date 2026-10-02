import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "instanceof",
  title: "instanceof",
  definition:
    "An operator that asks whether an object was made by a class or by one of its subclasses. `x instanceof Shape` is `true` for a shape and for anything whose class [extends](/reference/inheritance) `Shape`, and `false` for numbers, strings and unrelated objects.",
  example: {
    files: {
      "main.js":
        "class Shape {}\nclass Circle extends Shape {}\n\nconst c = new Circle();\nconsole.log(c instanceof Circle);\nconsole.log(c instanceof Shape);\nconsole.log(new Shape() instanceof Circle);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Expecting a parent-class object to be an instance of its subclass. The check only goes up the chain.",
  ],
  lessons: ["objects-and-classes/classes", "objects-and-classes/inheritance"],
});
