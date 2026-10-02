import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "welcome-default",
  track: "functions",
  title: "Welcome with a default",
  difficulty: "easy",
  access: "pro",
  concepts: ["functions", "default-parameters", "template-literals"],
  statement: `Finish the function \`welcome(name, place)\` so it returns a welcome line: \`Welcome to \`, then the place, a comma and a space, the name, and an exclamation mark.

When the caller leaves out \`place\`, use \`"the library"\` instead.

| Call | Returns |
| --- | --- |
| \`welcome("Ada")\` | \`"Welcome to the library, Ada!"\` |
| \`welcome("Bo", "the pool")\` | \`"Welcome to the pool, Bo!"\` |

A default parameter is written in the parameter list with \`=\`. It is used when the argument is missing or is \`undefined\`.`,
  functionName: "welcome",
  starter: `function welcome(name, place) {
  // Give place a default value so welcome("Ada") still works.
  return \`Welcome to \${place}, \${name}!\`;
}
`,
  visibleTests: [
    { args: ["Ada"], expected: "Welcome to the library, Ada!" },
    { args: ["Bo", "the pool"], expected: "Welcome to the pool, Bo!" },
  ],
  hiddenTests: [
    {
      args: ["Chen", "the night market"],
      expected: "Welcome to the night market, Chen!",
      label: "a place with several words",
    },
    {
      args: ["Dara", undefined],
      expected: "Welcome to the library, Dara!",
      label: "undefined counts as a missing place",
    },
    { args: ["Eli", "Hoist"], expected: "Welcome to Hoist, Eli!", label: "a one-word place" },
    {
      args: ["Fen Li"],
      expected: "Welcome to the library, Fen Li!",
      label: "a name with a space and no place",
    },
  ],
  solution: `function welcome(name, place = "the library") {
  return \`Welcome to \${place}, \${name}!\`;
}
`,
  explanation: `\`place = "the library"\` in the parameter list is a **default parameter**. When the function is called, JavaScript fills each parameter from the arguments in order. If there is no second argument, \`place\` would be \`undefined\`; the default steps in and \`place\` becomes \`"the library"\` instead.

The default is used only when the argument is missing or is \`undefined\`, which is why \`welcome("Dara", undefined)\` still gets the library. Any other value, even an empty string, is used as given.

The template literal then builds the line from both parameters.`,
  alternative: {
    code: `function welcome(name, place) {
  const where = place === undefined ? "the library" : place;
  return "Welcome to " + where + ", " + name + "!";
}
`,
    note: "Before default parameters existed, functions checked for undefined by hand with a condition like this one. It works the same way, but the default in the parameter list says it in fewer words and right where a reader looks first.",
  },
});
