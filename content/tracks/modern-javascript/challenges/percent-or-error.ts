import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call tryPercent. Leave it as it is.
function tryPercent(value, total) {
  try {
    return toPercent(value, total);
  } catch (error) {
    return \`\${error.name}: \${error.message}\`;
  }
}
`;

export default defineChallenge({
  id: "percent-or-error",
  track: "modern-javascript",
  title: "The right error for the job",
  difficulty: "easy",
  access: "pro",
  concepts: ["type-error", "range-error", "throw-statement", "try-catch"],
  statement: `A progress bar shows how much of a download is done. Write \`toPercent(value, total)\` that returns the share as text with a whole number, such as \`"25%"\` (use \`Math.round\`).

Bad input should throw the **kind** of error that says what went wrong, checked in this order:

| Problem | Throw |
| --- | --- |
| \`value\` or \`total\` is not a finite number (text, \`NaN\`, \`Infinity\`...) | \`TypeError\` with \`"value and total must be finite numbers"\` |
| \`total\` is \`0\` or less | \`RangeError\` with \`"total must be more than 0"\` |
| \`value\` is below \`0\` or above \`total\` | \`RangeError\` with \`"value must be between 0 and total"\` |

A **TypeError** means "this is the wrong kind of value"; a **RangeError** means "the right kind of value, but outside what is allowed". \`Number.isFinite(x)\` is \`true\` only for real numbers that are not \`NaN\` or infinite; it never converts text.

The starter includes \`tryPercent(value, total)\`, which returns your result, or \`"<name>: <message>"\` for the error you threw. The tests call \`tryPercent\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`tryPercent(1, 4)\` | \`"25%"\` |
| \`tryPercent("1", 4)\` | \`"TypeError: value and total must be finite numbers"\` |
| \`tryPercent(5, 4)\` | \`"RangeError: value must be between 0 and total"\` |`,
  functionName: "tryPercent",
  starter: `function toPercent(value, total) {
  // 1. If either is not a finite number, throw a TypeError.
  // 2. If total is 0 or less, throw a RangeError.
  // 3. If value is outside 0 to total, throw a RangeError.
  // 4. Return the rounded share followed by "%".
  if (typeof value !== "number") {
    throw new Error("bad input");
  }
  return \`\${Math.round((value / total) * 100)}%\`;
}

${DRIVER}`,
  visibleTests: [
    { args: [1, 4], expected: "25%" },
    { args: ["1", 4], expected: "TypeError: value and total must be finite numbers" },
    { args: [5, 4], expected: "RangeError: value must be between 0 and total" },
  ],
  hiddenTests: [
    { args: [0, 10], expected: "0%", label: "nothing done yet" },
    { args: [10, 10], expected: "100%", label: "all done" },
    { args: [1, 3], expected: "33%", label: "rounds to a whole number" },
    { args: [2, 3], expected: "67%", label: "66.67 rounds up to 67" },
    { args: [3, 0], expected: "RangeError: total must be more than 0", label: "a total of 0" },
    { args: [1, -4], expected: "RangeError: total must be more than 0", label: "a negative total" },
    {
      args: [Number.NaN, 4],
      expected: "TypeError: value and total must be finite numbers",
      label: "NaN is a number, but not a finite one",
    },
    { args: [-1, 4], expected: "RangeError: value must be between 0 and total", label: "a negative value" },
  ],
  solution: `function toPercent(value, total) {
  if (!Number.isFinite(value) || !Number.isFinite(total)) {
    throw new TypeError("value and total must be finite numbers");
  }
  if (total <= 0) {
    throw new RangeError("total must be more than 0");
  }
  if (value < 0 || value > total) {
    throw new RangeError("value must be between 0 and total");
  }
  return \`\${Math.round((value / total) * 100)}%\`;
}

${DRIVER}`,
  explanation: `The checks go from the most basic question to the most specific: "is this even a number?", then "is the total usable?", then "does the value fit inside it?". Each failure stops the function with \`throw\`, so later checks can rely on the earlier ones (by the time you compare \`value > total\`, both are known to be finite numbers).

\`Number.isFinite\` does the first check in one call. \`typeof value === "number"\` is the classic near miss: \`typeof NaN\` is \`"number"\`, so \`NaN\` would slip through and the bar would read \`"NaN%"\`. The global \`isFinite("1")\` is another trap: it converts text first and says \`true\`.

Picking the error type matters to the code that **catches** it. A form can check \`error instanceof RangeError\` and say "out of range" next to the field, while a \`TypeError\` points at a programming mistake. A plain \`Error\`, as in the starter, leaves the caller nothing to go on but the message text.`,
  alternative: {
    code: `function toPercent(value, total) {
  const problems = [
    [!Number.isFinite(value) || !Number.isFinite(total), TypeError, "value and total must be finite numbers"],
    [total <= 0, RangeError, "total must be more than 0"],
    [value < 0 || value > total, RangeError, "value must be between 0 and total"],
  ];
  for (const [broken, ErrorType, message] of problems) {
    if (broken) {
      throw new ErrorType(message);
    }
  }
  return \`\${Math.round((value / total) * 100)}%\`;
}

${DRIVER}`,
    note: "The rules as a table of [condition, error class, message] rows, checked in order. Error classes are ordinary values, so new ErrorType(message) builds whichever kind the row names.",
  },
});
