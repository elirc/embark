import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "inheritance",
  title: "Inheritance",
  definition:
    "Building one class on top of another with `extends`. Objects made from the [subclass](/reference/subclass) get every method of the parent class and can add or [override](/reference/method-overriding) their own. Use it when the subclass really is a kind of the parent.",
  example: {
    files: {
      "main.js":
        'class Plant {\n  constructor(name) {\n    this.name = name;\n  }\n  water() {\n    return `${this.name} is watered`;\n  }\n}\n\nclass Cactus extends Plant {}\n\nconst spike = new Cactus("Spike");\nconsole.log(spike.water());\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using inheritance for a has-a relationship, such as a torch extending a battery. Hold the part as a property instead.",
    "Building deep trees of subclasses. A change at the top can break classes far below it.",
  ],
  lessons: ["objects-and-classes/inheritance"],
});
