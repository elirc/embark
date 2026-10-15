import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "mutation-testing",
  title: "Mutation testing",
  definition:
    "Checking how good your tests are by running them against copies of the code that each contain one small, deliberate bug (mutants), such as `>` changed to `>=`. A mutant your tests do not catch shows a bug they would miss.",
  example: {
    files: {
      "main.js":
        "const isAdult = (age) => age >= 18;\nconst mutant = (age) => age > 18; // one small change\n\nconst tests = [[30, true], [5, false]];\nconst passes = (fn) => tests.every(([age, expected]) => fn(age) === expected);\nconsole.log(passes(isAdult), passes(mutant)); // true true: the mutant survives\n\ntests.push([18, true]); // a test on the boundary\nconsole.log(passes(isAdult), passes(mutant)); // true false: now it is caught\n",
    },
    mode: "console",
  },
  mistakes: [
    "Treating full line coverage as proof that the tests are good: a line can run in a test without any test checking its result.",
    "Chasing mutants that cannot be caught because they behave exactly like the original code (equivalent mutants).",
  ],
  lessons: [],
});
