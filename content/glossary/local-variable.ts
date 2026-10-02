import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "local-variable",
  title: "Local variable",
  definition:
    "A variable declared inside a function body. It exists only inside that function, and only while a call is running; every call gets a fresh one. Parameters are local variables too.",
  example: {
    files: {
      "main.js":
        'function makeLine(length) {\n  let line = "";\n  for (let i = 0; i < length; i++) {\n    line = line + "-";\n  }\n  return line;\n}\n\nconsole.log(makeLine(3));\nconsole.log(makeLine(6));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Trying to read a local variable from outside its function. Return the value instead.",
    "Declaring a counter outside the function, so each call carries on from where the last one stopped.",
  ],
  lessons: ["functions/scope"],
});
