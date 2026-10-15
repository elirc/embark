import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const GRAINS = [
  "",
  "const result = hasCommonItem(",
  '  ["oat", "rye", "spelt", "corn"],',
  '  ["rice", "teff", "millet", "barley", "quinoa"],',
  ");",
];

const nested = (insideInner: boolean) =>
  js(
    "let comparisons = 0;",
    "",
    "function hasCommonItem(listA, listB) {",
    "  for (const a of listA) {",
    ...(insideInner ? [] : ["    comparisons += 1;"]),
    "    for (const b of listB) {",
    ...(insideInner ? ["      comparisons += 1;"] : ["      // Count every comparison here."]),
    "      if (a === b) {",
    "        return true;",
    "      }",
    "    }",
    "  }",
    "  return false;",
    "}",
    ...GRAINS,
    "console.log(result, comparisons);",
  );

const withSet = (body: string[]) =>
  js(
    "let lookups = 0;",
    "",
    "function hasCommonItem(listA, listB) {",
    ...body.map((line) => `  ${line}`),
    "}",
    ...GRAINS,
    "console.log(result, lookups);",
  );

const SET_BODY = [
  "const inA = new Set(listA);",
  "for (const b of listB) {",
  "  lookups += 1;",
  "  if (inA.has(b)) {",
  "    return true;",
  "  }",
  "}",
  "return false;",
];

const INCLUDES_BODY = [
  "for (const b of listB) {",
  "  lookups += 1;",
  "  if (listA.includes(b)) {",
  "    return true;",
  "  }",
  "}",
  "return false;",
];

const GROWTH = js(
  "function linear(n) {",
  "  let steps = 0;",
  "  for (let i = 0; i < n; i += 1) {",
  "    steps += 1;",
  "  }",
  "  return steps;",
  "}",
  "",
  "function quadratic(n) {",
  "  let steps = 0;",
  "  for (let i = 0; i < n; i += 1) {",
  "    for (let j = 0; j < n; j += 1) {",
  "      steps += 1;",
  "    }",
  "  }",
  "  return steps;",
  "}",
  "",
  "function halving(n) {",
  "  let steps = 0;",
  "  while (n > 1) {",
  "    n = n / 2;",
  "    steps += 1;",
  "  }",
  "  return steps;",
  "}",
  "",
  "console.log(linear(8), quadratic(8), halving(8));",
  "console.log(linear(16), quadratic(16), halving(16));",
);

const prices = (buildInside: boolean) =>
  js(
    "let steps = 0;",
    "",
    "const PRODUCTS = [",
    '  { code: "A1", price: 3 },',
    '  { code: "B2", price: 5 },',
    '  { code: "C3", price: 8 },',
    "];",
    "",
    "function buildIndex(products) {",
    "  const index = new Map();",
    "  for (const product of products) {",
    "    steps += 1;",
    "    index.set(product.code, product.price);",
    "  }",
    "  return index;",
    "}",
    "",
    "function priceAll(codes, products) {",
    ...(buildInside ? [] : ["  const index = buildIndex(products);"]),
    "  const prices = [];",
    "  for (const code of codes) {",
    ...(buildInside ? ["    const index = buildIndex(products);"] : []),
    "    prices.push(index.get(code));",
    "  }",
    "  return prices;",
    "}",
    "",
    'const prices = priceAll(["B2", "A1", "C3", "B2"], PRODUCTS);',
    'console.log(prices.join(", "), "in", steps, "steps");',
  );

const votes = (kind: string, read: string) =>
  js(
    "let steps = 0;",
    "",
    "function countVotes(votes) {",
    `  const totals = new ${kind}();`,
    "  for (const name of votes) {",
    "    steps += 1;",
    `    totals.set(name, (totals.${read}(name) ?? 0) + 1);`,
    "  }",
    "  return totals;",
    "}",
    "",
    'const totals = countVotes(["Ana", "Bo", "Ana", "Cy", "Ana"]);',
    'const anaVotes = totals.get("Ana");',
    'console.log("Ana:", anaVotes, "votes, counted in", steps, "steps");',
  );

