import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "constructor",
  title: "Constructor",
  definition:
    "The special method called `constructor` inside a [class](/reference/class). It runs once for every `new` call, with [`this`](/reference/this) set to the brand-new object, and its job is to give that object its starting properties from the arguments: `this.name = name;`.",
  example: {
    files: {
      "main.js":
        'class Ticket {\n  constructor(film, seat) {\n    this.film = film;\n    this.seat = seat;\n  }\n}\nconst ticket = new Ticket("Night Train", "F7");\nconsole.log(ticket);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing `name = name;` instead of `this.name = name;`. That only reassigns the parameter, and the object gets no property.",
    "Returning the object yourself. `new` gives back the new object automatically; the constructor needs no `return`.",
  ],
  lessons: ["objects-and-classes/classes"],
});
