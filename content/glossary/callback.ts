import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "callback",
  title: "Callback",
  definition:
    "A function you pass to another function as an argument, so that the other function can call it later. In `repeat(3, (n) => console.log(n))`, the arrow function is the callback.",
  example: {
    files: {
      "main.js":
        "function repeat(times, action) {\n  for (let i = 1; i <= times; i++) {\n    action(i);\n  }\n}\nrepeat(3, (n) => console.log(`Step ${n}`));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Writing brackets after the callback's name, as in `repeat(3, cheer())`. That calls `cheer` at once and passes its return value, usually `undefined`, instead of the function.",
    "Forgetting to call the callback inside the higher-order function, so nothing happens.",
  ],
  lessons: ["functions/callbacks", "async/timers-and-callbacks"],
});
