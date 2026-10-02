import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "scope",
  title: "Scope",
  definition:
    "The part of a program where a name can be used. A variable declared at the top level of a file has [global scope](/reference/global-scope); one declared inside a function or a block exists only there.",
  example: {
    files: {
      "main.js":
        'const city = "Lima";\n\nfunction describe() {\n  const weather = "sunny";\n  console.log(`${city} is ${weather}`);\n}\n\ndescribe();\nconsole.log(city);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Using a variable outside the function or block that declared it. The program stops with a ReferenceError saying the name is not defined.",
    "Making everything global so that it is easy to reach. Local variables keep functions from getting in each other's way.",
  ],
  lessons: ["functions/scope"],
});
