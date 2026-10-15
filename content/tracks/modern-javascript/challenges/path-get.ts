import { defineChallenge } from "@/lib/content/define";

const order = { user: { name: "Ada", tags: [] }, items: [{ qty: 0, note: "" }] };

export default defineChallenge({
  id: "path-get",
  track: "modern-javascript",
  title: "Read a value by its path",
  difficulty: "medium",
  access: "pro",
  concepts: ["optional-chaining", "nullish-coalescing", "own-property", "regular-expression", "nested-data"],
  statement: `\`order?.items?.[0]?.qty ?? 1\` reads a nested value safely, but only when you know the path while writing the code. A settings screen or a template often gets the path as **text**, such as \`"items[0].qty"\`. Write \`getPath(obj, path, fallback)\` that does the same job for a path given as text.

- A path is keys joined by dots, with array positions in brackets: \`"user.name"\`, \`"items[0].qty"\`, \`"grid[1][0]"\`. The empty path \`""\` means \`obj\` itself.
- Follow the path one step at a time. Only an object's **own** properties count (\`Object.hasOwn\`), so \`"user.toString"\` finds nothing, while \`"user.tags.length"\` finds the array's length.
- If a step is missing, or a value on the way is \`null\` or \`undefined\`, return \`fallback\`. Never throw.
- Return \`fallback\` instead of a found value only when that value is \`null\` or \`undefined\`. \`0\`, \`""\` and \`false\` are real answers.

| Call | Returns |
| --- | --- |
| \`getPath({ user: { name: "Ada" } }, "user.name", "?")\` | \`"Ada"\` |
| \`getPath({ user: { name: "Ada" } }, "user.email", "?")\` | \`"?"\` |
| \`getPath({ items: [{ qty: 0 }] }, "items[0].qty", 1)\` | \`0\` |

\`"a.b[2].c".match(/[^.[\\]]+/g)\` splits a path into its steps: \`["a", "b", "2", "c"]\`.`,
  functionName: "getPath",
  starter: `function getPath(obj, path, fallback) {
  // 1. Split the path into steps; "" has no steps.
  // 2. Walk the steps. Stop with fallback when the current value is null or
  //    undefined, or does not have the step as an own property.
  // 3. At the end, use fallback only for null or undefined (??).
  // This throws on missing steps and replaces 0, "" and false.
  let current = obj;
  for (const step of path.split(".")) {
    current = current[step];
  }
  return current || fallback;
}
`,
  visibleTests: [
    { args: [{ user: { name: "Ada" } }, "user.name", "?"], expected: "Ada" },
    { args: [{ user: { name: "Ada" } }, "user.email", "?"], expected: "?" },
    { args: [{ items: [{ qty: 0 }] }, "items[0].qty", 1], expected: 0 },
  ],
  hiddenTests: [
    { args: [order, "items[0].note", "none"], expected: "", label: "an empty string is a real answer" },
    { args: [order, "items[3].qty", -1], expected: -1, label: "an array position that does not exist" },
    { args: [{ user: null }, "user.name", "?"], expected: "?", label: "null in the middle never throws" },
    { args: [null, "a.b", "?"], expected: "?", label: "no object at all" },
    { args: [order, "user.toString", "own only"], expected: "own only", label: "inherited properties do not count" },
    { args: [order, "user.tags.length", -1], expected: 0, label: "an array's length is its own property" },
    { args: [{ grid: [[1, 2], [3, 4]] }, "grid[1][0]", null], expected: 3, label: "brackets one after another" },
    { args: [{ flags: { on: false, off: null } }, "", "?"], expected: { flags: { on: false, off: null } }, label: "the empty path is the object itself" },
  ],
  solution: `function getPath(obj, path, fallback) {
  const steps = path.match(/[^.[\\]]+/g) ?? [];
  let current = obj;
  for (const step of steps) {
    if (current === null || current === undefined || !Object.hasOwn(Object(current), step)) {
      return fallback;
    }
    current = current[step];
  }
  return current ?? fallback;
}
`,
  explanation: `This is optional chaining and nullish coalescing done by hand.

- **Steps.** The expression \`/[^.[\\]]+/g\` matches runs of characters that are not \`.\`, \`[\` or \`]\`, so dots and brackets both act as separators. With no steps at all (the empty path), \`match\` returns \`null\`, and \`?? []\` turns that into an empty list.
- **The walk** is what \`?.\` does at every step: before reading \`current[step]\`, check that \`current\` is not \`null\` or \`undefined\`. Reading a property of \`null\` is the TypeError the starter hits.
- **Own properties only.** \`Object.hasOwn\` ignores the prototype chain, so paths such as \`"user.toString"\` or \`"user.constructor"\` cannot reach built-in functions. That matters when paths come from users or files. \`Object(current)\` lets the check work on strings too, so \`"name.length"\` works.
- **The fallback** uses \`??\`, not \`||\`. \`||\` replaces every falsy value, so a quantity of \`0\` or an empty note would turn into the fallback. \`??\` only steps in for \`null\` and \`undefined\`.

Array positions are ordinary properties: \`items["0"]\` is the same as \`items[0]\`, so the text steps work for arrays without any conversion.`,
  alternative: {
    code: `function getPath(obj, path, fallback) {
  if (path === "") {
    return obj ?? fallback;
  }
  const steps = path.replace(/\\[(\\d+)\\]/g, ".$1").split(".").filter((step) => step !== "");
  const found = steps.reduce(
    (current, step) => {
      const usable = current !== null && current !== undefined;
      return usable && Object.hasOwn(Object(current), step) ? current[step] : undefined;
    },
    obj,
  );
  return found ?? fallback;
}
`,
    note: "Rewrite brackets as dots first ([0] becomes .0), then fold over the steps with reduce, carrying undefined forward once a step is missing, so there is no early return.",
  },
});
