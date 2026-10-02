import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "custom-error",
  title: "Custom error",
  definition:
    "Your own error class, declared with `class ... extends Error`. Its constructor calls `super(message)`, sets `this.name` to the class name, and can store extra details such as the form field that failed. Catchers recognise it with [instanceof](/reference/instanceof).",
  example: {
    files: {
      "main.js":
        'class ValidationError extends Error {\n  constructor(field, message) {\n    super(message);\n    this.name = "ValidationError";\n    this.field = field;\n  }\n}\n\ntry {\n  throw new ValidationError("email", "An email address needs an @");\n} catch (error) {\n  console.log(error instanceof ValidationError, error.name, error.field);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting `this.name = ...`, so the error still reports itself as `Error`.",
    "Using `this` before calling `super(message)` in the constructor, which throws a ReferenceError.",
    "Catching every error as if it were yours. Check with `instanceof` and rethrow the rest.",
  ],
  lessons: ["modern-javascript/error-types"],
});
