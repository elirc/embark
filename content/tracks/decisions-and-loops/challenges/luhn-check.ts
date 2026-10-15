import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "luhn-check",
  track: "decisions-and-loops",
  title: "Check a card number",
  difficulty: "hard",
  access: "pro",
  concepts: ["for-loops", "if-statements", "continue", "remainder", "counters"],
  statement: `Card numbers end with a **check digit**, chosen so that a simple sum catches most typing mistakes before anything is sent. The check works like this:

1. Start from the **rightmost** digit and move left.
2. Leave the first digit as it is, double the second, leave the third, double the fourth, and so on.
3. When a doubled digit is more than 9, subtract 9 from it.
4. Add up all the digits. The number is valid when the total is a multiple of 10.

Finish the function \`isValidCardNumber(text)\` so it returns \`true\` for a valid number and \`false\` otherwise.

| Call | Returns |
| --- | --- |
| \`isValidCardNumber("4539 3195 0343 6467")\` | \`true\` |
| \`isValidCardNumber("8273 1232 7352 0569")\` | \`false\` |
| \`isValidCardNumber("79927398713")\` | \`true\` |

- Spaces are allowed anywhere and are ignored.
- Any other character that is not a digit makes the number invalid.
- A number needs at least two digits to be valid.

\`"0123456789".includes(char)\` tells you whether a character is a digit, and \`Number(char)\` turns it into one.`,
  functionName: "isValidCardNumber",
  starter: `function isValidCardNumber(text) {
  let sum = 0;
  let digits = 0;
  // 1. Walk through text from the last character to the first.
  // 2. Skip spaces; give up on anything else that is not a digit.
  // 3. Double every second digit, counting from the right.
  // 4. Check the count of digits and the total at the end.
  return false;
}
`,
  visibleTests: [
    { args: ["4539 3195 0343 6467"], expected: true },
    { args: ["8273 1232 7352 0569"], expected: false },
    { args: ["79927398713"], expected: true },
  ],
  hiddenTests: [
    { args: ["4539 3195 0343 6468"], expected: false, label: "one digit typed wrong" },
    { args: ["79927398710"], expected: false, label: "the wrong check digit, odd length" },
    { args: ["091"], expected: true, label: "an odd number of digits with a zero in front" },
    { args: ["59"], expected: true, label: "a doubled digit over 9" },
    { args: ["0"], expected: false, label: "a single digit is too short" },
    { args: ["00"], expected: true, label: "two zeros" },
    { args: ["12a4"], expected: false, label: "a letter in the number" },
    { args: ["   "], expected: false, label: "only spaces" },
  ],
  solution: `function isValidCardNumber(text) {
  let sum = 0;
  let digits = 0;
  for (let i = text.length - 1; i >= 0; i--) {
    const char = text[i];
    if (char === " ") {
      continue;
    }
    if (!"0123456789".includes(char)) {
      return false;
    }
    let value = Number(char);
    if (digits % 2 === 1) {
      value = value * 2;
      if (value > 9) {
        value = value - 9;
      }
    }
    sum = sum + value;
    digits++;
  }
  return digits >= 2 && sum % 10 === 0;
}
`,
  explanation: `Which digits get doubled depends on their place counted **from the right**, so the loop runs backwards, from \`text.length - 1\` down to \`0\`.

The position \`i\` cannot decide the doubling, because spaces take up positions too. A separate counter, \`digits\`, goes up only for real digits: when it is odd, the digit is a second, fourth, sixth... one and gets doubled.

Doubling from the left happens to work for 16-digit numbers, which is why the tests include numbers with an odd count of digits. \`continue\` skips spaces, and an early \`return false\` stops at the first character that does not belong.`,
  alternative: {
    code: `function isValidCardNumber(text) {
  let sum = 0;
  let digits = 0;
  let doubleNext = false;
  let i = text.length - 1;
  while (i >= 0) {
    const char = text[i];
    i--;
    if (char === " ") {
      continue;
    }
    if (char < "0" || char > "9") {
      return false;
    }
    const value = Number(char);
    sum = sum + (doubleNext ? (value * 2) % 10 + Math.floor((value * 2) / 10) : value);
    doubleNext = !doubleNext;
    digits++;
  }
  return digits >= 2 && sum % 10 === 0;
}
`,
    note: "A flag that flips after every digit replaces the odd-or-even count. Adding the two digits of the doubled value (16 becomes 1 + 6) is the same as subtracting 9. Comparing one-character strings with < and > works because the digit characters are in order.",
  },
});
