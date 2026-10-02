import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "off-by-one-error",
  title: "Off-by-one error",
  definition:
    "A loop that runs one time too many or one time too few. The usual causes are `<` where `<=` was meant (or the other way round) and starting the counter at 0 instead of 1.",
  example: {
    files: {
      "main.js":
        'let a = 0;\nfor (let i = 1; i < 5; i++) {\n  a++;\n}\nlet b = 0;\nfor (let i = 1; i <= 5; i++) {\n  b++;\n}\nconsole.log("with <", a, "with <=", b);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Checking only the middle of the loop. Check the first and the last iteration: that is where off-by-one errors hide.",
  ],
  lessons: ["decisions-and-loops/for-loops"],
});
