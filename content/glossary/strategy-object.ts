import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "strategy-object",
  title: "Strategy object",
  definition:
    "A small object passed to a constructor or function to decide how one step of a job is done. The receiver only calls an agreed method, such as `draw(size)`, so any object with that method can be swapped in without writing a new class.",
  example: {
    files: {
      "main.js":
        'const polite = {\n  greet(name) {\n    return `Good morning, ${name}.`;\n  },\n};\nconst casual = {\n  greet(name) {\n    return `Hey ${name}!`;\n  },\n};\n\nclass Host {\n  constructor(style) {\n    this.style = style;\n  }\n  welcome(name) {\n    return this.style.greet(name);\n  }\n}\n\nconsole.log(new Host(polite).welcome("Ana"));\nconsole.log(new Host(casual).welcome("Ana"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing a subclass for every variation when only one step changes. Pass a different strategy object instead.",
  ],
  lessons: ["objects-and-classes/composition"],
});
