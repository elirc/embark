import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "composition",
  title: "Composition",
  definition:
    "Building an object out of smaller objects it holds as properties, instead of out of parent classes. It suits has-a links (a torch has a battery), where [inheritance](/reference/inheritance) suits is-a links. The object [delegates](/reference/delegation) work to its parts, and parts can be swapped.",
  example: {
    files: {
      "main.js":
        'class Engine {\n  start() {\n    return "vroom";\n  }\n}\n\nclass Car {\n  constructor(engine) {\n    this.engine = engine;\n  }\n  drive() {\n    return `The car goes ${this.engine.start()}`;\n  }\n}\n\nconsole.log(new Car(new Engine()).drive());\n',
    },
    mode: "console",
  },
  mistakes: [
    "Extending a class just to reuse one of its methods, when the object really has that thing rather than being one.",
  ],
  lessons: ["objects-and-classes/composition"],
});
