import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "conditional-operator",
  title: "Conditional operator",
  definition:
    "An operator that picks one of two values: `condition ? valueIfTruthy : valueOtherwise`. Because it is an expression, it can go on the right of `const` or inside `${ }`. It works on three values, so it is also called the ternary operator.",
  example: {
    files: {
      "main.js":
        'const stock = 0;\nconst label = stock > 0 ? "In stock" : "Sold out";\nconsole.log(label);\nconst count = 3;\nconsole.log(`${count} ${count === 1 ? "message" : "messages"}`);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Swapping the two values. The one after `?` is used when the condition is truthy, the one after `:` otherwise.",
    "Chaining several conditional operators in one line. Past one level, an if statement or a switch is easier to read.",
  ],
  lessons: ["decisions-and-loops/switch-and-conditional"],
});
