import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// A pretend paged API. Leave everything below as it is.
// pages maps a cursor to one page: { items, next } or { error }.
// The first page is stored under "start"; fetchPage(null) returns it.
async function collect(pages) {
  const requested = [];
  const fetchPage = async (cursor) => {
    requested.push(cursor);
    await null;
    const page = pages[cursor === null ? "start" : cursor];
    if (page === undefined) {
      throw new Error(\`No page \${cursor}\`);
    }
    if (page.error !== undefined) {
      throw new Error(page.error);
    }
    return { items: [...page.items], next: page.next };
  };
  try {
    const items = await loadAll(fetchPage);
    return { items, requested };
  } catch (error) {
    return { error: error.message, requested };
  }
}
`;

const three = {
  start: { items: ["ant", "bee"], next: "p2" },
  p2: { items: ["cat"], next: "p3" },
  p3: { items: [], next: null },
};

const looping = {
  start: { items: [1], next: "k1" },
  k1: { items: [2], next: "k2" },
  k2: { items: [3], next: "k1" },
};

export default defineChallenge({
  id: "follow-pages",
  track: "async",
  title: "Follow every page",
  difficulty: "medium",
  access: "pro",
  concepts: ["async-await", "fetch", "loops", "set-collection", "error-handling"],
  statement: `Servers rarely send a long list in one answer. They send it in **pages**: each answer holds some \`items\` and a **cursor**, \`next\`, which you send back to get the following page. The last page has \`next: null\`.

Write the async function \`loadAll(fetchPage)\` that returns (a promise of) every item, in order:

- \`fetchPage(cursor)\` returns a promise of one page, \`{ items, next }\`. Ask for the first page with \`fetchPage(null)\`.
- Keep asking with each page's \`next\` until it is \`null\`.
- If a page fails, reject with its error and ask for nothing more.
- A buggy server can send a cursor you have **already asked for**, which would loop for ever. When \`next\` is a cursor you already requested, do not request it again: reject with \`new Error("Page loop at <cursor>")\`.

The tests call \`collect(pages)\`. It plays a server whose pages are stored in \`pages\`, calls your \`loadAll\` and returns the \`items\` (or the \`error\` message) and the list of cursors you \`requested\`. Leave it as it is.

| \`pages\` | \`collect(pages)\` returns |
| --- | --- |
| \`start\` → \`p2\` → \`p3\` → \`null\`, with items \`["ant", "bee"]\`, \`["cat"]\`, \`[]\` | \`{ items: ["ant", "bee", "cat"], requested: [null, "p2", "p3"] }\` |
| \`start\` → \`k1\` → \`k2\` → \`k1\` | \`{ error: "Page loop at k1", requested: [null, "k1", "k2"] }\` |
| \`start\` → \`b\`, where page \`b\` is \`{ error: "Server error" }\` | \`{ error: "Server error", requested: [null, "b"] }\` |`,
  functionName: "collect",
  starter: `async function loadAll(fetchPage) {
  const items = [];
  // 1. Ask for the first page with fetchPage(null).
  // 2. Add its items to the list, then look at page.next.
  // 3. While next is not null: if you have asked for that cursor before,
  //    throw Page loop at <cursor>; otherwise remember it and fetch it.
  // 4. Each page needs the cursor from the one before, so wait for each in turn.
  return items;
}

${DRIVER}`,
  visibleTests: [
    { args: [three], expected: { items: ["ant", "bee", "cat"], requested: [null, "p2", "p3"] } },
    { args: [looping], expected: { error: "Page loop at k1", requested: [null, "k1", "k2"] } },
    {
      args: [{ start: { items: [1], next: "b" }, b: { error: "Server error" } }],
      expected: { error: "Server error", requested: [null, "b"] },
    },
  ],
  hiddenTests: [
    {
      args: [{ start: { items: ["only"], next: null } }],
      expected: { items: ["only"], requested: [null] },
      label: "a single page",
    },
    {
      args: [{ start: { items: [], next: null } }],
      expected: { items: [], requested: [null] },
      label: "an empty list",
    },
    {
      args: [
        {
          start: { items: [], next: "m" },
          m: { items: [], next: "n" },
          n: { items: [7, 8], next: null },
        },
      ],
      expected: { items: [7, 8], requested: [null, "m", "n"] },
      label: "empty pages before the last one",
    },
    {
      args: [{ start: { items: ["x"], next: "same" }, same: { items: ["y"], next: "same" } }],
      expected: { error: "Page loop at same", requested: [null, "same"] },
      label: "a page that points at itself",
    },
    {
      args: [{ start: { items: [1, 2], next: "zz" } }],
      expected: { error: "No page zz", requested: [null, "zz"] },
      label: "a cursor the server does not know",
    },
    {
      args: [{ start: { error: "Down for maintenance" } }],
      expected: { error: "Down for maintenance", requested: [null] },
      label: "the first page fails",
    },
    {
      args: [
        {
          start: { items: [0], next: "a" },
          a: { items: [false, ""], next: "b" },
          b: { items: [null], next: null },
        },
      ],
      expected: { items: [0, false, "", null], requested: [null, "a", "b"] },
      label: "falsy items are items too",
    },
  ],
  solution: `async function loadAll(fetchPage) {
  const items = [];
  const seen = new Set();
  let page = await fetchPage(null);
  items.push(...page.items);
  while (page.next !== null) {
    const cursor = page.next;
    if (seen.has(cursor)) {
      throw new Error(\`Page loop at \${cursor}\`);
    }
    seen.add(cursor);
    page = await fetchPage(cursor);
    items.push(...page.items);
  }
  return items;
}

${DRIVER}`,
  explanation: `This is a loop where every step needs the step before it: you cannot ask for page 3 until page 2 has told you its cursor. So \`await\` inside a \`while\` loop is exactly right here, and running the requests at the same time is impossible.

The loop keeps one variable, \`page\`, for the latest answer, and stops when its \`next\` is \`null\`. \`items.push(...page.items)\` adds every item of the page with spread.

A \`Set\` of requested cursors guards against a server that sends you round in a circle. Checking **before** fetching is what keeps \`requested\` from showing the repeated cursor. Without the guard, the loop would never end, and Hoist would stop it after a few seconds.

Errors need no code at all: when \`fetchPage\` rejects, \`await\` throws, the loop stops, and the \`async\` function rejects with that same error.

Real APIs use the same idea with names like \`next\`, \`nextPageToken\` or a \`Link\` header. Some also send a \`total\` so the page can show a progress bar while it loads.`,
  alternative: {
    code: `async function loadAll(fetchPage, cursor = null, seen = new Set()) {
  const page = await fetchPage(cursor);
  if (page.next === null) {
    return page.items;
  }
  if (seen.has(page.next)) {
    throw new Error(\`Page loop at \${page.next}\`);
  }
  seen.add(page.next);
  const rest = await loadAll(fetchPage, page.next, seen);
  return [...page.items, ...rest];
}

${DRIVER}`,
    note: "A recursive version: load one page, then let a recursive call load everything after it and join the two lists. Default parameters start the walk, and the same Set is passed down so every call can spot a loop.",
  },
});
