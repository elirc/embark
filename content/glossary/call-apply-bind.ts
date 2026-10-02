import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "call-apply-bind",
  title: "call, apply and bind",
  definition:
    "Three methods every function has for choosing its [`this`](/reference/this). `fn.call(obj, a, b)` runs `fn` now with `this` set to `obj`; `fn.apply(obj, [a, b])` does the same with the arguments in an array; `fn.bind(obj)` runs nothing and gives back a new function whose `this` is always `obj`, which is handy for callbacks.",
  example: {
    files: {
      "main.js":
        'function intro(greeting) {\n  return `${greeting}, I am ${this.name}`;\n}\nconst robot = { name: "Bolt" };\n\nconsole.log(intro.call(robot, "Hello"));\nconsole.log(intro.apply(robot, ["Hi"]));\nconst boltIntro = intro.bind(robot);\nconsole.log(boltIntro("Hey"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Passing `fn.call(obj)` where a function is expected, as in `setTimeout(tick.call(clock), 1000)`. `call` runs the function at once and passes its result; use `bind` to get a function for later.",
    'Putting the arguments first, as in `fn.call("Hello", obj)`. The object for `this` always comes first.',
    "Expecting `bind`, `call` or `apply` to change `this` inside an arrow function. Arrows always use the `this` of the code around them.",
  ],
  lessons: ["objects-and-classes/this"],
});
