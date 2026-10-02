import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "private-field",
  title: "Private field",
  definition:
    "A class field whose name starts with `#`, such as `#amount`. Only code written inside the class can read or change it, so outside code has to go through the methods and getters the class offers. Methods can be private in the same way.",
  example: {
    files: {
      "main.js":
        "class Safe {\n  #code = 1234;\n\n  open(guess) {\n    return guess === this.#code;\n  }\n}\n\nconst safe = new Safe();\nconsole.log(safe.open(1111));\nconsole.log(safe.open(1234));\nconsole.log(Object.keys(safe));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Writing `obj.#name` outside the class. That is a SyntaxError, and the program does not start.",
    "Using a private field without declaring it at the top of the class body.",
    "Writing `obj.name = value` and expecting it to change `#name`. They are two different properties.",
  ],
  lessons: ["objects-and-classes/private-and-static"],
});
