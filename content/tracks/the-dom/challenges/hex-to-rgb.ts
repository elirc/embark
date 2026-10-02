import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "hex-to-rgb",
  track: "the-dom",
  title: "Hex code to colour",
  difficulty: "medium",
  access: "pro",
  concepts: ["styles", "colour", "forms", "validation", "string-methods", "objects"],
  statement: `A colour input in a form gives you a hex code as text, and a user can also type one by hand. Write \`hexToRgb(hex)\` so it turns the code into an object \`{ r, g, b }\` with three numbers from 0 to 255, or returns \`null\` if the text is not a hex code.

Accept these forms, in capital or small letters:

- six digits, such as \`"#ff8000"\`: two digits each for red, green and blue;
- three digits, such as \`"#f80"\`: a short form where each digit is doubled, so \`#f80\` means \`#ff8800\`;
- either form without the \`#\`.

Hex digits are \`0\` to \`9\` and \`a\` to \`f\`. Anything else, or any other number of digits, gives \`null\`.

| Call | Returns |
| --- | --- |
| \`hexToRgb("#ff8000")\` | \`{ r: 255, g: 128, b: 0 }\` |
| \`hexToRgb("#f80")\` | \`{ r: 255, g: 136, b: 0 }\` |
| \`hexToRgb("blue")\` | \`null\` |

\`parseInt(text, 16)\` reads \`text\` as a base 16 number: \`parseInt("ff", 16)\` is \`255\`.`,
  functionName: "hexToRgb",
  starter: `function hexToRgb(hex) {
  const digits = hex.slice(1);
  return {
    r: parseInt(digits.slice(0, 2), 16),
    g: parseInt(digits.slice(2, 4), 16),
    b: parseInt(digits.slice(4, 6), 16),
  };
}
`,
  visibleTests: [
    { args: ["#ff8000"], expected: { r: 255, g: 128, b: 0 } },
    { args: ["#f80"], expected: { r: 255, g: 136, b: 0 } },
    { args: ["blue"], expected: null },
  ],
  hiddenTests: [
    {
      args: ["00FF7f"],
      expected: { r: 0, g: 255, b: 127 },
      label: "no # and mixed capitals",
    },
    { args: ["#ABC"], expected: { r: 170, g: 187, b: 204 }, label: "a short code in capitals" },
    { args: ["#12345"], expected: null, label: "five digits" },
    { args: ["#1g0000"], expected: null, label: "a letter that is not a hex digit" },
    { args: ["#"], expected: null, label: "only the #" },
    { args: ["#-10000"], expected: null, label: "a minus sign is not a hex digit" },
  ],
  solution: `const HEX_DIGITS = "0123456789abcdef";

function hexToRgb(hex) {
  let digits = hex.toLowerCase();
  if (digits.startsWith("#")) {
    digits = digits.slice(1);
  }
  for (const char of digits) {
    if (!HEX_DIGITS.includes(char)) {
      return null;
    }
  }
  if (digits.length === 3) {
    digits = digits[0] + digits[0] + digits[1] + digits[1] + digits[2] + digits[2];
  }
  if (digits.length !== 6) {
    return null;
  }
  return {
    r: parseInt(digits.slice(0, 2), 16),
    g: parseInt(digits.slice(2, 4), 16),
    b: parseInt(digits.slice(4, 6), 16),
  };
}
`,
  explanation: `The function checks first and converts last. That order is the heart of reading anything a user types:

1. **Tidy the text.** \`toLowerCase\` means you only have to compare against small letters, and the \`#\` is removed only if it is there.
2. **Check every character.** \`parseInt\` is too forgiving to do this for you: \`parseInt("1g", 16)\` gives \`1\`, because it stops quietly at the first character it cannot read. Without the check, \`"#1g0000"\` would become a real colour.
3. **Expand the short form.** Doubling each of the three digits turns \`f80\` into \`ff8800\`, so only one conversion is needed.
4. **Check the length** after expanding: anything other than six digits is not a colour.

Returning \`null\` gives the caller one clear thing to test, for example to show an error message next to the input.`,
  alternative: {
    code: `const HEX = "0123456789abcdef";

function hexToRgb(hex) {
  const text = (hex.startsWith("#") ? hex.slice(1) : hex).toLowerCase();
  const long =
    text.length === 3 ? text[0] + text[0] + text[1] + text[1] + text[2] + text[2] : text;
  if (long.length !== 6) {
    return null;
  }
  const values = [];
  for (let i = 0; i < 6; i += 2) {
    const high = HEX.indexOf(long[i]);
    const low = HEX.indexOf(long[i + 1]);
    if (high === -1 || low === -1) {
      return null;
    }
    values.push(high * 16 + low);
  }
  return { r: values[0], g: values[1], b: values[2] };
}
`,
    note: "No parseInt at all: a digit's position in the string of hex digits is its value, and indexOf gives -1 for anything that is not a hex digit. The first digit of each pair counts sixteens and the second counts ones, which is what base 16 means.",
  },
});
