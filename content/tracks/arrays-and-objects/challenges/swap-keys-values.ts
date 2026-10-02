import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "swap-keys-values",
  track: "arrays-and-objects",
  title: "Swap keys and values",
  difficulty: "easy",
  access: "pro",
  concepts: ["objects", "object-keys", "bracket-notation", "for-of"],
  statement: `Write \`invert(obj)\` so it returns a **new** object in which every key and value have swapped places. All the values are text.

| Call | Returns |
| --- | --- |
| \`invert({ red: "stop", green: "go" })\` | \`{ stop: "red", go: "green" }\` |
| \`invert({})\` | \`{}\` |

If two keys share a value, the key that comes **later** wins:

\`\`\`js
invert({ cat: "pet", dog: "pet" }); // { pet: "dog" }
\`\`\`

\`Object.keys(obj)\` gives you an array of the object's keys, in the order they were added.`,
  functionName: "invert",
  starter: `function invert(obj) {
  const result = {};
  // For each key of obj, store the key in result under its value.
  return result;
}
`,
  visibleTests: [
    { args: [{ red: "stop", green: "go" }], expected: { stop: "red", go: "green" } },
    { args: [{}], expected: {} },
  ],
  hiddenTests: [
    { args: [{ a: "x" }], expected: { x: "a" }, label: "one property" },
    {
      args: [{ cat: "pet", dog: "pet", fox: "wild" }],
      expected: { pet: "dog", wild: "fox" },
      label: "two keys share a value",
    },
    {
      args: [{ en: "hello", fr: "bonjour", es: "hola" }],
      expected: { hello: "en", bonjour: "fr", hola: "es" },
      label: "three properties",
    },
    {
      args: [{ "first name": "Ada", city: "first name" }],
      expected: { Ada: "first name", "first name": "city" },
      label: "keys and values with spaces",
    },
  ],
  solution: `function invert(obj) {
  const result = {};
  for (const key of Object.keys(obj)) {
    result[obj[key]] = key;
  }
  return result;
}
`,
  explanation: `\`Object.keys(obj)\` turns the object's keys into an array you can loop over with \`for...of\`.

Both property names here live in variables, so you need **bracket notation**. \`obj[key]\` reads the value stored under the key; \`result[obj[key]] = key\` stores the key under that value. Dot notation would not work: \`result.value = key\` creates one property literally called \`"value"\`, every time.

Assigning to a key that already exists replaces its value, which is why the later key wins when two keys share a value.`,
  alternative: {
    code: `function invert(obj) {
  return Object.entries(obj).reduce((result, [key, value]) => {
    result[value] = key;
    return result;
  }, {});
}
`,
    note: "Object.entries gives [key, value] pairs, and destructuring in the callback's parameter names them. reduce starts from an empty object and fills it in. Remember to return the object from the callback, or the next step gets undefined.",
  },
});
