import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "live-search",
  track: "the-dom",
  title: "Filter as you type",
  difficulty: "easy",
  access: "pro",
  concepts: ["events", "forms", "rendering", "filter", "string-methods"],
  statement: `A list on a page has a search box above it. On every \`input\` event, the page reads the box's \`value\` and shows only the items that match.

Write \`filterItems(items, query)\` so it returns the items that contain the query, in their original order.

- Matching ignores capitals: \`"AP"\` matches \`"Apple"\`.
- Spaces at the start and end of the query are ignored, but a space inside it counts.
- An empty query (or one that is only spaces) shows every item.

| Call | Returns |
| --- | --- |
| \`filterItems(["Apple", "Banana", "Cherry"], "an")\` | \`["Banana"]\` |
| \`filterItems(["Apple", "Banana", "Cherry"], "A")\` | \`["Apple", "Banana"]\` |
| \`filterItems(["Apple", "Banana", "Cherry"], "")\` | \`["Apple", "Banana", "Cherry"]\` |

Return a new array; do not change \`items\`.`,
  functionName: "filterItems",
  starter: `function filterItems(items, query) {
  // 1. Tidy the query: trim it and make it lower case.
  // 2. Keep the items whose lower-case text contains it.
  return items.filter((item) => item.includes(query));
}
`,
  visibleTests: [
    { args: [["Apple", "Banana", "Cherry"], "an"], expected: ["Banana"] },
    { args: [["Apple", "Banana", "Cherry"], "A"], expected: ["Apple", "Banana"] },
    { args: [["Apple", "Banana", "Cherry"], ""], expected: ["Apple", "Banana", "Cherry"] },
  ],
  hiddenTests: [
    { args: [["Apple", "Banana", "Cherry"], "  ap "], expected: ["Apple"], label: "spaces around the query" },
    {
      args: [["Apple", "Banana", "Cherry"], "   "],
      expected: ["Apple", "Banana", "Cherry"],
      label: "a query of only spaces",
    },
    { args: [["Apple", "Banana", "Cherry"], "xyz"], expected: [], label: "nothing matches" },
    { args: [[], "a"], expected: [], label: "an empty list" },
    {
      args: [["Red apple", "apple pie", "Pear"], "APPLE"],
      expected: ["Red apple", "apple pie"],
      label: "a query in capitals",
    },
    { args: [["a b", "ab"], "a b"], expected: ["a b"], label: "a space inside the query counts" },
  ],
  solution: `function filterItems(items, query) {
  const wanted = query.trim().toLowerCase();
  return items.filter((item) => item.toLowerCase().includes(wanted));
}
`,
  explanation: `Tidy the query once, before filtering: \`trim()\` drops the spaces people type by accident, and \`toLowerCase()\` makes the comparison ignore capitals. Each item must be lower-cased too, or \`"Apple"\` would never contain \`"a"\`.

The empty query needs no special case: every string contains \`""\`, so \`includes("")\` is always \`true\` and every item is shown.

In the page, the same function runs on each keystroke: \`box.addEventListener("input", () => render(filterItems(allItems, box.value)));\`. Keeping \`allItems\` unchanged is what lets the list grow back when the query gets shorter.`,
  alternative: {
    code: `function filterItems(items, query) {
  const wanted = query.trim().toLowerCase();
  const shown = [];
  for (const item of items) {
    if (item.toLowerCase().indexOf(wanted) !== -1) {
      shown.push(item);
    }
  }
  return shown;
}
`,
    note: "A for...of loop with indexOf does the same work: indexOf gives -1 when the text is not found, and 0 for an empty query, so every item is kept then.",
  },
});
