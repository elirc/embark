import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "rgb-to-hex",
  track: "the-dom",
  title: "Colour to hex code",
  difficulty: "easy",
  access: "pro",
  concepts: ["styles", "colour", "numbers", "string-methods"],
  statement: `A colour picker gives you three numbers from 0 to 255: how much red, green and blue to mix. CSS also accepts a **hex code**: a \`#\` followed by each number written in base 16, two digits each. For example, red 255, green 128, blue 0 is \`#ff8000\`.

Write \`rgbToHex(r, g, b)\` so it returns the hex code in small letters.

| Call | Returns |
| --- | --- |
| \`rgbToHex(255, 128, 0)\` | \`"#ff8000"\` |
| \`rgbToHex(0, 0, 0)\` | \`"#000000"\` |

Two tools help:

- \`n.toString(16)\` writes a number in base 16: \`(255).toString(16)\` is \`"ff"\` and \`(9).toString(16)\` is \`"9"\`.
- \`text.padStart(2, "0")\` adds zeros to the front until the text is two characters long.

\`r\`, \`g\` and \`b\` are always whole numbers from 0 to 255.`,
  functionName: "rgbToHex",
  starter: `function rgbToHex(r, g, b) {
  // Each colour needs exactly two hex digits.
  return "#" + r.toString(16) + g.toString(16) + b.toString(16);
}
`,
  visibleTests: [
    { args: [255, 128, 0], expected: "#ff8000" },
    { args: [0, 0, 0], expected: "#000000" },
  ],
  hiddenTests: [
    { args: [255, 255, 255], expected: "#ffffff", label: "white" },
    { args: [1, 2, 3], expected: "#010203", label: "single-digit values need a leading zero" },
    { args: [16, 32, 48], expected: "#102030", label: "16 is the first two-digit value" },
    { args: [15, 16, 17], expected: "#0f1011", label: "15 is the last one-digit value" },
    { args: [171, 205, 239], expected: "#abcdef", label: "letters only" },
  ],
  solution: `function rgbToHex(r, g, b) {
  const red = r.toString(16).padStart(2, "0");
  const green = g.toString(16).padStart(2, "0");
  const blue = b.toString(16).padStart(2, "0");
  return "#" + red + green + blue;
}
`,
  explanation: `Base 16 uses sixteen digits: \`0\` to \`9\`, then \`a\` to \`f\` for ten to fifteen. One digit covers 0 to 15, and two digits cover 0 to 255, which is why each colour gets exactly two.

\`toString(16)\` gives as few digits as it needs, so 0 to 15 come back as one character. Without padding, \`rgbToHex(1, 2, 3)\` would give \`"#123"\`, which CSS reads as a short code for a completely different colour (\`#112233\`). \`padStart(2, "0")\` puts the missing zero back.

You can use the result straight away in the DOM: \`box.style.backgroundColor = rgbToHex(255, 128, 0);\`.`,
  alternative: {
    code: `const toHexPart = (n) => n.toString(16).padStart(2, "0");

function rgbToHex(r, g, b) {
  return "#" + [r, g, b].map(toHexPart).join("");
}
`,
    note: "The same three steps written once: map turns each number into its two-digit part, and join glues the parts together with nothing in between. A named helper also makes the rule easy to test on its own.",
  },
});
