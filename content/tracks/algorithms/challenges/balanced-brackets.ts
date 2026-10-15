import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "balanced-brackets",
  track: "algorithms",
  title: "Balanced brackets",
  difficulty: "easy",
  access: "pro",
  concepts: ["stacks", "strings", "map-collection"],
  statement: `A code editor colours a line red when its brackets do not match. Write \`isBalanced(text)\` that returns \`true\` when the brackets in \`text\` are balanced and \`false\` otherwise.

There are three kinds of bracket: \`()\`, \`[]\` and \`{}\`. The brackets are balanced when:

- every opening bracket is closed later by a closing bracket of the **same kind**;
- brackets close in the reverse order they opened: the one opened last is closed first;
- no closing bracket appears without an open bracket waiting for it.

Every other character is ignored.

| Call | Returns |
| --- | --- |
| \`isBalanced("(a[b]{c})")\` | \`true\` |
| \`isBalanced("([)]")\` | \`false\`: the \`[\` is still open when \`)\` arrives |
| \`isBalanced("f(x) { return [x]; }")\` | \`true\` |

Constraints: \`text\` has up to 100,000 characters. Text with no brackets at all is balanced.`,
  functionName: "isBalanced",
  starter: `function isBalanced(text) {
  let round = 0;
  let square = 0;
  let curly = 0;
  for (const ch of text) {
    if (ch === "(") round += 1;
    if (ch === ")") round -= 1;
    if (ch === "[") square += 1;
    if (ch === "]") square -= 1;
    if (ch === "{") curly += 1;
    if (ch === "}") curly -= 1;
  }
  return round === 0 && square === 0 && curly === 0;
}
`,
  visibleTests: [
    { args: ["(a[b]{c})"], expected: true },
    { args: ["([)]"], expected: false },
    { args: ["f(x) { return [x]; }"], expected: true },
  ],
  hiddenTests: [
    { args: [""], expected: true, label: "no brackets at all" },
    { args: ["{{"], expected: false, label: "brackets that are never closed" },
    { args: ["())"], expected: false, label: "one closing bracket too many" },
    { args: [")("], expected: false, label: "a closing bracket before its opening one" },
    { args: ["[(]{)}"], expected: false, label: "the right counts in the wrong order" },
    { args: ["a(b)c[d{e}f]g"], expected: true, label: "text between the brackets" },
  ],
  solution: `const OPENER_FOR = new Map([
  [")", "("],
  ["]", "["],
  ["}", "{"],
]);

function isBalanced(text) {
  const open = [];
  for (const ch of text) {
    if (ch === "(" || ch === "[" || ch === "{") {
      open.push(ch);
    } else if (OPENER_FOR.has(ch)) {
      if (open.pop() !== OPENER_FOR.get(ch)) {
        return false;
      }
    }
  }
  return open.length === 0;
}
`,
  explanation: `Counting cannot see **order**. \`"([)]"\` and \`")("\` have one opening and one closing bracket of each kind, so the starter's counts all end at 0 and it wrongly says \`true\`.

What matters is which bracket is waiting to be closed **right now**, and that is always the one opened most recently. A [stack](/reference/stack) keeps exactly that: \`push\` puts an item on top, \`pop\` takes the top item off, so the last item in is the first out.

- An opening bracket is pushed: it is now the one waiting.
- A closing bracket pops the top. It must be the matching opener. If the stack was empty, \`pop()\` gives \`undefined\`, which matches nothing, so a stray closer is caught too.
- At the end the stack must be empty, or something was never closed.

The Map \`OPENER_FOR\` turns each closer into its opener, so one comparison handles all three kinds.

**Complexity:** one pass, and \`push\`/\`pop\` at the end of an array take constant time, so O(n) time. The stack holds at most n brackets: O(n) extra memory.`,
  alternative: {
    code: `function isBalanced(text) {
  let brackets = "";
  for (const ch of text) {
    if ("()[]{}".includes(ch)) {
      brackets += ch;
    }
  }
  let before = "";
  while (brackets !== before) {
    before = brackets;
    brackets = brackets.replaceAll("()", "").replaceAll("[]", "").replaceAll("{}", "");
  }
  return brackets === "";
}
`,
    note: "Keep only the brackets, then keep deleting matching neighbours like () until nothing changes. Balanced text shrinks to nothing. It is easy to believe, but each round copies the whole string and deeply nested text such as ((((...)))) needs one round per level, so it is O(n²): use the stack for long text.",
  },
});
