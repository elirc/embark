import { defineChallenge } from "@/lib/content/define";

/** Every balanced pattern of n pairs, in order (the expected answers for the bigger tests). */
function patternsFor(n: number): string[] {
  const out: string[] = [];
  const build = (text: string, open: number, close: number): void => {
    if (text.length === 2 * n) {
      out.push(text);
      return;
    }
    if (open < n) build(`${text}(`, open + 1, close);
    if (close < open) build(`${text})`, open, close + 1);
  };
  build("", 0, 0);
  return out;
}

export default defineChallenge({
  id: "bracket-patterns",
  track: "algorithms",
  title: "Every balanced pattern",
  difficulty: "medium",
  access: "pro",
  concepts: ["backtracking", "recursion", "pruning", "string"],
  statement: `Write \`bracketPatterns(n)\` that returns **every** string of \`n\` pairs of round brackets that is balanced: every \`(\` is closed by a later \`)\`, and no \`)\` comes before its \`(\`.

Return them in dictionary order, where \`"("\` comes before \`")"\` (that is plain \`<\` order for these strings).

| Call | Returns |
| --- | --- |
| \`bracketPatterns(1)\` | \`["()"]\` |
| \`bracketPatterns(2)\` | \`["(())", "()()"]\` |
| \`bracketPatterns(3)\` | \`["((()))", "(()())", "(())()", "()(())", "()()()"]\` |

\`bracketPatterns(0)\` is \`[""]\`: one pattern with no brackets at all.

Constraints: \`n\` is from 0 to 10 (there are 16,796 patterns for 10).

Build the strings one bracket at a time with **backtracking**, and never build a string that cannot become balanced: you may add \`(\` while you have used fewer than \`n\`, and \`)\` only while there are more \`(\` than \`)\` so far. Trying \`(\` before \`)\` gives the order for free.`,
  functionName: "bracketPatterns",
  starter: `function bracketPatterns(n) {
  const patterns = [];
  // 1. Write a helper build(text, open, close) that has used open "(" and close ")".
  // 2. When text has 2 * n characters, it is complete: save it.
  // 3. Otherwise try "(" if open < n, then ")" if close < open.
  // 4. Start with build("", 0, 0).
  // This only ever makes one pattern.
  patterns.push("()".repeat(n));
  return patterns;
}
`,
  visibleTests: [
    { args: [1], expected: ["()"] },
    { args: [2], expected: ["(())", "()()"] },
    { args: [3], expected: ["((()))", "(()())", "(())()", "()(())", "()()()"] },
  ],
  hiddenTests: [
    { args: [0], expected: [""], label: "zero pairs" },
    {
      args: [4],
      expected: [
        "(((())))", "((()()))", "((())())", "((()))()", "(()(()))", "(()()())", "(()())()",
        "(())(())", "(())()()", "()((()))", "()(()())", "()(())()", "()()(())", "()()()()",
      ],
      label: "four pairs, all 14 in order",
    },
    { args: [5], expected: patternsFor(5), label: "five pairs: 42 patterns" },
    { args: [6], expected: patternsFor(6), label: "six pairs: 132 patterns" },
    { args: [7], expected: patternsFor(7), label: "seven pairs: 429 patterns" },
    { args: [8], expected: patternsFor(8), label: "eight pairs: 1,430 patterns" },
  ],
  solution: `function bracketPatterns(n) {
  const patterns = [];
  function build(text, open, close) {
    if (text.length === 2 * n) {
      patterns.push(text);
      return;
    }
    if (open < n) {
      build(text + "(", open + 1, close);
    }
    if (close < open) {
      build(text + ")", open, close + 1);
    }
  }
  build("", 0, 0);
  return patterns;
}
`,
  explanation: `Backtracking builds answers one choice at a time and abandons a partial answer as soon as it cannot work. Here each choice is the next bracket, and two rules decide which choices are allowed:

- \`(\` is allowed while fewer than \`n\` have been used, since every pattern has exactly \`n\`;
- \`)\` is allowed only while it has something to close: \`close < open\`.

Those rules **prune** the search: a string like \`")("\` or \`"((((\"\` for \`n = 2\` is never even started, so every string that reaches full length is balanced and needs no checking. The number of patterns grows fast (the Catalan numbers 1, 2, 5, 14, 42, ... 16,796), but the work is proportional to the answers, not to all 2²ⁿ strings of brackets.

Trying \`(\` before \`)\` at every step produces the patterns in dictionary order, because at each position the smaller character is explored first.

Each recursive call gets its own \`text\` (strings are never changed in place), so "undoing" a choice is automatic: the caller still has its shorter string. With arrays you would push, recurse, then pop.`,
  alternative: {
    code: `function bracketPatterns(n) {
  // patterns[k] lists every balanced pattern with k pairs, in order.
  const patterns = [[""]];
  for (let k = 1; k <= n; k++) {
    const list = [];
    // Every pattern is "(" + inside + ")" + after, with inside having i pairs.
    for (let i = k - 1; i >= 0; i--) {
      for (const inside of patterns[i]) {
        for (const after of patterns[k - 1 - i]) {
          list.push(\`(\${inside})\${after}\`);
        }
      }
    }
    patterns.push(list.sort());
  }
  return patterns[n];
}
`,
    note: "Build from smaller answers instead: every balanced pattern starts with a ( whose matching ) splits it into a balanced inside and a balanced rest. Combining all smaller lists gives every pattern exactly once; a final sort puts them in order.",
  },
});
