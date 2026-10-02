import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "greet-name",
  track: "first-steps",
  title: "Greet by name",
  difficulty: "easy",
  access: "free",
  concepts: ["strings", "function-calls"],
  statement: `Finish the function \`greet(name)\` so it returns a greeting for the name it is given: the text \`Hello, \`, then the name, then an exclamation mark.

| Call | Returns |
| --- | --- |
| \`greet("Ada")\` | \`"Hello, Ada!"\` |
| \`greet("Grace")\` | \`"Hello, Grace!"\` |

Return the text instead of printing it. The tests call your function and look at what comes back.`,
  functionName: "greet",
  starter:
    'function greet(name) {\n  // Build the greeting from "Hello, ", the name and "!".\n  return "";\n}\n',
  visibleTests: [
    { args: ["Ada"], expected: "Hello, Ada!" },
    { args: ["Grace"], expected: "Hello, Grace!" },
  ],
  hiddenTests: [
    { args: ["Lin Wei"], expected: "Hello, Lin Wei!", label: "a name with a space" },
    { args: ["ZOE"], expected: "Hello, ZOE!", label: "capital letters stay as they are" },
    { args: [""], expected: "Hello, !", label: "an empty name" },
  ],
  solution: 'function greet(name) {\n  return "Hello, " + name + "!";\n}\n',
  explanation: `The \`+\` operator joins strings end to end. \`"Hello, " + name + "!"\` glues three pieces together: the fixed start, whatever text is in \`name\`, and the closing \`!\`. Note the space inside \`"Hello, "\`: joining never adds spaces for you.

\`return\` hands the finished text back to whoever called the function, which is how the tests can check it. Printing with \`console.log\` would only show it.`,
  alternative: {
    code: "function greet(name) {\n  return `Hello, ${name}!`;\n}\n",
    note: "A template literal, written between backticks, lets you place the name straight into the text with ${...}. It is easier to read when a string has several values in it.",
  },
});