export default defineLesson({
  slug: "performance-and-big-o",
  track: "debugging-and-testing",
  title: "Performance and big-O",
  summary:
    "Compare approaches by counting steps instead of timing them, describe growth with big-O notation from O(1) to O(n²), replace nested loops and hidden loops with Set and Map lookups, and know when not to optimise.",
  minutes: 30,
  access: "pro",
  concepts: [
    "performance",
    "big-o",
    "time-complexity",
    "nested-loops",
    "map-and-set",
    "counting-operations",
  ],
  glossary: ["time-complexity", "big-o-notation", "premature-optimisation"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-counting-steps.mdx"),
      example: {
        files: {
          "main.js": js(
            "const seats = [",
            '  { name: "Ana", table: 1 },',
            '  { name: "Bo", table: 2 },',
            '  { name: "Cy", table: 3 },',
            '  { name: "Dee", table: 4 },',
            "];",
            'const arrivals = ["Dee", "Cy", "Bo"];',
            "",
            "// Nested loops: search the whole list again for every guest.",
            "let loopSteps = 0;",
            "for (const guest of arrivals) {",
            "  for (const seat of seats) {",
            "    loopSteps += 1;",
            "    if (seat.name === guest) {",
            "      break;",
            "    }",
            "  }",
            "}",
            "",
            "// Map: build an index once, then one lookup per guest.",
            "let mapSteps = 0;",
            "const tableByName = new Map();",
            "for (const seat of seats) {",
            "  mapSteps += 1;",
            "  tableByName.set(seat.name, seat.table);",
            "}",
            "for (const guest of arrivals) {",
            "  mapSteps += 1;",
            "  tableByName.get(guest);",
            "}",
            "",
            'console.log("Nested loops:", loopSteps, "steps");',
            'console.log("Map lookups:", mapSteps, "steps");',
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "count-comparisons",
        type: "code",
        prompt:
          "`hasCommonItem` checks whether two lists share an item, using nested loops. Prove how much work it does: add one line so that `comparisons` goes up by 1 every time two items are compared. For these lists of 4 and 5 grains, which share nothing, the program should then print `false 20`, one comparison for every pair.",
        mode: "console",
        starter: { "main.js": nested(false).replace("    comparisons += 1;\n", "") },
        solution: { "main.js": nested(true) },
        wrongExample: { "main.js": nested(false) },
        checks: [
          {
            type: "value",
            name: "result",
            expected: false,
            message: "The two lists share no item, so the answer should still be false.",
          },
          {
            type: "value",
            name: "comparisons",
            expected: 20,
            message:
              "comparisons should go up once for every pair of items compared, in the inner loop.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "false 20",
            message: "The console should show the answer and the number of comparisons.",
          },
        ],
        hints: [
          "The comparison `a === b` happens in the inner loop. Count right next to it.",
          "A counter increased inside the inner loop runs (outer items) × (inner items) times, which is what makes nested loops O(n²). See the section on counting steps and [time complexity](/reference/time-complexity).",
          "for (const b of listB) {\n  ___________ += 1;\n  if (a === b) {",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "set-lookup",
        type: "code",
        prompt:
          "Now make `hasCommonItem` linear. Put `listA` into a Set once, then loop over `listB` and check each item with the Set's `has` method. Add 1 to `lookups` for every item of `listB` you check, and return `true` as soon as one is in the Set, otherwise `false`. For the grain lists the program should print `false 5`.",
        mode: "console",
        starter: {
          "main.js": withSet([
            "// Build a Set from listA, then check each item of listB with one lookup.",
          ]),
        },
        solution: { "main.js": withSet(SET_BODY) },
        wrongExample: { "main.js": withSet(INCLUDES_BODY) },
        checks: [
          {
            type: "value",
            name: "result",
            expected: false,
            message: "The grain lists share no item, so the answer should be false.",
          },
          {
            type: "value",
            name: "lookups",
            expected: 5,
            message: "lookups should go up once for each item of listB that is checked.",
          },
          {
            type: "call",
            fn: "hasCommonItem",
            args: [
              ["tea", "milk"],
              ["sugar", "milk"],
            ],
            expected: true,
            message: "Two lists that share an item should give true.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "has" },
            within: "hasCommonItem",
            message:
              "Check each item with a Set's has method: includes walks the whole array again, which keeps the hidden inner loop.",
          },
        ],
        hints: [
          "`new Set(listA)` builds the Set in one line. After that, one loop over `listB` is enough.",
          "A Set answers `has(item)` in one step, O(1), while `includes` walks the array, O(n). Building the Set once costs O(n), so the whole function is O(n + m). See the section on counting steps and [Set](/reference/set-collection).",
          "const inA = new ___(listA);\nfor (const b of listB) {\n  lookups += 1;\n  if (inA.___(b)) {\n    return true;\n  }\n}\nreturn _____;",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/04-growth-and-restraint.mdx"),
      example: {
        files: {
          "main.js": js(
            "// Rebuild the table: how many steps for each shape?",
            "for (const n of [10, 1000, 1000000]) {",
            "  const logN = Math.log2(n); // how many times n can be halved",
            "  console.log(",
            "    `n = ${n}:`,",
            "    `log n ≈ ${Math.round(logN)},`,",
            "    `n log n ≈ ${Math.round(n * logN)},`,",
            "    `n² = ${n * n}`,",
            "  );",
            "}",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "order-has-duplicate",
        type: "order",
        prompt:
          "Arrange the lines into `hasDuplicate(items)`, which uses a Set to find a repeated item in one pass. It must check whether it has seen an item before remembering it. The program prints `true` and then `false`. Indent each line to show which block it belongs to.",
        mode: "console",
        lines: [
          "function hasDuplicate(items) {",
          "  const seen = new Set();",
          "  for (const item of items) {",
          "    if (seen.has(item)) {",
          "      return true;",
          "    } // end if",
          "    seen.add(item);",
          "  } // end for",
          "  return false;",
          "} // end hasDuplicate",
          'console.log(hasDuplicate(["red", "blue", "red"]));',
          'console.log(hasDuplicate(["red", "blue", "green"]));',
        ],
        accepted: [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]],
        checkIndent: true,
        wrongOrder: [0, 1, 2, 6, 3, 4, 5, 7, 8, 9, 10, 11],
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "true\nfalse",
            message:
              "The list with a repeated colour should give true, and the list of different colours false.",
          },
        ],
        hints: [
          "Start with the function line and the empty Set. Inside the loop there are two jobs: ask, then remember.",
          "If you add the item before asking, the Set always already has it, so every list looks like it has a duplicate. `return false` goes after the loop: only when no item repeated. See the section on growth and restraint and [Set](/reference/set-collection).",
          "function hasDuplicate(items) {\n  const seen = new Set();\n  for (const item of items) {\n    if (seen.___(item)) {\n      return true;\n    } // end if\n    seen.___(item);\n  } // end for\n  return _____;\n} // end hasDuplicate",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "growth-predict",
        type: "predict",
        prompt:
          "The three functions count the steps of a single loop, two nested loops and a halving loop. Read them and type the two lines the program prints. Notice how each count changes when `n` doubles from 8 to 16.",
        mode: "console",
        starter: { "main.js": GROWTH },
        solution: { "main.js": GROWTH },
        answer: "8 64 3\n16 256 4",
        wrongAnswer: "8 64 3\n16 128 6",
        hints: [
          "`linear` counts once per value of `i`. `quadratic` counts once per pair of `i` and `j`. `halving` counts how many times you can halve `n` before it reaches 1.",
          "Doubling n doubles O(n), multiplies O(n²) by four and adds one step to O(log n). See the section on growth and restraint and [Big-O notation](/reference/big-o-notation).",
          "8 64 _\n16 ___ _",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "index-once",
        type: "fix",
        prompt:
          "`priceAll` looks up prices through a Map index, which should make each lookup a single step. But the program reports 12 steps for 3 products and 4 codes. Find why the work grows with every code, and fix it so the index is built once: the program should print `5, 3, 8, 5 in 3 steps`.",
        mode: "console",
        starter: { "main.js": prices(true) },
        solution: { "main.js": prices(false) },
        checks: [
          {
            type: "value",
            name: "prices",
            expected: [5, 3, 8, 5],
            message: "priceAll should still find the price of every code, in order.",
          },
          {
            type: "value",
            name: "steps",
            expected: 3,
            message: "Building the index should take one step per product, and happen only once.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "5, 3, 8, 5 in 3 steps",
            message: "The console should show the four prices and the step count.",
          },
        ],
        hints: [
          "Which line runs once for every code? Does it need to?",
          "Work inside a loop is repeated for every item. The index does not depend on `code`, so it belongs before the loop. See the section on growth and restraint and [Map](/reference/map-collection).",
          "function priceAll(codes, products) {\n  const index = __________(products);\n  const prices = [];\n  for (const code of codes) {\n    prices.push(index.get(code));\n  }\n  return prices;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "count-votes",
        type: "blanks",
        prompt:
          "`countVotes` tallies votes in one pass with a Map: one step per vote, so it is O(n). Fill in the kind of collection to create and the method that reads a name's total so far. The program should print `Ana: 3 votes, counted in 5 steps`.",
        mode: "console",
        starter: { "main.js": votes("{{kind}}", "{{read}}") },
        solution: { "main.js": votes("Map", "get") },
        blanks: [
          { id: "kind", answer: "Map" },
          { id: "read", answer: "get" },
        ],
        wrongExample: { "main.js": votes("Map", "has") },
        checks: [
          {
            type: "value",
            name: "anaVotes",
            expected: 3,
            message: "Ana appears three times in the votes, so her total should be 3.",
          },
          {
            type: "value",
            name: "totals.size",
            expected: 3,
            message: "The Map should hold one total for each of the three names.",
          },
          {
            type: "value",
            name: "steps",
            expected: 5,
            message: "Counting should take one step per vote.",
          },
        ],
        hints: [
          "The code already calls `set` on `totals`. Which collection has `set`, and which of its methods gives back a stored value?",
          "A Map stores a value under a key: `set(key, value)` stores it and `get(key)` returns it, or `undefined` when the key is new. `has` only answers true or false. See the section on counting steps and [Map](/reference/map-collection).",
          "const totals = new ___();\n// ...\ntotals.set(name, (totals.___(name) ?? 0) + 1);",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "big-o-nested",
      prompt:
        "A function loops over a list of `n` items and, inside, loops over the same list again. What is its time complexity?",
      options: [
        {
          id: "a",
          text: "O(n²)",
          explanation: "Right. For each of the n items it does n steps, n × n in total.",
        },
        {
          id: "b",
          text: "O(n)",
          explanation:
            "No. That would be a single loop. The inner loop repeats for every outer item.",
        },
        {
          id: "c",
          text: "O(2n)",
          explanation:
            "No. Two loops one after the other would be 2n, which is still O(n). Nested loops multiply.",
        },
        {
          id: "d",
          text: "O(log n)",
          explanation: "No. O(log n) halves the work each step; nested loops multiply it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "big-o-lookup",
      prompt: "Which operation is O(1), taking the same time however big the collection is?",
      options: [
        {
          id: "a",
          text: '`tags.has("new")` on a Set',
          explanation: "Right. A Set finds an item directly, without walking through the others.",
        },
        {
          id: "b",
          text: '`list.includes("new")` on an array',
          explanation: "No. includes checks the items one by one, so it is O(n).",
        },
        {
          id: "c",
          text: "`list.filter((x) => x > 3)`",
          explanation: "No. filter visits every item, so it is O(n).",
        },
        {
          id: "d",
          text: "`list.sort()`",
          explanation: "No. Sorting is O(n log n), more than one pass over the list.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "big-o-why-count",
      prompt: "Why does this lesson count steps instead of timing code with `performance.now()`?",
      options: [
        {
          id: "a",
          text: "Step counts are the same on every computer and show how the work grows",
          explanation:
            "Right. Timings change from machine to machine and run to run, and Hoist's checks use a pretend clock.",
        },
        {
          id: "b",
          text: "`performance.now()` does not exist in browsers",
          explanation:
            "No. It exists and is useful for real programs; it is just a poor way to compare ideas.",
        },
        {
          id: "c",
          text: "Counting makes the code run faster",
          explanation: "No. A counter adds a tiny bit of work. It only measures.",
        },
        {
          id: "d",
          text: "Timing only works for O(1) code",
          explanation:
            "No. You can time anything; the results just vary too much to compare reliably.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "big-o-hidden-loop",
      prompt:
        "`for (const id of orderIds) { if (paidIds.includes(id)) { ... } }` looks like one loop. With both lists of size n, what is it really?",
      options: [
        {
          id: "a",
          text: "O(n²), because `includes` walks `paidIds` for every order",
          explanation:
            "Right. includes is a hidden loop. Putting paidIds in a Set first would make it O(n).",
        },
        {
          id: "b",
          text: "O(n), because there is only one `for`",
          explanation: "No. Methods such as includes, indexOf and find loop too, out of sight.",
        },
        {
          id: "c",
          text: "O(1), because `includes` is built in",
          explanation: "No. Built-in methods still have to look at the items.",
        },
        {
          id: "d",
          text: "O(log n), because `includes` stops early",
          explanation:
            "No. Stopping early helps sometimes, but in the worst case it checks every item.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "big-o-when-not",
      prompt:
        "A settings page loops over a list of 8 options with `includes` inside. What should you do?",
      options: [
        {
          id: "a",
          text: "Leave it: with 8 items it is fast, and the clear version is easier to read",
          explanation:
            "Right. Optimising code that is not slow is premature optimisation. Measure first if it ever feels slow.",
        },
        {
          id: "b",
          text: "Rewrite it with Maps and Sets at once",
          explanation: "No. That adds complexity for no visible gain at this size.",
        },
        {
          id: "c",
          text: "Remove the loop and hard-code the answers",
          explanation:
            "No. That trades a non-problem for code that breaks when the options change.",
        },
        {
          id: "d",
          text: "Time it on every page load",
          explanation:
            "No. Measuring is for when you suspect a problem, not a permanent extra job.",
        },
      ],
      correct: ["a"],
    },
  ],
});
