import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "validation",
  title: "Validation",
  definition:
    "Checking input against your rules before you use it, and telling the person what to fix when it breaks one. A typical check tidies the value, tests each rule in turn, shows a message and returns early on the first failure, and only uses the value when every rule passes.",
  example: {
    files: {
      "main.js":
        'function checkName(raw) {\n  const name = raw.trim();\n  if (name === "") {\n    return "Type a name first.";\n  }\n  if (name.length > 12) {\n    return "Use 12 characters or fewer.";\n  }\n  return "Looks good.";\n}\nconsole.log(checkName("   "));\nconsole.log(checkName("Bartholomew the Great"));\nconsole.log(checkName(" Ada "));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Showing the message but forgetting to `return`, so the bad value is used anyway.",
    "Checking the raw value before trimming it, so a box holding only spaces counts as filled in.",
    'Writing a message that only says "Invalid" instead of what the person should do.',
  ],
  lessons: ["the-dom/forms-and-validation", "debugging-and-testing/validation-and-defensive-code"],
});
