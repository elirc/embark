import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "static-method",
  title: "Static method",
  definition:
    "A method marked `static`, which belongs to the class itself rather than to the objects made from it. You call it on the class, as in `Temperature.fromF(212)`. A static field, such as `static made = 0;`, is likewise one value stored on the class and shared by all its objects.",
  example: {
    files: {
      "main.js":
        "class Dice {\n  static rolls = 0;\n\n  static roll() {\n    Dice.rolls += 1;\n    return 4;\n  }\n}\n\nDice.roll();\nDice.roll();\nconsole.log(Dice.rolls);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Calling a static method on an object, as in `myDice.roll()`. Objects do not have the class's static members, so this throws a TypeError.",
    "Writing `this.count += 1` in a constructor to update a static count. There `this` is the new object; use the class name.",
  ],
  lessons: ["objects-and-classes/private-and-static"],
});
