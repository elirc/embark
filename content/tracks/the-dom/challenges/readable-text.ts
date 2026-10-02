import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "readable-text",
  track: "the-dom",
  title: "Black or white text?",
  difficulty: "easy",
  access: "pro",
  concepts: ["styles", "colour", "numbers", "conditionals"],
  statement: `A colour mixer paints a box in any colour and writes the colour's name on it. The text must stay easy to read: black text on light colours, white text on dark ones.

Our eyes do not see red, green and blue as equally bright. Green looks much brighter than blue. A common way to measure how bright a colour looks is this weighted sum:

\`\`\`js
const brightness = (r * 299 + g * 587 + b * 114) / 1000;
\`\`\`

Write \`textColourFor(r, g, b)\` so it returns \`"black"\` when the brightness is 128 or more, and \`"white"\` otherwise.

| Call | Returns |
| --- | --- |
| \`textColourFor(255, 255, 255)\` | \`"black"\` |
| \`textColourFor(0, 0, 128)\` | \`"white"\` |
| \`textColourFor(0, 255, 0)\` | \`"black"\` |

The starter takes a plain average of the three numbers. Try it on pure green and see why that is not good enough.`,
  functionName: "textColourFor",
  starter: `function textColourFor(r, g, b) {
  const brightness = (r + g + b) / 3;
  if (brightness >= 128) {
    return "black";
  }
  return "white";
}
`,
  visibleTests: [
    { args: [255, 255, 255], expected: "black" },
    { args: [0, 0, 128], expected: "white" },
    { args: [0, 255, 0], expected: "black" },
  ],
  hiddenTests: [
    { args: [0, 0, 0], expected: "white", label: "black background" },
    { args: [128, 128, 128], expected: "black", label: "exactly on the line" },
    { args: [127, 127, 127], expected: "white", label: "just below the line" },
    { args: [0, 0, 255], expected: "white", label: "pure blue looks dark" },
    { args: [255, 200, 0], expected: "black", label: "a warm yellow" },
    { args: [255, 0, 0], expected: "white", label: "pure red" },
  ],
  solution: `function textColourFor(r, g, b) {
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  if (brightness >= 128) {
    return "black";
  }
  return "white";
}
`,
  explanation: `The weights 299, 587 and 114 add up to 1000, so dividing by 1000 keeps the answer between 0 and 255, like each colour on its own. Green counts about five times as much as blue because that is roughly how much brighter it looks to us.

A plain average gives pure green (\`0, 255, 0\`) a brightness of 85, which says "dark", so it would get white text. The weighted sum gives about 150, "light", and black text is far easier to read on bright green.

In a page you would use the result as a style: \`label.style.color = textColourFor(r, g, b);\`.`,
  alternative: {
    code: `const textColourFor = (r, g, b) =>
  r * 299 + g * 587 + b * 114 >= 128000 ? "black" : "white";
`,
    note: "Multiplying both sides by 1000 removes the division, and the conditional operator chooses between the two answers. Avoid writing the weights as decimals (0.299 and so on): computers store most decimals slightly off, so a grey of 128 comes out a hair under 128 and gets the wrong colour.",
  },
});
