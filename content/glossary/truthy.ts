import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "truthy",
  title: "Truthy",
  definition:
    'A value that counts as true when JavaScript needs a boolean, for example in a condition. Every value is truthy except the six [falsy](/reference/falsy) ones, so `"0"`, `"false"`, `" "` and `-5` are all truthy.',
  example: {
    files: {
      "main.js":
        'console.log(Boolean("0"));\nconsole.log(Boolean(" "));\nconsole.log(Boolean(-5));\nconst comment = "Great soup";\nif (comment) {\n  console.log(`Comment: ${comment}`);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    'Expecting the string `"false"` or `"0"` to count as false. Any string with a character in it is truthy.',
    "Treating text made only of spaces as empty. Call `trim()` first when spaces should not count.",
  ],
  lessons: ["decisions-and-loops/truthy-and-falsy"],
});
