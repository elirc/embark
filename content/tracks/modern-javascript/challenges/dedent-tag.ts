import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call letters. Leave it as it is.
function letters(name, items) {
  const list = items.join("\\n");
  return [
    dedent\`
      Dear \${name},
        Your order:
      \${list}
      Thanks!
    \`,
    dedent\`No indent, \${name}\`,
    dedent\`
        first

          second
    \`,
  ];
}
`;

export default defineChallenge({
  id: "dedent-tag",
  track: "modern-javascript",
  title: "A tag that removes indentation",
  difficulty: "medium",
  access: "pro",
  concepts: ["tagged-template", "tag-function", "template-literal", "rest-parameter", "string-split"],
  statement:
    "A long template literal inside a function picks up the function's indentation, and line breaks at its start and end. A `dedent` tag tidies that up, so you can write `` dedent`...` `` neatly indented in your code and get clean text." +
    `

Write the tag function \`dedent(strings, ...values)\`:

1. If the first line is empty or only spaces, drop it. If the last line is only spaces, drop it.
2. Find the smallest number of spaces at the start of the remaining lines, ignoring blank lines. Remove that many spaces from the start of every line. Blank lines become empty.
3. The \`\${...}\` values go in **as they are**, and they never count when working out the indentation. A value that contains line breaks does not change how much is removed, and its own lines are not changed.

The third rule is the hard one. If you join the text with the values first and then remove indentation, a value such as \`"tea\\ncake"\` brings a line (\`cake\`) with no indentation at all, and nothing gets removed. Work out the indentation from the fixed text parts only. One way: join the parts with a marker character that is not a space (such as \`"\\u0000"\`), tidy that text, then swap each marker for its value.

The starter includes \`letters(name, items)\`, which uses your tag on three templates (look at their indentation in the starter) and returns the three results. The tests call \`letters\`. Leave it as it is.

\`\`\`js
letters("Ada", ["tea", "cake"]);
// [
//   "Dear Ada,\\n  Your order:\\ntea\\ncake\\nThanks!",
//   "No indent, Ada",
//   "first\\n\\n  second",
// ]
\`\`\``,
  functionName: "letters",
  starter: `function dedent(strings, ...values) {
  // 1. Join the fixed parts with a marker, such as "\\u0000", so values cannot
  //    affect the indentation, then split into lines.
  // 2. Drop a blank first line and a blank last line.
  // 3. Find the smallest indentation of the lines that are not blank, and
  //    cut that many characters from each (blank lines become "").
  // 4. Join the lines and swap each marker for the next value.
  // This joins everything, but removes no indentation at all.
  let text = strings[0];
  for (let i = 0; i < values.length; i++) {
    text += String(values[i]) + strings[i + 1];
  }
  return text;
}

${DRIVER}`,
  visibleTests: [
    {
      args: ["Ada", ["tea", "cake"]],
      expected: ["Dear Ada,\n  Your order:\ntea\ncake\nThanks!", "No indent, Ada", "first\n\n  second"],
    },
    {
      args: ["Bo", ["soup"]],
      expected: ["Dear Bo,\n  Your order:\nsoup\nThanks!", "No indent, Bo", "first\n\n  second"],
    },
  ],
  hiddenTests: [
    {
      args: ["Cy", []],
      expected: ["Dear Cy,\n  Your order:\n\nThanks!", "No indent, Cy", "first\n\n  second"],
      label: "an empty value on its own line",
    },
    {
      args: ["Dee", ["- tea", "- cake", "- jam"]],
      expected: [
        "Dear Dee,\n  Your order:\n- tea\n- cake\n- jam\nThanks!",
        "No indent, Dee",
        "first\n\n  second",
      ],
      label: "a value with several lines does not change the indentation",
    },
    {
      args: ["Eve", ["  tea", "    cake"]],
      expected: [
        "Dear Eve,\n  Your order:\n  tea\n    cake\nThanks!",
        "No indent, Eve",
        "first\n\n  second",
      ],
      label: "spaces inside a value are kept",
    },
    {
      args: ["   Flo", ["x"]],
      expected: ["Dear    Flo,\n  Your order:\nx\nThanks!", "No indent,    Flo", "first\n\n  second"],
      label: "a value that starts with spaces",
    },
    {
      args: ["Gus\nJr", ["y"]],
      expected: [
        "Dear Gus\nJr,\n  Your order:\ny\nThanks!",
        "No indent, Gus\nJr",
        "first\n\n  second",
      ],
      label: "a line break inside a short value",
    },
  ],
  solution: `function dedent(strings, ...values) {
  const MARK = "\\u0000";
  const lines = strings.join(MARK).split("\\n");
  if (lines.length > 1 && lines[0].trim() === "") {
    lines.shift();
  }
  if (lines.length > 1 && lines[lines.length - 1].trim() === "") {
    lines.pop();
  }
  const spacesAtStart = (line) => line.length - line.replace(/^ +/, "").length;
  const indents = lines.filter((line) => line.trim() !== "").map(spacesAtStart);
  const cut = indents.length === 0 ? 0 : Math.min(...indents);
  const text = lines.map((line) => (line.trim() === "" ? "" : line.slice(cut))).join("\\n");
  let next = 0;
  return text.replace(/\\u0000/g, () => {
    const value = String(values[next]);
    next++;
    return value;
  });
}

${DRIVER}`,
  explanation: `A tag function receives the template in pieces: \`strings\` holds the fixed text around the values, and \`values\` holds what each \`\${...}\` evaluated to. That split is exactly what this problem needs, because the indentation belongs to the **code** (the fixed text) while the values are **data**.

The marker trick keeps them apart. Joining \`strings\` with \`"\\u0000"\` gives the template's shape with a one-character stand-in where each value goes. The stand-in is not a space, so a line that starts with a value still counts as indented by the spaces before it, and a value's own line breaks are not there yet to confuse the count. Only after the indentation is removed does \`replace\` swap each marker for its value, in order, using a callback and a counter.

Some details:

- \`trim() === ""\` finds blank lines. \`"\\u0000"\` is not whitespace, so a line holding only a value is not blank.
- \`Math.min(...indents)\` needs at least one number; a template with only blank lines removes nothing.
- The first and last lines are only dropped when there is more than one line, so a one-line template is never emptied by those two drops.

Libraries with the same name do this, and so do some languages' multi-line strings, such as Java's text blocks.`,
  alternative: {
    code: `function dedent(strings, ...values) {
  const parts = [...strings];
  parts[0] = parts[0].replace(/^ *\\n/, "");
  parts[parts.length - 1] = parts[parts.length - 1].replace(/\\n *$/, "");
  // Lines start at the very beginning and after every line break inside the fixed parts.
  const starts = [];
  parts.forEach((part, i) => {
    const pieces = part.split("\\n");
    pieces.forEach((piece, j) => {
      const atLineStart = i === 0 || j > 0;
      const blank = piece.trim() === "" && j < pieces.length - 1;
      const endsBlank = piece.trim() === "" && i === parts.length - 1 && j === pieces.length - 1;
      if (atLineStart && !blank && !endsBlank) {
        starts.push(piece.length - piece.trimStart().length);
      }
    });
  });
  const cut = starts.length === 0 ? 0 : Math.min(...starts);
  const strip = (piece) => (piece.trim() === "" ? "" : piece.slice(cut));
  let result = "";
  parts.forEach((part, i) => {
    const pieces = part.split("\\n").map((piece, j) => (i === 0 || j > 0 ? strip(piece) : piece));
    result += pieces.join("\\n");
    if (i < values.length) {
      result += String(values[i]);
    }
  });
  return result;
}

${DRIVER}`,
    note: "Work on the fixed parts directly: a line starts at the beginning of the first part or after a line break inside any part. Measure those line starts, then strip the same amount from each one as the parts and values are joined.",
  },
});
