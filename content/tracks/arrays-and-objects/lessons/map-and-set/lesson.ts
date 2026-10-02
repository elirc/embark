import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const VOTES_HEAD = [
  'const votes = ["tea", "coffee", "tea", "juice", "tea", "coffee"];',
  "const tally = new Map();",
  "// Count the votes into tally here.",
];
const VOTES_TAIL = ['console.log(tally.get("tea"), tally.get("coffee"), tally.get("juice"));'];

const inventory = (first: string, second: string) =>
  js(
    "const inventory = new Map();",
    first,
    second,
    'console.log(inventory.get("bolts"), inventory.size);',
  );

const KEYS = js(
  "const seats = new Map();",
  'seats.set(1, "Ada");',
  'seats.set("1", "Bo");',
  'seats.set(1, "Cy");',
  "console.log(seats.size);",
  "console.log(seats.get(1));",
  "const picks = new Set([3, 1, 3, 2, 1]);",
  "console.log(picks.size, [...picks]);",
);

const uniqueTags = (expr: string) =>
  js(
    'const tags = ["red", "blue", "red", "green", "blue", "red"];',
    `const unique = ${expr};`,
    "console.log(unique);",
    "console.log(`${tags.length} tags, ${unique.length} different`);",
  );

const CHART_HEAD = [
  'import { bar } from "hoist/chart";',
  "",
  "const votes = new Map([",
  '  ["tea", 3],',
  '  ["coffee", 2],',
  '  ["juice", 1],',
  "]);",
  "",
  "// Declare data here.",
];
const CHART_TAIL = ["", 'bar(data, { title: "Drink votes" });'];

