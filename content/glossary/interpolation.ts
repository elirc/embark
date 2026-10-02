import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "interpolation",
  title: "Interpolation",
  definition:
    "Putting the value of an expression into a piece of text. In a [template literal](/reference/template-literal), JavaScript works out whatever is between `${` and `}`, turns it into text and puts it in place.",
  example: {
    files: {
      "main.js":
        "const price = 4;\nconst count = 3;\nconsole.log(`${count} tickets cost ${price * count}.`);\n",
    },
    mode: "console",
  },
  mistakes: [
    "Writing `$name` or `{name}` without the other half. You need both: `${name}`.",
    "Putting the dollar sign inside the brackets, as in `{$name}`.",
  ],
  lessons: ["first-steps/strings"],
});
