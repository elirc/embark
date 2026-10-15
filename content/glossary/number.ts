import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "number",
  title: "Number",
  commonWord: true,
  definition:
    "The type for amounts. Whole numbers, decimals and negative numbers are all the same type in JavaScript. Write them without quotes and without commas, such as `1500`, `3.75` or `-8`.",
  example: {
    files: {
      "main.js":
        "console.log(1500);\nconsole.log(3.75);\nconsole.log(-8);\nconsole.log(typeof 3.75);\n",
    },
    mode: "console",
  },
  mistakes: [
    'Wrapping a number in quotes, so `"10" + 5` gives `"105"` instead of `15`.',
    "Writing a comma inside a number, such as `1,500`. The comma separates two values instead.",
  ],
  lessons: ["first-steps/values-and-types", "first-steps/numbers"],
});
