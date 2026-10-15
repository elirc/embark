import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "join-parts",
  track: "functions",
  title: "Join the parts that are there",
  difficulty: "easy",
  access: "pro",
  concepts: ["functions", "rest-parameters", "loops", "conditionals"],
  statement: `An address form has several optional boxes. To show the address on one line, the filled-in parts are joined with a separator and the empty ones are left out.

Finish the function \`joinParts(separator, ...parts)\` so it returns every part that is not an empty string, in order, with \`separator\` between them.

| Call | Returns |
| --- | --- |
| \`joinParts(", ", "12 Hill Road", "", "Leeds")\` | \`"12 Hill Road, Leeds"\` |
| \`joinParts(" / ", "a", "b", "c")\` | \`"a / b / c"\` |
| \`joinParts("-")\` | \`""\` |

The **rest parameter** \`...parts\` collects every argument after the separator into one array, however many there are. \`parts.length\` says how many arrived, and \`parts[0]\` is the first.`,
  functionName: "joinParts",
  starter: `function joinParts(separator, ...parts) {
  let result = "";
  // 1. Loop over parts.
  // 2. Skip the empty ones.
  // 3. Put the separator between parts that are kept.
  return result;
}
`,
  visibleTests: [
    { args: [", ", "12 Hill Road", "", "Leeds"], expected: "12 Hill Road, Leeds" },
    { args: [" / ", "a", "b", "c"], expected: "a / b / c" },
    { args: ["-"], expected: "" },
  ],
  hiddenTests: [
    { args: [", ", "only"], expected: "only", label: "a single part" },
    { args: [", ", "", "", ""], expected: "", label: "every part is empty" },
    { args: [", ", "", "Flat 2", "Main St"], expected: "Flat 2, Main St", label: "the first part is empty" },
    { args: [", ", "Oslo", ""], expected: "Oslo", label: "the last part is empty" },
    { args: ["", "a", "", "b"], expected: "ab", label: "an empty separator" },
    { args: [" ", "a", "b", "c", "d", "e"], expected: "a b c d e", label: "many parts" },
  ],
  solution: `function joinParts(separator, ...parts) {
  let result = "";
  for (let i = 0; i < parts.length; i++) {
    if (parts[i] === "") {
      continue;
    }
    if (result !== "") {
      result += separator;
    }
    result += parts[i];
  }
  return result;
}
`,
  explanation: `The rest parameter must come **last** in the list, which is why the separator is the first argument: everything after it lands in \`parts\`.

Inside the loop, \`continue\` skips empty parts before anything is added. The separator is added before a part only when something is already in \`result\`. Deciding from the position \`i > 0\` instead goes wrong when the first part is empty: the result would start with a separator.`,
  alternative: {
    code: `function joinParts(separator, ...parts) {
  let result = "";
  let first = true;
  for (let i = 0; i < parts.length; i++) {
    if (parts[i] !== "") {
      result = first ? parts[i] : result + separator + parts[i];
      first = false;
    }
  }
  return result;
}
`,
    note: "A flag remembers whether any part has been kept yet, instead of asking whether result is still empty. The conditional operator then chooses between starting the result and extending it.",
  },
});
