import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "type-error",
  title: "TypeError",
  definition:
    "An error that means a value was used in a way its type does not allow, such as calling something that is not a function (`city.toUppercase is not a function`) or reassigning a const (`Assignment to constant variable.`).",
  example: {
    files: {
      "main.js":
        '// Correct: the method name has the right capitals.\nconst city = "Quito";\nconsole.log(city.toUpperCase());\n',
    },
    mode: "console",
  },
  mistakes: [
    "Misspelling a method name, such as `toUppercase` or `tolowercase`.",
    "Reassigning a variable declared with `const` instead of `let`.",
    'Passing a value of the wrong type to a helper, such as `move("80")` instead of `move(80)`.',
  ],
  lessons: ["first-steps/reading-errors", "modern-javascript/error-types"],
});
