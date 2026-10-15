import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "rubber-duck-debugging",
  title: "Rubber duck debugging",
  definition:
    "Explaining code out loud, one line at a time, to a person or even an object on your desk. Saying what each line should do often reveals the line that does something else. The name comes from programmers who explain their code to a toy duck.",
  example: {
    files: {
      "main.js":
        '// Explain each line: "count starts at 0. For each word, add 1 ... but only if it is long."\nconst words = ["map", "filter", "reduce"];\nlet count = 0;\nfor (const word of words) {\n  if (word.length > 3) {\n    count += 1;\n  }\n}\nconsole.log(count, "long words");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Skimming lines while explaining. Say what each line does, not what you hope it does.",
  ],
  lessons: ["debugging-and-testing/debugging-method"],
});
