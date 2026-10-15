import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "css-specificity",
  track: "the-dom",
  title: "Which CSS rule wins?",
  difficulty: "hard",
  access: "pro",
  concepts: ["selectors", "styles", "strings", "loops"],
  statement: `When two CSS rules set the same property on an element, the browser uses the rule whose selector is more **specific**. [Specificity](/reference/specificity) is three counts, compared left to right:

1. **ids**: each \`#name\`;
2. **classes**: each \`.name\`, each attribute selector \`[...]\`, and each pseudo-class \`:name\`;
3. **types**: each tag name such as \`li\`, and each pseudo-element \`::name\`.

The universal selector \`*\` and the combinators (space, \`>\`, \`+\` and \`~\`) count for nothing.

Write \`specificity(selector)\` so it returns the three counts as \`[ids, classes, types]\`.

| Call | Returns |
| --- | --- |
| \`specificity("p")\` | \`[0, 0, 1]\` |
| \`specificity("#nav .item a")\` | \`[1, 1, 1]\` |
| \`specificity("ul > li.done:hover")\` | \`[0, 2, 2]\` |

Names are made of letters, digits, \`-\` and \`_\`. An attribute selector runs from \`[\` to the next \`]\` and may contain \`=\` and letters, which must not be counted again. There are no functions such as \`:not(...)\`.`,
  functionName: "specificity",
  starter: `function specificity(selector) {
  let ids = 0;
  let classes = 0;
  let types = 0;
  // 1. Walk through the selector one character at a time.
  // 2. Decide what starts at this character: #, ., [, :, ::, a name, or a
  //    combinator or *.
  // 3. Count it, then jump past the whole name (or the whole [...]).
  return [ids, classes, types];
}
`,
  visibleTests: [
    { args: ["p"], expected: [0, 0, 1] },
    { args: ["#nav .item a"], expected: [1, 1, 1] },
    { args: ["ul > li.done:hover"], expected: [0, 2, 2] },
  ],
  hiddenTests: [
    { args: ["*"], expected: [0, 0, 0], label: "the universal selector counts nothing" },
    { args: ["a::before"], expected: [0, 0, 2], label: "a pseudo-element counts as a type" },
    { args: ["input[type=text]"], expected: [0, 1, 1], label: "an attribute selector with a value" },
    { args: ["[data-open]"], expected: [0, 1, 0], label: "an attribute selector on its own" },
    { args: ["#a#b"], expected: [2, 0, 0], label: "two ids joined together" },
    { args: [".a.b.c"], expected: [0, 3, 0], label: "three classes joined together" },
    { args: ["div + p ~ span"], expected: [0, 0, 3], label: "sibling combinators" },
    {
      args: ["li:first-child::after"],
      expected: [0, 1, 2],
      label: "a pseudo-class and a pseudo-element",
    },
    { args: ["h2 *.note_2"], expected: [0, 1, 1], label: "* before a class, and a digit in a name" },
  ],
  solution: `function isNameChar(char) {
  return char !== undefined && !"#.[]:>+~* ".includes(char);
}

function specificity(selector) {
  let ids = 0;
  let classes = 0;
  let types = 0;
  let i = 0;
  while (i < selector.length) {
    const char = selector[i];
    if (char === "#") {
      ids++;
      i++;
    } else if (char === ".") {
      classes++;
      i++;
    } else if (char === "[") {
      classes++;
      i = selector.indexOf("]", i) + 1;
      continue;
    } else if (char === ":" && selector[i + 1] === ":") {
      types++;
      i += 2;
    } else if (char === ":") {
      classes++;
      i++;
    } else if (isNameChar(char)) {
      types++;
    } else {
      i++;
      continue;
    }
    while (isNameChar(selector[i])) {
      i++;
    }
  }
  return [ids, classes, types];
}
`,
  explanation: `This is a tiny **tokenizer**: at each position, decide what kind of piece starts there, count it, and jump past the whole piece so none of its letters is counted again.

- \`#\`, \`.\`, \`:\` and \`::\` each start a piece and say what kind it is; the name after them is skipped by the \`while\` loop at the bottom.
- A name with no symbol in front is a tag, so it counts as a type.
- \`[\` jumps straight to the matching \`]\`, which is why \`type=text\` inside it is not mistaken for a tag.
- \`::\` must be checked **before** \`:\`, or \`::before\` would count as two pseudo-classes.
- Anything else (spaces, \`>\`, \`+\`, \`~\`, \`*\`) is skipped without counting.

Compare two results from the left: \`[1, 0, 0]\` beats \`[0, 9, 9]\`, because one id outweighs any number of classes. When the counts are equal, the rule that comes later in the stylesheet wins.`,
  alternative: {
    code: `function specificity(selector) {
  const counts = [0, 0, 0];
  let kind = null;
  let inAttribute = false;
  for (let i = 0; i < selector.length; i++) {
    const char = selector[i];
    if (inAttribute) {
      inAttribute = char !== "]";
      continue;
    }
    if (char === "[") {
      counts[1]++;
      inAttribute = true;
      kind = null;
    } else if (char === "#") {
      kind = 0;
    } else if (char === ".") {
      kind = 1;
    } else if (char === ":") {
      kind = kind === 1 && selector[i - 1] === ":" ? 2 : 1;
    } else if (" >+~*".includes(char)) {
      kind = null;
    } else if (kind !== "name") {
      counts[kind === null ? 2 : kind]++;
      kind = "name";
    }
  }
  return counts;
}
`,
    note: "A different shape: one pass with a little state. kind remembers which symbol came just before a name, the first letter of a name does the counting, and kind becomes \"name\" so the rest of its letters are not counted again. A second colon upgrades the pending pseudo-class to a pseudo-element.",
  },
});
