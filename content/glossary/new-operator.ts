import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "new-operator",
  title: "new operator",
  definition:
    'The keyword that makes an [instance](/reference/instance) of a [class](/reference/class): `new Plant("Fern", 3)`. It creates an empty object whose prototype is `Plant.prototype`, runs the [constructor](/reference/constructor) with `this` set to that object and the arguments you passed, and gives the object back.',
  example: {
    files: {
      "main.js":
        'class Lamp {\n  constructor(room) {\n    this.room = room;\n    this.on = false;\n  }\n}\nconst lamp = new Lamp("hall");\nconsole.log(lamp);\nconsole.log(Object.getPrototypeOf(lamp) === Lamp.prototype);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Leaving `new` out. Calling a class like a plain function stops with `TypeError: Class constructor Lamp cannot be invoked without 'new'`.",
  ],
  lessons: ["objects-and-classes/classes"],
});
