import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "guard-clause",
  title: "Guard clause",
  definition:
    "An `if` at the top of a function that deals with a bad or special input straight away, by returning or throwing, so the rest of the body only handles the normal case and needs no extra nesting.",
  example: {
    files: {
      "main.js":
        'function initials(name) {\n  if (typeof name !== "string") {\n    throw new TypeError(`initials needs text, but got ${typeof name}`);\n  }\n  if (name.trim() === "") {\n    return "";\n  }\n  return name\n    .trim()\n    .split(" ")\n    .map((part) => part[0].toUpperCase())\n    .join("");\n}\n\nconsole.log(initials("ada lovelace"));\nconsole.log(initials("   "));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Writing the guard but forgetting `return` or `throw`, so the function carries on with the bad value.",
    "Putting guards in an order where a later one can never be reached.",
  ],
  lessons: ["debugging-and-testing/validation-and-defensive-code"],
});
