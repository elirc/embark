import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "regression",
  title: "Regression (bug)",
  definition:
    "A bug in something that used to work, brought in by a later change. Tests that ran green before the change and fail after it point straight at a regression.",
  example: {
    files: {
      "main.js":
        "// Version 1 worked: 2 tickets at 5 each with 1 off = 9.\n// Version 2 added brackets while tidying up, and broke it.\nconst v1 = (count, price, discount) => count * price - discount;\nconst v2 = (count, price, discount) => count * (price - discount);\nconsole.log(v1(2, 5, 1), v2(2, 5, 1));\n",
    },
    mode: "console",
  },
  mistakes: [
    "Running only the new tests after a change. Run all of them: regressions hide in the old ones.",
  ],
  lessons: ["debugging-and-testing/first-tests", "debugging-and-testing/refactoring"],
});
