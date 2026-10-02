import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "toggle-class",
  track: "the-dom",
  title: "Toggle a class by hand",
  difficulty: "medium",
  access: "pro",
  concepts: ["css-classes", "attributes", "strings", "arrays"],
  statement: `\`element.classList.toggle("open")\` adds the class \`open\` if the element does not have it, and removes it if it does. Afterwards the browser writes the \`class\` attribute back as a tidy list: one space between names, no spaces at the ends, and each name only once.

Write \`toggleClass(classText, name)\` so it does the same to a class attribute's text and returns the new text.

| Call | Returns |
| --- | --- |
| \`toggleClass("card", "open")\` | \`"card open"\` |
| \`toggleClass("card open", "open")\` | \`"card"\` |
| \`toggleClass("", "open")\` | \`"open"\` |
| \`toggleClass("card  big card", "open")\` | \`"card big open"\` |

A new name goes at the end. The other names keep their order. Match whole names only: the class \`opened\` is not the class \`open\`.`,
  functionName: "toggleClass",
  starter: `function toggleClass(classText, name) {
  if (classText.includes(name)) {
    return classText.replace(name, "").trim();
  }
  return classText + " " + name;
}
`,
  visibleTests: [
    { args: ["card", "open"], expected: "card open" },
    { args: ["card open", "open"], expected: "card" },
    { args: ["", "open"], expected: "open" },
  ],
  hiddenTests: [
    { args: ["open card open", "open"], expected: "card", label: "the name appears twice" },
    { args: ["  a   b  ", "c"], expected: "a b c", label: "extra spaces are tidied" },
    { args: ["a b a", "c"], expected: "a b c", label: "repeated names are kept once" },
    { args: ["open", "open"], expected: "", label: "removing the only class" },
    {
      args: ["opened", "open"],
      expected: "opened open",
      label: "a longer name that contains the name",
    },
    { args: ["menu open big", "open"], expected: "menu big", label: "removing from the middle" },
  ],
  solution: `function toggleClass(classText, name) {
  const names = [];
  for (const part of classText.split(" ")) {
    if (part !== "" && !names.includes(part)) {
      names.push(part);
    }
  }
  if (names.includes(name)) {
    return names.filter((n) => n !== name).join(" ");
  }
  names.push(name);
  return names.join(" ");
}
`,
  explanation: `Working on text directly goes wrong in two ways, and the starter shows both:

- \`"opened".includes("open")\` is \`true\`, because \`includes\` on a string looks for any matching run of letters, not for a whole class name.
- \`replace\` removes only the first match and leaves the spaces around it behind.

So the solution first turns the text into a list of unique names, the same way the browser builds \`classList\`. Once you have an array, "is the name there?" is \`names.includes(name)\` (whole items only), removing is \`filter\`, adding is \`push\`, and \`join(" ")\` writes the tidy text back.

This is the pattern behind most DOM work: read the page into plain data, change the data, then write it back.`,
  alternative: {
    code: `function toggleClass(classText, name) {
  const names = new Set(classText.split(" ").filter((part) => part !== ""));
  if (names.has(name)) {
    names.delete(name);
  } else {
    names.add(name);
  }
  return [...names].join(" ");
}
`,
    note: "A Set already keeps each name once and remembers the order names were added, which is exactly what classList is. has, delete and add read like the toggle rule itself.",
  },
});
