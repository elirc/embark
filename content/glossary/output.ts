import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "output",
  title: "Output",
  definition:
    "Whatever a program shows you while it runs. In the console lessons, output is the lines of text written with `console.log`. Later, output can also be a drawing or a web page.",
  example: {
    files: {
      "main.js":
        '// The work on the next line happens, but nothing is shown.\n2 + 2;\n// This line is output, because it is printed.\nconsole.log("Two plus two is", 2 + 2);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting to see a result that was never printed. Code can work something out without showing it; only printed values appear in the console.",
    "Ignoring spaces and capitals when comparing output. The console shows the text exactly as the program wrote it.",
  ],
  lessons: ["first-steps/what-is-a-program"],
});
