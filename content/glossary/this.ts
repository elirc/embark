import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "this",
  title: "this keyword",
  definition:
    "A keyword that, inside a [method](/reference/method), means the object the method was called on. In `timer.describe()`, `this` inside `describe` is `timer`, so `this.label` reads the timer's own label. Arrow functions do not get a `this` of their own.",
  example: {
    files: {
      "main.js":
        'const timer = {\n  label: "Tea",\n  seconds: 180,\n  describe() {\n    return `${this.label}: ${this.seconds} seconds`;\n  },\n};\nconsole.log(timer.describe());\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing a method as an arrow function, as in `describe: () => this.label`. The arrow function has no `this` of its own, so `this` is not the object and reading `this.label` fails.",
    "Leaving out `this.` inside a method, as in `return label;`. That looks for a variable called label, not the object's property.",
  ],
  lessons: ["arrays-and-objects/objects"],
});
