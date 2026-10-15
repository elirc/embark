import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call explainChain. Leave everything below as it is.
// specs describes the chain from the outside in: { name, message } makes an
// error with that name, { value } is a cause that is not an error at all.
// loopTo, when it is a number, makes the last error's cause point back at
// the error with that index.
class AppError extends Error {
  constructor(name, message, options) {
    super(message, options);
    this.name = name;
  }
}

function explainChain(specs, loopTo) {
  let cause;
  let hasCause = false;
  const made = [];
  for (let i = specs.length - 1; i >= 0; i--) {
    const spec = specs[i];
    let current;
    if (spec.value !== undefined) {
      current = spec.value;
    } else {
      current = hasCause ? new AppError(spec.name, spec.message, { cause }) : new AppError(spec.name, spec.message);
    }
    made.unshift(current);
    cause = current;
    hasCause = true;
  }
  if (typeof loopTo === "number") {
    const errors = made.filter((m) => m instanceof Error);
    errors[errors.length - 1].cause = made[loopTo];
  }
  return explain(made[0]);
}
`;

export default defineChallenge({
  id: "cause-chain",
  track: "modern-javascript",
  title: "Follow the cause",
  difficulty: "medium",
  access: "pro",
  concepts: ["error-cause", "custom-error", "set-collection", "while-loop"],
  statement: `When code catches an error and throws a clearer one, it can keep the original as the **cause**: \`new Error("Could not save", { cause: error })\`. Each error can have its own cause, so one failure becomes a chain: "Could not save" because "Upload failed" because "Network is down".

Write \`explain(error)\` that returns one line per link of the chain, starting with \`error\` itself:

- an error gives \`"<name>: <message>"\`;
- every line after the first starts with \`"caused by "\`;
- the chain ends at an error with no \`cause\` (the property is \`undefined\`);
- a cause that is **not** an \`Error\` (text, a number, an object...) gives \`"caused by <the value as text>"\` (use \`String(value)\`) and ends the chain;
- a chain can loop back to an error already listed. Stop there, and add the line \`"caused by (an earlier error)"\`.

The starter includes \`explainChain(specs, loopTo)\`, which builds a chain from a list of specs (outermost first) and passes its first error to \`explain\`. The tests call \`explainChain\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`explainChain([{ name: "SaveError", message: "Could not save" }, { name: "TypeError", message: "Network is down" }])\` | \`["SaveError: Could not save", "caused by TypeError: Network is down"]\` |
| \`explainChain([{ name: "ConfigError", message: "Bad config" }, { value: "port 99999" }])\` | \`["ConfigError: Bad config", "caused by port 99999"]\` |`,
  functionName: "explainChain",
  starter: `function explain(error) {
  // 1. Walk from error to error.cause, one link at a time, while the cause is not undefined.
  // 2. An Error gives "name: message"; anything else gives String(value) and ends the walk.
  // 3. Keep a Set of the errors you have listed; if you meet one again, add
  //    "caused by (an earlier error)" and stop.
  // 4. Every line except the first starts with "caused by ".
  const lines = [\`\${error.name}: \${error.message}\`];
  if (error.cause !== undefined) {
    lines.push(\`caused by \${error.cause.name}: \${error.cause.message}\`);
  }
  return lines;
}

${DRIVER}`,
  visibleTests: [
    {
      args: [
        [
          { name: "SaveError", message: "Could not save" },
          { name: "TypeError", message: "Network is down" },
        ],
      ],
      expected: ["SaveError: Could not save", "caused by TypeError: Network is down"],
    },
    {
      args: [[{ name: "ConfigError", message: "Bad config" }, { value: "port 99999" }]],
      expected: ["ConfigError: Bad config", "caused by port 99999"],
    },
  ],
  hiddenTests: [
    {
      args: [[{ name: "Error", message: "Alone" }]],
      expected: ["Error: Alone"],
      label: "an error with no cause",
    },
    {
      args: [
        [
          { name: "A", message: "one" },
          { name: "B", message: "two" },
          { name: "C", message: "three" },
          { name: "D", message: "four" },
        ],
      ],
      expected: ["A: one", "caused by B: two", "caused by C: three", "caused by D: four"],
      label: "a long chain",
    },
    {
      args: [
        [
          { name: "A", message: "one" },
          { name: "B", message: "two" },
        ],
        0,
      ],
      expected: ["A: one", "caused by B: two", "caused by (an earlier error)"],
      label: "a chain that loops back to the start",
    },
    {
      args: [[{ name: "Self", message: "me" }], 0],
      expected: ["Self: me", "caused by (an earlier error)"],
      label: "an error that is its own cause",
    },
    {
      args: [[{ name: "Outer", message: "x" }, { value: 404 }]],
      expected: ["Outer: x", "caused by 404"],
      label: "a number as the cause",
    },
    {
      args: [[{ name: "Outer", message: "x" }, { value: 0 }]],
      expected: ["Outer: x", "caused by 0"],
      label: "a falsy cause is still a cause",
    },
    {
      args: [
        [
          { name: "A", message: "1" },
          { name: "B", message: "2" },
          { name: "C", message: "3" },
        ],
        1,
      ],
      expected: ["A: 1", "caused by B: 2", "caused by C: 3", "caused by (an earlier error)"],
      label: "a loop back into the middle",
    },
  ],
  solution: `function explain(error) {
  const lines = [];
  const seen = new Set();
  let current = error;
  while (current !== undefined) {
    const prefix = lines.length === 0 ? "" : "caused by ";
    if (!(current instanceof Error)) {
      lines.push(\`\${prefix}\${String(current)}\`);
      break;
    }
    if (seen.has(current)) {
      lines.push("caused by (an earlier error)");
      break;
    }
    seen.add(current);
    lines.push(\`\${prefix}\${current.name}: \${current.message}\`);
    current = current.cause;
  }
  return lines;
}

${DRIVER}`,
  explanation: `Walking a chain is a \`while\` loop over \`current = current.cause\`, much like walking a linked list. Three things can end it:

1. **No cause.** The test is \`current !== undefined\`, not truthiness: a cause of \`0\` or \`""\` is still something someone chose to attach.
2. **A cause that is not an error.** \`instanceof Error\` tells real errors (including subclasses such as \`TypeError\` and custom error classes) from plain values. A plain value has no \`cause\` to follow, so the walk stops after printing it with \`String\`.
3. **A loop.** Nothing stops code from setting \`error.cause = error\`. A \`Set\` remembers every error already printed; meeting one again means the chain has looped, so the walk stops instead of running forever.

Checking \`seen\` before printing means a repeated error is never listed twice; only the note is added.

Browsers' consoles print causes in much the same way, and logging tools often walk \`cause\` to show the root of a failure first. The \`{ cause }\` option is part of the standard \`Error\` constructor, so any error, including your own subclasses that pass \`options\` on to \`super\`, can carry one.`,
  alternative: {
    code: `function links(value, seen) {
  if (!(value instanceof Error)) {
    return [String(value)];
  }
  if (seen.has(value)) {
    return ["(an earlier error)"];
  }
  seen.add(value);
  const line = \`\${value.name}: \${value.message}\`;
  return value.cause === undefined ? [line] : [line, ...links(value.cause, seen)];
}

function explain(error) {
  return links(error, new Set()).map((text, i) => (i === 0 ? text : \`caused by \${text}\`));
}

${DRIVER}`,
    note: "A recursive version: links describes one link and asks a recursive call for the rest of the chain, and explain adds the prefix to every line but the first. The shared Set is passed down so a loop is spotted at any depth.",
  },
});
