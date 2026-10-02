import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "comment",
  title: "Comment",
  definition:
    "A note in your code for people to read. JavaScript skips everything after `//` on a line. Comments explain why the code does something, and can switch a line off for a moment.",
  example: {
    files: {
      "main.js":
        '// This note is for people. JavaScript skips it.\nconsole.log("This line runs");\n// console.log("This line is switched off");\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing a single slash `/` instead of two. One slash is not a comment.",
    "Commenting out a line and then wondering why its output is missing.",
    "Writing comments that only repeat what the code says instead of explaining why.",
  ],
  lessons: ["first-steps/printing"],
});
