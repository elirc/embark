import { defineChallenge } from "@/lib/content/define";

const REQUIRED = { ok: false, error: "Age is required" };
const WHOLE = { ok: false, error: "Age must be a whole number" };
const RANGE = { ok: false, error: "Age must be between 0 and 130" };

export default defineChallenge({
  id: "parse-age-strictly",
  track: "debugging-and-testing",
  title: "An age field that accepts anything",
  difficulty: "medium",
  access: "pro",
  concepts: ["validation", "defensive-code", "trust-boundary", "regular-expression", "guard-clause"],
  statement: `A sign-up form has an age box. Whatever the user types arrives as text, and \`parseAge(input)\` turns it into \`{ ok: true, age }\` or \`{ ok: false, error }\`. The rules, checked in this order:

1. If \`input\` is not a string, or is empty or only spaces: \`"Age is required"\`.
2. After removing spaces at both ends, it must be only the digits 0 to 9: no sign, no decimal point, no letters, no \`e\` or \`x\`. Otherwise: \`"Age must be a whole number"\`.
3. The number must be from 0 to 130: otherwise \`"Age must be between 0 and 130"\`.

The support team has found ages such as \`12\` for someone who typed \`"12 years"\`, a baby whose age \`"0"\` was refused, and an age of \`100\` from \`"1e2"\`. Find out why the starter accepts and refuses the wrong things, and fix it.

| Call | Returns |
| --- | --- |
| \`parseAge("42")\` | \`{ ok: true, age: 42 }\` |
| \`parseAge(" 0 ")\` | \`{ ok: true, age: 0 }\` |
| \`parseAge("12 years")\` | \`{ ok: false, error: "Age must be a whole number" }\` |`,
  functionName: "parseAge",
  starter: `function parseAge(input) {
  // 1. Guard first: a missing, non-text or blank input is "required".
  // 2. Check the trimmed text against /^\\d+$/ before converting it. parseInt
  //    stops at the first bad character, and Number accepts "1e2" and "0x1A".
  // 3. Only then convert and check the range. Watch out: 0 is falsy.
  const age = parseInt(input);
  if (!age) {
    return { ok: false, error: "Age is required" };
  }
  if (age > 130) {
    return { ok: false, error: "Age must be between 0 and 130" };
  }
  return { ok: true, age };
}
`,
  visibleTests: [
    { args: ["42"], expected: { ok: true, age: 42 } },
    { args: [" 0 "], expected: { ok: true, age: 0 } },
    { args: ["12 years"], expected: WHOLE },
  ],
  hiddenTests: [
    { args: [""], expected: REQUIRED, label: "an empty box" },
    { args: ["   "], expected: REQUIRED, label: "only spaces" },
    { args: [null], expected: REQUIRED, label: "not text at all" },
    { args: ["1e2"], expected: WHOLE, label: "an exponent is not a whole number here" },
    { args: ["0x1A"], expected: WHOLE, label: "hexadecimal is not allowed" },
    { args: ["-1"], expected: WHOLE, label: "a minus sign is not allowed" },
    { args: ["4.5"], expected: WHOLE, label: "decimals are not allowed" },
    { args: ["131"], expected: RANGE, label: "one too old" },
    { args: ["130"], expected: { ok: true, age: 130 }, label: "exactly the top of the range" },
    { args: ["007"], expected: { ok: true, age: 7 }, label: "leading zeros are fine" },
  ],
  solution: `function parseAge(input) {
  if (typeof input !== "string" || input.trim() === "") {
    return { ok: false, error: "Age is required" };
  }
  const text = input.trim();
  if (!/^\\d+$/.test(text)) {
    return { ok: false, error: "Age must be a whole number" };
  }
  const age = Number(text);
  if (age > 130) {
    return { ok: false, error: "Age must be between 0 and 130" };
  }
  return { ok: true, age };
}
`,
  explanation: `Input from a form crosses a **trust boundary**: it can be anything, so the code must decide what it accepts instead of hoping. The starter has three separate bugs, each a classic:

1. **\`parseInt\` is lenient.** It reads digits until the first character it does not like and ignores the rest, so \`"12 years"\` becomes \`12\` and \`"4.5"\` becomes \`4\`.
2. **\`Number\` is lenient in other ways.** It understands \`"1e2"\` (100), \`"0x1A"\` (26) and \`" "\` (0). Converting first and checking afterwards lets all of these through.
3. **Truthiness hides zero.** \`if (!age)\` was meant to catch "nothing typed", but \`0\` is falsy too, so a baby's age is refused.

The fix reverses the order: **check the text first, convert second**. \`/^\\d+$/\` accepts only digits from the start (\`^\`) to the end (\`$\`), which rules out signs, points, letters and spaces in the middle in one step. Once the text is known to be digits, \`Number(text)\` is safe, and the only check left is the range. A negative age needs no range check: the minus sign never gets past the pattern.

The guard clause at the top handles missing and blank input before anything else, and \`typeof input !== "string"\` means the function never throws, even when called with \`null\`.`,
  alternative: {
    code: `function parseAge(input) {
  const text = typeof input === "string" ? input.trim() : "";
  if (text === "") {
    return { ok: false, error: "Age is required" };
  }
  for (const ch of text) {
    if (ch < "0" || ch > "9") {
      return { ok: false, error: "Age must be a whole number" };
    }
  }
  const age = Number(text);
  return age <= 130 ? { ok: true, age } : { ok: false, error: "Age must be between 0 and 130" };
}
`,
    note: "Without a regular expression: check every character is a digit by comparing it with \"0\" and \"9\" (text compares by character code). Treating anything that is not a string as empty text folds the first rule into one check.",
  },
});
