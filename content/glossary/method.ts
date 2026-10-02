import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "method",
  title: "Method",
  definition:
    'A function that belongs to a value, called with a dot, its name and round brackets: `"hi".toUpperCase()`, `console.log("hi")`. String methods give back a new string and never change the original. You can give your own [objects](/reference/object) methods too: `{ describe() { ... } }`.',
  example: {
    files: {
      "main.js":
        'const city = "  oslo ";\nconsole.log(city.trim().toUpperCase());\nconsole.log(city.includes("os"));\nconsole.log(`[${city}]`);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Leaving out the brackets, as in `name.toUpperCase`. Without brackets the method is not called.",
    "Expecting a string method to change the variable. Store or print the result instead.",
    "Getting the capitals wrong, such as `toUppercase`. The program stops with a TypeError saying it is not a function.",
  ],
  lessons: ["first-steps/strings", "arrays-and-objects/objects"],
});
