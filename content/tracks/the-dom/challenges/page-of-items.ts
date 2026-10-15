import { defineChallenge } from "@/lib/content/define";

const letters = ["a", "b", "c", "d", "e"];

export default defineChallenge({
  id: "page-of-items",
  track: "the-dom",
  title: "One page of results",
  difficulty: "medium",
  access: "pro",
  concepts: ["state", "rendering", "arrays", "objects", "math-helpers"],
  statement: `A long list is shown one page at a time, with "Previous" and "Next" buttons. Before drawing, the page works out everything it needs from three pieces of state.

Write \`paginate(items, page, perPage)\` so it returns an object with:

- \`items\`: the items on that page (page 1 is the first);
- \`page\`: the page actually shown;
- \`pages\`: how many pages there are;
- \`hasPrev\` and \`hasNext\`: whether the buttons should be enabled.

\`\`\`js
paginate(["a", "b", "c", "d", "e"], 3, 2);
// { items: ["e"], page: 3, pages: 3, hasPrev: true, hasNext: false }
\`\`\`

- There is always at least one page, even for an empty list.
- A \`page\` below 1 shows page 1, and a \`page\` past the end shows the last page. (A stale link or a deleted item can ask for a page that no longer exists.)
- \`page\` is a whole number and \`perPage\` is at least 1. Do not change \`items\`.`,
  functionName: "paginate",
  starter: `function paginate(items, page, perPage) {
  // 1. Work out how many pages there are (at least 1).
  // 2. Keep page between 1 and that number.
  // 3. Slice out that page's items and work out the two buttons.
  const start = (page - 1) * perPage;
  return {
    items: items.slice(start, start + perPage),
    page,
    pages: 0,
    hasPrev: false,
    hasNext: false,
  };
}
`,
  visibleTests: [
    {
      args: [letters, 1, 2],
      expected: { items: ["a", "b"], page: 1, pages: 3, hasPrev: false, hasNext: true },
    },
    {
      args: [letters, 3, 2],
      expected: { items: ["e"], page: 3, pages: 3, hasPrev: true, hasNext: false },
    },
    {
      args: [[], 1, 10],
      expected: { items: [], page: 1, pages: 1, hasPrev: false, hasNext: false },
    },
  ],
  hiddenTests: [
    {
      args: [letters, 2, 2],
      expected: { items: ["c", "d"], page: 2, pages: 3, hasPrev: true, hasNext: true },
      label: "a page in the middle",
    },
    {
      args: [letters, 9, 2],
      expected: { items: ["e"], page: 3, pages: 3, hasPrev: true, hasNext: false },
      label: "a page past the end shows the last page",
    },
    {
      args: [letters, 0, 2],
      expected: { items: ["a", "b"], page: 1, pages: 3, hasPrev: false, hasNext: true },
      label: "page 0 shows the first page",
    },
    {
      args: [letters, -2, 2],
      expected: { items: ["a", "b"], page: 1, pages: 3, hasPrev: false, hasNext: true },
      label: "a negative page shows the first page",
    },
    {
      args: [["a", "b", "c", "d"], 2, 2],
      expected: { items: ["c", "d"], page: 2, pages: 2, hasPrev: true, hasNext: false },
      label: "the items divide exactly into pages",
    },
    {
      args: [letters, 1, 50],
      expected: { items: letters, page: 1, pages: 1, hasPrev: false, hasNext: false },
      label: "everything fits on one page",
    },
    {
      args: [[], 4, 3],
      expected: { items: [], page: 1, pages: 1, hasPrev: false, hasNext: false },
      label: "an empty list asked for a later page",
    },
  ],
  solution: `function paginate(items, page, perPage) {
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const shown = Math.min(Math.max(page, 1), pages);
  const start = (shown - 1) * perPage;
  return {
    items: items.slice(start, start + perPage),
    page: shown,
    pages,
    hasPrev: shown > 1,
    hasNext: shown < pages,
  };
}
`,
  explanation: `Work out the facts in order, each from the one before:

1. \`Math.ceil(items.length / perPage)\` counts pages, rounding up because a part-full last page is still a page. \`Math.max(1, ...)\` keeps an empty list at one page, so there is always a page to show.
2. The requested page is **clamped** between 1 and \`pages\`. Without it, page 9 slices past the end and shows an empty page with both buttons wrong.
3. Only now is the slice taken, from the clamped page. \`slice\` stops quietly at the end of the array, so the last page can be shorter.

Everything the page draws (the items, "Page 3 of 3", which buttons are enabled) comes from this one object, which is the idea behind rendering from state.`,
  alternative: {
    code: `function paginate(items, page, perPage) {
  let pages = Math.ceil(items.length / perPage);
  if (pages === 0) {
    pages = 1;
  }
  let shown = page;
  if (shown < 1) {
    shown = 1;
  } else if (shown > pages) {
    shown = pages;
  }
  const start = (shown - 1) * perPage;
  const end = Math.min(start + perPage, items.length);
  const pageItems = [];
  for (let i = start; i < end; i++) {
    pageItems.push(items[i]);
  }
  return { items: pageItems, page: shown, pages, hasPrev: shown !== 1, hasNext: shown !== pages };
}
`,
    note: "The same steps with if statements instead of Math.max and Math.min, and a loop instead of slice. It is longer, but every rule is a line you can point at.",
  },
});
