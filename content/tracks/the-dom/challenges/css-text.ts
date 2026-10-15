import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "css-text",
  track: "the-dom",
  title: "Styles object to CSS text",
  difficulty: "easy",
  access: "pro",
  concepts: ["styles", "strings", "objects", "loops"],
  statement: `In JavaScript, style names are written in **camelCase**: \`element.style.fontSize\`. In CSS they use hyphens: \`font-size\`. A small style helper keeps styles in an object and writes them into an element's \`style\` attribute as CSS text.

Write \`toCssText(styles)\` so it turns an object of camelCase style names into CSS text: each declaration is \`name: value;\`, with the name in hyphen form, and declarations are separated by one space.

| Call | Returns |
| --- | --- |
| \`toCssText({ color: "red" })\` | \`"color: red;"\` |
| \`toCssText({ fontSize: "12px", color: "blue" })\` | \`"font-size: 12px; color: blue;"\` |
| \`toCssText({})\` | \`""\` |

To change a name, put a hyphen before each capital letter and make that letter small: \`borderTopWidth\` becomes \`border-top-width\`. Keep the declarations in the order of the object's keys. Values can be text or numbers.`,
  functionName: "toCssText",
  starter: `function toCssText(styles) {
  // 1. Go through each name and value in styles.
  // 2. Turn the camelCase name into hyphen form, one character at a time.
  // 3. Build "name: value;" and join the declarations with spaces.
  return "";
}
`,
  visibleTests: [
    { args: [{ color: "red" }], expected: "color: red;" },
    { args: [{ fontSize: "12px", color: "blue" }], expected: "font-size: 12px; color: blue;" },
    { args: [{}], expected: "" },
  ],
  hiddenTests: [
    { args: [{ backgroundColor: "#fff" }], expected: "background-color: #fff;", label: "one capital" },
    {
      args: [{ borderTopLeftRadius: "4px" }],
      expected: "border-top-left-radius: 4px;",
      label: "several capitals in one name",
    },
    { args: [{ opacity: 0.5 }], expected: "opacity: 0.5;", label: "a number value" },
    { args: [{ zIndex: 0 }], expected: "z-index: 0;", label: "zero is a value" },
    {
      args: [{ width: "10px", height: "20px", margin: "0 auto" }],
      expected: "width: 10px; height: 20px; margin: 0 auto;",
      label: "three declarations, one with a space in its value",
    },
  ],
  solution: `function hyphenate(name) {
  let result = "";
  for (const char of name) {
    if (char !== char.toLowerCase()) {
      result += "-" + char.toLowerCase();
    } else {
      result += char;
    }
  }
  return result;
}

function toCssText(styles) {
  return Object.entries(styles)
    .map(([name, value]) => \`\${hyphenate(name)}: \${value};\`)
    .join(" ");
}
`,
  explanation: `Split the job in two. \`hyphenate\` changes one name: a character that is different from its lower-case form is a capital, so it becomes a hyphen plus the small letter. Every capital gets this treatment, which is why \`borderTopLeftRadius\` comes out right; replacing only the first capital is the usual slip.

\`toCssText\` then maps every \`[name, value]\` entry to one declaration and joins them with spaces. \`join\` puts the separator only **between** items, so there is no stray space at the end, and an empty object gives \`""\`.

In a page you could apply the result with \`element.style.cssText = toCssText(styles)\`, or set each property directly with \`element.style[name] = value\`, which accepts the camelCase names as they are.`,
  alternative: {
    code: `function toCssText(styles) {
  const declarations = [];
  for (const name of Object.keys(styles)) {
    const cssName = name
      .split("")
      .map((char) => (char === char.toUpperCase() && char !== char.toLowerCase() ? "-" + char.toLowerCase() : char))
      .join("");
    declarations.push(cssName + ": " + styles[name] + ";");
  }
  return declarations.join(" ");
}
`,
    note: "split(\"\") turns the name into an array of characters, so map can change each one before join puts them back together. Checking both toUpperCase and toLowerCase makes sure only real letters count as capitals.",
  },
});
