import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "settings-from-json",
  track: "arrays-and-objects",
  title: "Settings from JSON",
  difficulty: "hard",
  access: "pro",
  concepts: ["json", "objects", "spread", "object-keys", "typeof", "try-catch"],
  statement: `An app saves its settings as JSON text. When it starts, it reads that text back, but the text may be broken, empty or out of date. Write \`loadSettings(json, defaults)\` so it always returns a complete, safe settings object.

1. Parse \`json\` with \`JSON.parse\`. If the text is not valid JSON, or what it holds is not a plain object (it is \`null\`, an array, a number, text or a boolean), return a **copy** of \`defaults\`.
2. Otherwise start from a copy of \`defaults\`. For each key of \`defaults\`, use the saved value instead **only** if it has the same \`typeof\` as the default.
3. Saved keys that are not in \`defaults\` are left out.

\`\`\`js
const defaults = { theme: "light", volume: 5, captions: false };

loadSettings('{"theme":"dark","volume":3}', defaults);
// { theme: "dark", volume: 3, captions: false }

loadSettings("not json", defaults);
// { theme: "light", volume: 5, captions: false }

loadSettings('{"volume":"loud","extra":1}', defaults);
// { theme: "light", volume: 5, captions: false }
\`\`\`

\`JSON.parse\` **throws** a SyntaxError on text that is not valid JSON. To carry on instead of crashing, wrap it in \`try\` and \`catch\`:

\`\`\`js
try {
  const value = JSON.parse(text); // if this throws...
} catch (error) {
  // ...the program jumps here instead of stopping
}
\`\`\`

\`Array.isArray(value)\` tells an array apart from other objects, since \`typeof []\` is \`"object"\`.`,
  functionName: "loadSettings",
  starter: `function loadSettings(json, defaults) {
  const saved = JSON.parse(json);
  return { ...defaults, ...saved };
}
`,
  visibleTests: [
    {
      args: ['{"theme":"dark","volume":3}', { theme: "light", volume: 5, captions: false }],
      expected: { theme: "dark", volume: 3, captions: false },
    },
    {
      args: ["not json", { theme: "light", volume: 5, captions: false }],
      expected: { theme: "light", volume: 5, captions: false },
    },
    {
      args: ['{"volume":"loud","extra":1}', { theme: "light", volume: 5, captions: false }],
      expected: { theme: "light", volume: 5, captions: false },
    },
  ],
  hiddenTests: [
    { args: ["null", { a: 1 }], expected: { a: 1 }, label: "the saved text is null" },
    { args: ["[1, 2]", { a: 1 }], expected: { a: 1 }, label: "an array is not a settings object" },
    { args: ["", { a: 1 }], expected: { a: 1 }, label: "empty text" },
    {
      args: ['"dark"', { theme: "light" }],
      expected: { theme: "light" },
      label: "JSON text, not an object",
    },
    {
      args: ['{"captions":true}', { captions: false, volume: 5 }],
      expected: { captions: true, volume: 5 },
      label: "a saved true replaces a false default",
    },
    {
      args: ['{"volume":0,"theme":null}', { volume: 5, theme: "light" }],
      expected: { volume: 0, theme: "light" },
      label: "a saved 0 is kept, a saved null is not text",
    },
  ],
  solution: `function loadSettings(json, defaults) {
  let saved;
  try {
    saved = JSON.parse(json);
  } catch (error) {
    return { ...defaults };
  }
  if (typeof saved !== "object" || saved === null || Array.isArray(saved)) {
    return { ...defaults };
  }
  const settings = { ...defaults };
  for (const key of Object.keys(defaults)) {
    if (typeof saved[key] === typeof defaults[key]) {
      settings[key] = saved[key];
    }
  }
  return settings;
}
`,
  explanation: `The work splits into three guards and one loop.

- \`try\`/\`catch\` turns a crash into a decision: when \`JSON.parse\` throws, the \`catch\` block returns the defaults. \`saved\` is declared with \`let\` **before** the \`try\`, because a \`const\` inside the \`try\` block would not be visible after it.
- Valid JSON is not always an object. \`"null"\`, \`"[1, 2]"\` and \`'"dark"'\` all parse fine, so the second guard rejects anything that is not a plain object. \`typeof\` alone is not enough, since both \`null\` and arrays report \`"object"\`.
- The loop walks the keys of \`defaults\`, not of \`saved\`. That one choice drops unknown keys like \`extra\` and keeps every default that the save does not mention.

The \`typeof\` comparison rejects \`"loud"\` for a number and \`null\` for text, but keeps \`0\` and \`false\`, which are real values. Every return is a **new** object made with spread, so the caller can change the result without changing \`defaults\`.

The starter's \`{ ...defaults, ...saved }\` is a good first idea, but it crashes on bad text and lets any saved key or type through.`,
  alternative: {
    code: `function parseOrNull(json) {
  try {
    return JSON.parse(json);
  } catch (error) {
    return null;
  }
}

function loadSettings(json, defaults) {
  const saved = parseOrNull(json);
  const usable = typeof saved === "object" && saved !== null && !Array.isArray(saved);
  const settings = {};
  for (const [key, fallback] of Object.entries(defaults)) {
    const value = usable ? saved[key] : undefined;
    settings[key] = typeof value === typeof fallback ? value : fallback;
  }
  return settings;
}
`,
    note: "A small helper turns the throw into a plain value (null), so loadSettings needs no try at all. Then one loop over Object.entries builds the result from scratch, picking the saved value or the default for each key.",
  },
});
