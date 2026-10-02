import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "switch-statement",
  title: "switch statement",
  definition:
    "A statement that compares one value with a list of `case` values, using strict equality, and runs the lines below the first match. `break` leaves the switch; `default` runs when no case matches. It suits matching exact values; ranges need an if statement.",
  example: {
    files: {
      "main.js":
        'const planet = "Mars";\nswitch (planet) {\n  case "Mercury":\n    console.log("Closest to the Sun");\n    break;\n  case "Mars":\n    console.log("The red planet");\n    break;\n  default:\n    console.log("Not on this chart yet");\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting `break` at the end of a case, so the program falls through into the next case.",
    'Comparing text with numbers: `case 2:` never matches the string `"2"`. Use the same type on both sides.',
    "Trying to test a range, as in `case x > 10:`. A case is compared with `===`; use if and else if for ranges.",
  ],
  lessons: ["decisions-and-loops/switch-and-conditional"],
});
