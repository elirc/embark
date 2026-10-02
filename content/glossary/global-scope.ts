import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "global-scope",
  title: "Global scope",
  definition:
    "The outermost [scope](/reference/scope): the top level of a file, outside every function and block. A name declared there can be read by any code in the file, including code inside functions.",
  example: {
    files: {
      "main.js":
        "const rate = 0.2;\n\nfunction withRate(amount) {\n  return amount + amount * rate;\n}\n\nconsole.log(withRate(100));\nconsole.log(rate);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Keeping values that only one function needs in the global scope, where any code can change them by accident.",
    "Changing a global variable from many functions, which makes it hard to tell which call changed it.",
  ],
  lessons: ["functions/scope"],
});
