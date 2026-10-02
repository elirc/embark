import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "this",
  title: "this keyword",
  definition:
    "A keyword whose value is worked out each time a function is called, from the way it is called. In a [method](/reference/method) call such as `timer.describe()`, `this` is the object before the dot, so `this.label` reads the timer's own label. In a plain call such as `describe()` it is `undefined` ([strict mode](/reference/strict-mode)). [call, apply and bind](/reference/call-apply-bind) set it by hand, and arrow functions have no `this` of their own: they use the `this` of the code around them.",
  example: {
    files: {
      "main.js":
        'const timer = {\n  label: "Tea",\n  seconds: 180,\n  describe() {\n    return `${this.label}: ${this.seconds} seconds`;\n  },\n};\nconsole.log(timer.describe());\n\nconst describe = timer.describe;\nconsole.log(describe.call({ label: "Rice", seconds: 600 }));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing a method as an arrow function, as in `describe: () => this.label`. The arrow function has no `this` of its own, so `this` is not the object and reading `this.label` fails.",
    "Leaving out `this.` inside a method, as in `return label;`. That looks for a variable called label, not the object's property.",
    "Passing a method as a callback, as in `list.forEach(tally.add)`. Only the function is passed, it is called plainly, and `this` is `undefined`. Wrap it, `(n) => tally.add(n)`, or bind it, `tally.add.bind(tally)`.",
  ],
  lessons: ["arrays-and-objects/objects", "objects-and-classes/this"],
});
