import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "fall-through",
  title: "Fall-through",
  definition:
    "What happens in a switch statement when a case has no `break`: after a match, the program runs on through the lines of the cases below, without testing them, until it reaches a `break` or the end of the switch. Stacking cases with nothing between them uses it on purpose to share one block.",
  example: {
    files: {
      "main.js":
        'const day = "Sunday";\nswitch (day) {\n  case "Saturday":\n  case "Sunday":\n    console.log("Weekend timetable");\n    break;\n  default:\n    console.log("Weekday timetable");\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Leaving out a `break` by accident, so one match also runs the code of the next case.",
    "Falling through on purpose without a comment. Add `// falls through` so readers know it is meant.",
  ],
  lessons: ["decisions-and-loops/switch-and-conditional"],
});
