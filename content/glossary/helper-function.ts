import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "helper-function",
  title: "Helper function",
  definition:
    "A small function that does one step of a bigger job and has a name that says what that step is. Bigger functions call their helpers, so they read like a list of steps instead of a wall of details.",
  example: {
    files: {
      "main.js":
        'function formatPrice(amount) {\n  return amount.toFixed(2);\n}\n\nfunction receiptLine(item, price) {\n  return `${item}: ${formatPrice(price)}`;\n}\n\nconsole.log(receiptLine("Tea", 2.5));\nconsole.log(receiptLine("Scone", 3));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing the helper but leaving the old copy of the code in place, so there are still two versions.",
    "Giving the helper a vague name such as `doStuff` or `process`, which hides the step it does.",
  ],
  lessons: ["debugging-and-testing/naming-and-readability"],
});
