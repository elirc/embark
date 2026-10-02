import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "string",
  title: "String",
  definition:
    'The type for text: any characters between quotes, such as `"Lantern"`, `"42"` or the empty string `""`. Strings can be joined, measured with `.length` and changed with methods such as `.toUpperCase()`.',
  example: {
    files: {
      "main.js":
        'console.log("Lantern");\nconsole.log(typeof "42");\nconsole.log("Lan" + "tern");\nconsole.log("Lantern".length);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting the closing quote, so JavaScript cannot tell where the text ends.",
    'Expecting `"2" + "3"` to be 5. With strings, `+` joins the text and gives `"23"`.',
  ],
  lessons: ["first-steps/printing", "first-steps/values-and-types", "first-steps/strings"],
});