export default defineLesson({
  slug: "map-and-set",
  track: "arrays-and-objects",
  title: "Map and Set",
  summary:
    "Keep a lookup table that grows as the program runs with a Map, keep only unique values with a Set, and turn either one back into arrays and charts.",
  minutes: 30,
  access: "pro",
  concepts: ["map", "set", "counting", "unique-values", "iteration-order", "charts"],
  glossary: ["map-collection", "set-collection"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-map.mdx"),
      example: {
        files: {
          "main.js": js(
            "const stock = new Map();",
            'stock.set("bolts", 40);',
            'stock.set("nuts", 25);',
            'console.log(stock.get("bolts"));',
            'console.log(stock.has("screws"));',
            "console.log(stock.size);",
            "",
            "for (const [item, count] of stock) {",
            "  console.log(`${item}: ${count}`);",
            "}",
            "",
            "const counts = new Map();",
            'for (const word of ["tea", "jam", "tea"]) {',
            "  if (counts.has(word)) {",
            "    counts.set(word, counts.get(word) + 1);",
            "  } else {",
            "    counts.set(word, 1);",
            "  }",
            "}",
            "console.log(counts);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "count-colors",
        type: "order",
        prompt:
          "Arrange the lines into a program that counts each color with a Map and prints how many times `red` appears: `3`. Indent each line to show which block it belongs to. One line is not needed.",
        mode: "console",
        lines: [
          'const colors = ["red", "blue", "red", "red"];',
          "const counts = new Map();",
          "for (const color of colors) {",
          "  if (counts.has(color)) {",
          "    counts.set(color, counts.get(color) + 1);",
          "  } else {",
          "    counts.set(color, 1);",
          "  } // end if",
          "} // end for",
          'console.log(counts.get("red"));',
          "    counts[color] = counts[color] + 1;",
        ],
        accepted: [
          [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
          [1, 0, 2, 3, 4, 5, 6, 7, 8, 9],
        ],
        checkIndent: true,
        wrongOrder: [0, 1, 2, 3, 6, 5, 4, 7, 8, 9],
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "3",
            message: "The program should print how many times red appears in the list.",
          },
        ],
        hints: [
          "Set up the list and the empty Map first, then the loop. The `if` goes inside the loop.",
          "A color the Map already has gets its count plus one; a new color starts at 1. Brackets on a Map do not touch its entries, so that line is the spare. See the section on Map and [Map](/reference/map-collection).",
          'const colors = [...];\nconst counts = new Map();\nfor (const color of colors) {\n  if (counts.___(color)) {\n    counts.set(color, counts.___(color) + 1);\n  } else {\n    counts.set(color, _);\n  } // end if\n} // end for\nconsole.log(counts.get("red"));',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "tally-votes",
        type: "code",
        prompt:
          "Count the drink votes into the Map `tally`, so each drink's key holds how many votes it got. Loop over `votes` with `for...of` and use `has`, `get` and `set`. The last line should print `3 2 1`.",
        mode: "console",
        starter: { "main.js": js(...VOTES_HEAD, "", "", ...VOTES_TAIL) },
        solution: {
          "main.js": js(
            ...VOTES_HEAD,
            "for (const vote of votes) {",
            "  if (tally.has(vote)) {",
            "    tally.set(vote, tally.get(vote) + 1);",
            "  } else {",
            "    tally.set(vote, 1);",
            "  }",
            "}",
            "",
            ...VOTES_TAIL,
          ),
        },
        wrongExample: {
          "main.js": js(
            ...VOTES_HEAD,
            "for (const vote of votes) {",
            "  tally.set(vote, 1);",
            "}",
            "",
            ...VOTES_TAIL,
          ),
        },
        checks: [
          {
            type: "value",
            name: "tally.size",
            expected: 3,
            message: "tally should have one entry for each different drink.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "3 2 1",
            message: "The console should show the votes for tea, coffee and juice.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "loop", kind: "any" },
            message: "Count with a loop over votes, so the tally works for any list of votes.",
          },
        ],
        hints: [
          "For each vote, ask whether the drink is already in the Map. The answer decides what to set.",
          "`tally.has(vote)` says whether the drink has been counted; `tally.get(vote) + 1` is its next count; a new drink starts at 1. See the section on Map and [Map](/reference/map-collection).",
          "for (const vote of votes) {\n  if (tally.has(____)) {\n    tally.set(vote, tally.get(____) + 1);\n  } else {\n    tally.set(vote, _);\n  }\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "bolt-count",
        type: "fix",
        prompt:
          "This program stores two items in a Map and should print `40 2`: the number of bolts and how many items the Map holds. It prints `undefined 0`. Fix the two lines that store the items.",
        mode: "console",
        starter: {
          "main.js": inventory('inventory["bolts"] = 40;', 'inventory["nuts"] = 25;'),
        },
        solution: {
          "main.js": inventory('inventory.set("bolts", 40);', 'inventory.set("nuts", 25);'),
        },
        wrongExample: {
          "main.js": inventory('inventory.set("bolts", 40);', 'inventory["nuts"] = 25;'),
        },
        checks: [
          {
            type: "value",
            name: "inventory.size",
            expected: 2,
            message: "The Map should hold two entries, one for each item.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "40 2",
            message: "The console should show the number of bolts, then the size of the Map.",
          },
        ],
        hints: [
          "`get` and `size` only see entries that were added with one particular method.",
          "Square brackets add an ordinary property to the Map object, not an entry. Entries go in with `set(key, value)`. See the section on Map and [Map](/reference/map-collection).",
          'inventory.___("bolts", 40);\ninventory.___("nuts", 25);',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-set.mdx"),
      example: {
        files: {
          "main.js": js(
            "const visited = new Set();",
            'visited.add("Oslo");',
            'visited.add("Lima");',
            'visited.add("Oslo");',
            "console.log(visited.size);",
            'console.log(visited.has("Lima"));',
            "",
            'const tags = ["red", "blue", "red", "green", "blue"];',
            "console.log([...new Set(tags)]);",
            "",
            "const counts = new Map([",
            '  ["tea", 3],',
            '  ["jam", 1],',
            "]);",
            "const data = [...counts].map(([label, value]) => ({ label, value }));",
            "console.log(data);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "keys-and-repeats",
        type: "predict",
        prompt:
          "A Map with number and text keys, and a Set built from a list with repeats. Type the three lines the program prints, then run it to check.",
        mode: "console",
        starter: { "main.js": KEYS },
        solution: { "main.js": KEYS },
        answer: "2\nCy\n3 [3, 1, 2]",
        wrongAnswer: "1\nBo\n5 [1, 2, 3]",
        hints: [
          'Is the number `1` the same key as the text `"1"`? What does `set` do with a key that is already there?',
          'Map keys keep their type, so `1` and `"1"` are different keys, and setting an existing key replaces its value. A Set keeps the first copy of each value, in the order first seen. See the section on Set and [Set](/reference/set-collection).',
          "2\n__\n_ [3, _, _]",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "unique-tags",
        type: "blanks",
        prompt:
          "Fill in the blanks so that `unique` is an array of the tags with the repeats removed, in the order each tag first appears. The program should end by printing `6 tags, 3 different`.",
        mode: "console",
        starter: { "main.js": uniqueTags("[...new {{type}}({{list}})]") },
        solution: { "main.js": uniqueTags("[...new Set(tags)]") },
        blanks: [
          { id: "type", answer: "Set" },
          { id: "list", answer: "tags" },
        ],
        wrongExample: { "main.js": uniqueTags("[new Set(tags)]") },
        checks: [
          {
            type: "value",
            name: "unique",
            expected: ["red", "blue", "green"],
            message: "unique should be an array holding each tag once, in first-seen order.",
          },
          {
            type: "output",
            mode: "contains",
            expected: "6 tags, 3 different",
            message:
              "The last line should show how many tags there are and how many are different.",
          },
        ],
        hints: [
          "Which collection keeps each value only once? Build one from the tags.",
          "`new Set(list)` drops repeats, and `[...set]` spreads it back into an array. See the section on Set and [Set](/reference/set-collection).",
          "const unique = [...new ___(____)];",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "vote-chart",
        type: "code",
        prompt:
          "Draw the votes as a bar chart. Declare `data`: an array with one `{ label, value }` object for each pair in `votes`, in the same order. Build it from the Map with `map`, so a drink added to `votes` later would show up too. The last line draws the chart.",
        mode: "canvas",
        starter: { "main.js": js(...CHART_HEAD, "", ...CHART_TAIL) },
        solution: {
          "main.js": js(
            ...CHART_HEAD,
            "const data = [...votes].map(([label, value]) => ({ label, value }));",
            ...CHART_TAIL,
          ),
        },
        wrongExample: {
          "main.js": js(
            ...CHART_HEAD,
            "const data = [...votes].map(([label, value]) => ({ label: value, value: label }));",
            ...CHART_TAIL,
          ),
        },
        checks: [
          {
            type: "value",
            name: "data",
            expected: [
              { label: "tea", value: 3 },
              { label: "coffee", value: 2 },
              { label: "juice", value: 1 },
            ],
            message:
              "data should hold one object per drink, with the drink as label and its votes as value.",
          },
          {
            type: "helperCalls",
            helper: "hoist/chart",
            countOf: "bar",
            exactly: 1,
            message: "The program should draw one bar chart.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "map" },
            message:
              "Build data with map over the pairs from votes, rather than typing the drinks again.",
          },
        ],
        hints: [
          "Turn the Map into an array of pairs first. Then turn each pair into an object.",
          "`[...votes]` gives `[key, value]` pairs. `map` with a destructured parameter `([label, value])` can return `({ label, value })` for each one. See the section on Set and [Map](/reference/map-collection).",
          "const data = [...votes].map(([_____, _____]) => ({ label, value }));",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "map-and-set-read-value",
      prompt:
        'Which expression reads the value stored under the key `"tea"` in a Map called `votes`?',
      options: [
        {
          id: "a",
          text: '`votes.get("tea")`',
          explanation: "Right. get looks up the entry for a key.",
        },
        {
          id: "b",
          text: '`votes["tea"]`',
          explanation: "No. Brackets read ordinary properties of the Map object, not its entries.",
        },
        {
          id: "c",
          text: "`votes.tea`",
          explanation: "No. A dot also reads an ordinary property, not a Map entry.",
        },
        {
          id: "d",
          text: '`votes.has("tea")`',
          explanation: "No. has only says true or false; it does not give the value.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "map-and-set-set-size",
      prompt: "What is `new Set([1, 1, 2, 1]).size`?",
      options: [
        {
          id: "a",
          text: "`2`",
          explanation: "Right. A Set keeps each value once, so it holds 1 and 2.",
        },
        {
          id: "b",
          text: "`4`",
          explanation: "No. The repeats of 1 are dropped.",
        },
        {
          id: "c",
          text: "`3`",
          explanation: "No. Every 1 after the first is ignored, not just one of them.",
        },
        {
          id: "d",
          text: "`undefined`",
          explanation: "No. size is a property every Set has.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "map-and-set-key-types",
      prompt: 'After `const m = new Map(); m.set(1, "one");`, what is `m.get("1")`?',
      options: [
        {
          id: "a",
          text: "`undefined`",
          explanation: 'Right. The number 1 and the text "1" are different keys in a Map.',
        },
        {
          id: "b",
          text: '`"one"`',
          explanation: "No. Object keys would turn 1 into text, but Map keys keep their type.",
        },
        {
          id: "c",
          text: "`1`",
          explanation: "No. get gives back a value, never the key.",
        },
        {
          id: "d",
          text: "A TypeError",
          explanation: "No. A missing key is not an error; get gives undefined.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "map-and-set-to-array",
      prompt: "How do you turn a Set called `seen` into an array?",
      options: [
        {
          id: "a",
          text: "`[...seen]`",
          explanation: "Right. Spreading a Set lays out its values inside a new array.",
        },
        {
          id: "b",
          text: "`[seen]`",
          explanation: "No. That is an array with one item: the Set itself.",
        },
        {
          id: "c",
          text: "`seen.length`",
          explanation: "No. Sets have size, not length, and either way you get a number.",
        },
        {
          id: "d",
          text: "`seen[0]`",
          explanation: "No. A Set has no indexes, so this is undefined.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "map-and-set-which-tool",
      prompt: "You need to count how often each word appears in a long text. Which fits best?",
      options: [
        {
          id: "a",
          text: "A Map from each word to its count",
          explanation:
            "Right. A Map is a lookup table whose keys come from your data, and it can grow.",
        },
        {
          id: "b",
          text: "A Set of the words",
          explanation:
            "No. A Set can tell you which words appear, but it cannot hold a count for each.",
        },
        {
          id: "c",
          text: "An array of the words",
          explanation: "No. You would have to search the array for every word; it holds no counts.",
        },
        {
          id: "d",
          text: "A single number",
          explanation: "No. One number can count all the words, not each word separately.",
        },
      ],
      correct: ["a"],
    },
  ],
});
