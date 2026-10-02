import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "getter",
  title: "Getter",
  definition:
    "A method written with `get` in front, such as `get area() { ... }`, that you read like a property: `room.area`, with no brackets. It runs every time it is read, so a value worked out from other properties is never out of date. Getters in a [class](/reference/class) live on the prototype, so `console.log` and cards do not show them.",
  example: {
    files: {
      "main.js":
        "class Room {\n  constructor(width, length) {\n    this.width = width;\n    this.length = length;\n  }\n  get area() {\n    return this.width * this.length;\n  }\n}\nconst den = new Room(3, 4);\nconsole.log(den.area);\nden.width = 5;\nconsole.log(den.area);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Reading a getter with brackets, as in `room.area()`. The getter's value is a number, not a function, so the program stops with a TypeError.",
    "Assigning to a getter that has no matching [setter](/reference/setter). In strict mode that throws a TypeError.",
  ],
  lessons: ["objects-and-classes/methods-getters-setters"],
});
