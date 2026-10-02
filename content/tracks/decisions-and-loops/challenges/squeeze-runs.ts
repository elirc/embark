import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "squeeze-runs",
  track: "decisions-and-loops",
  title: "Squeeze the repeats",
  difficulty: "hard",
  access: "pro",
  concepts: ["while-loops", "nested-loops", "strings", "indexes", "conditional-operator"],
  statement: `A **run** is the same character repeated next to itself, such as the \`ooo\` in \`hoooray\`. Finish the function \`squeezeRuns(text)\` so it writes every run of two or more characters as the character followed by how many times it repeats. A character that appears on its own stays as it is.

| Call | Returns |
| --- | --- |
| \`squeezeRuns("hoooray")\` | \`"ho3ray"\` |
| \`squeezeRuns("aabbbc")\` | \`"a2b3c"\` |
| \`squeezeRuns("plan")\` | \`"plan"\` |

Capital and small letters are different characters, so \`"aA"\` has no run. Any character can form a run, including spaces and punctuation. A run can be longer than nine: twelve \`w\`s become \`"w12"\`.`,
  functionName: "squeezeRuns",
  starter: `function squeezeRuns(text) {
  // Walk through the text, measuring each run of the same character.
  return text;
}
`,
  visibleTests: [
    { args: ["hoooray"], expected: "ho3ray" },
    { args: ["aabbbc"], expected: "a2b3c" },
    { args: ["plan"], expected: "plan" },
  ],
  hiddenTests: [
    { args: [""], expected: "", label: "an empty string" },
    { args: ["zzzz"], expected: "z4", label: "one run and nothing else" },
    { args: ["bookkeeper"], expected: "bo2k2e2per", label: "several runs in a row" },
    { args: ["aAaa"], expected: "aAa2", label: "capitals are different characters" },
    { args: ["!!!??"], expected: "!3?2", label: "runs of punctuation" },
    { args: ["wwwwwwwwwwww"], expected: "w12", label: "a run longer than nine" },
  ],
  solution: `function squeezeRuns(text) {
  let result = "";
  let i = 0;
  while (i < text.length) {
    const char = text[i];
    let run = 1;
    while (i + run < text.length && text[i + run] === char) {
      run = run + 1;
    }
    result = result + (run > 1 ? char + run : char);
    i = i + run;
  }
  return result;
}
`,
  explanation: `The outer loop stands at the start of a run. The inner loop measures the run: it looks further ahead while the next character is the same one.

The inner condition has two parts joined with \`&&\`. \`i + run < text.length\` stops it at the end of the text, and \`&&\` short-circuits, so \`text[i + run]\` is only compared while that position exists.

After measuring, the conditional operator chooses what to add: the character and its count (\`"o" + 3\` gives \`"o3"\`), or the character alone. Then \`i\` jumps forward by the whole run, so the outer loop lands on the first character of the next run. Because \`run\` is always at least 1, \`i\` always moves forward and the outer loop always ends.

For \`"aabbbc"\`, the outer loop stops at positions 0, 2 and 5, and measures runs of 2, 3 and 1.`,
  alternative: {
    code: `function squeezeRuns(text) {
  let result = "";
  let run = 0;
  for (let i = 0; i < text.length; i++) {
    run = run + 1;
    if (text[i] !== text[i + 1]) {
      result = result + (run > 1 ? text[i] + run : text[i]);
      run = 0;
    }
  }
  return result;
}
`,
    note: "One loop instead of two. Count every character, and when the next character is different the run has ended, so write it out and reset the count. At the last character, text[i + 1] is undefined, which never equals a character, so the final run is always written out.",
  },
});
