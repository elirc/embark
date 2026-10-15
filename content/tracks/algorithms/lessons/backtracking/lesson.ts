import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const FLATTEN_USE = ["", 'console.log(flatten([1, [2, [3, [4]]], 5]).join(" "));'];

const SUBSETS_PREDICT = js(
  'const items = ["x", "y"];',
  "const path = [];",
  "",
  "function explore(i) {",
  "  if (i === items.length) {",
  '    console.log(path.join("") || "(none)");',
  "    return;",
  "  }",
  "  path.push(items[i]); // take items[i]",
  "  explore(i + 1);",
  "  path.pop();",
  "  explore(i + 1); // leave items[i] out",
  "}",
  "",
  "explore(0);",
);

const SUBSETS_HEAD = [
  "function subsets(items) {",
  "  const result = [];",
  "  const path = [];",
  "",
  "  function explore(i) {",
];
const SUBSETS_TAIL = [
  "  }",
  "",
  "  explore(0);",
  "  return result;",
  "}",
  "",
  'console.log(subsets(["a", "b", "c"]).length);',
];

const permutations = (unchoose: string[]) =>
  js(
    "function permutations(items) {",
    "  const result = [];",
    "  const path = [];",
    "  const used = items.map(() => false);",
    "",
    "  function explore() {",
    "    if (path.length === items.length) {",
    "      result.push([...path]);",
    "      return;",
    "    }",
    "    for (let i = 0; i < items.length; i++) {",
    "      if (!used[i]) {",
    "        used[i] = true;",
    "        path.push(items[i]);",
    "        explore();",
    ...unchoose,
    "      }",
    "    }",
    "  }",
    "",
    "  explore();",
    "  return result;",
    "}",
    "",
    'console.log(permutations(["a", "b", "c"]).length);',
  );

const TEAMS_HEAD = [
  "function teams(names, size) {",
  "  const result = [];",
  "  const path = [];",
  "",
  "  function explore(start) {",
];
const TEAMS_TAIL = [
  "  }",
  "",
  "  explore(0);",
  "  return result;",
  "}",
  "",
  'console.log(teams(["Ana", "Bo", "Cy", "Dee"], 2));',
];
const teamsBody = (next: string) => [
  "    if (path.length === size) {",
  "      result.push([...path]);",
  "      return;",
  "    }",
  "    for (let i = start; i < names.length; i++) {",
  "      path.push(names[i]);",
  `      explore(${next});`,
  "      path.pop();",
  "    }",
];

export default defineLesson({
  slug: "backtracking",
  track: "algorithms",
  title: "Recursion and backtracking",
  summary:
    "Use recursion on nested arrays, then build every answer to a problem with choose, explore and unchoose: subsets, permutations, teams and the four queens puzzle, with pruning to keep the search small.",
  minutes: 30,
  access: "pro",
  concepts: ["recursion", "backtracking", "permutations", "subsets", "pruning", "call-stack"],
  glossary: ["backtracking", "permutation", "pruning"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-recursion-on-arrays.mdx"),
      example: {
        files: {
          "main.js": js(
            "function sum(items) {",
            "  if (items.length === 0) {",
            "    return 0;",
            "  }",
            "  return items[0] + sum(items.slice(1));",
            "}",
            "",
            "function countValues(items) {",
            "  let count = 0;",
            "  for (const item of items) {",
            "    if (Array.isArray(item)) {",
            "      count += countValues(item);",
            "    } else {",
            "      count += 1;",
            "    }",
            "  }",
            "  return count;",
            "}",
            "",
            "console.log(sum([4, 7, 1]));",
            "console.log(countValues([1, [2, 3], [[4], [5, [6]]]]));",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "flatten",
        type: "code",
        prompt:
          "Write `flatten(items)`, which returns a new array of every value that is not an array, in order, however deeply it is nested. `flatten([1, [2, [3, [4]]], 5])` is `[1, 2, 3, 4, 5]`. Use recursion rather than the built-in `flat` method.",
        mode: "console",
        starter: {
          "main.js": js("function flatten(items) {", "  // your code here", "}", ...FLATTEN_USE),
        },
        solution: {
          "main.js": js(
            "function flatten(items) {",
            "  const result = [];",
            "  for (const item of items) {",
            "    if (Array.isArray(item)) {",
            "      result.push(...flatten(item));",
            "    } else {",
            "      result.push(item);",
            "    }",
            "  }",
            "  return result;",
            "}",
            ...FLATTEN_USE,
          ),
        },
        wrongExample: {
          "main.js": js(
            "function flatten(items) {",
            "  const result = [];",
            "  for (const item of items) {",
            "    if (Array.isArray(item)) {",
            "      result.push(...item);",
            "    } else {",
            "      result.push(item);",
            "    }",
            "  }",
            "  return result;",
            "}",
            ...FLATTEN_USE,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "flatten",
            args: [[]],
            expected: [],
            message: "An empty array should flatten to an empty array.",
          },
          {
            type: "call",
            fn: "flatten",
            args: [[1, [2, [3, [4]]], 5]],
            expected: [1, 2, 3, 4, 5],
            message:
              "Values nested several levels deep should all end up in one flat array, in order.",
          },
          {
            type: "call",
            fn: "flatten",
            args: [[[["a"]], "b", []]],
            expected: ["a", "b"],
            message: "Empty inner arrays should add nothing, and text values should be kept.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "recursiveCall", name: "flatten" },
            message: "Solve it with recursion: flatten should call itself for each inner array.",
          },
          {
            type: "structure",
            rule: "lacks",
            construct: { is: "methodCall", name: "flat" },
            message: "Write the flattening yourself instead of using the built-in flat method.",
          },
        ],
        hints: [
          "Go through the items one by one. What should happen to a plain value, and what to an inner array?",
          "A plain value is pushed as it is. An inner array is a smaller version of the same problem: flatten it with a recursive call, then push everything that call returns. See the section on recursion on arrays and [recursion](/reference/recursion).",
          "const result = [];\nfor (const item of items) {\n  if (Array.isArray(item)) {\n    result.push(...________(item));\n  } else {\n    result.push(____);\n  }\n}\nreturn result;",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-choose-explore-unchoose.mdx"),
      example: {
        files: {
          "main.js": js(
            'const letters = ["a", "b", "c"];',
            "const path = [];",
            "const used = [false, false, false];",
            "",
            "function explore() {",
            "  if (path.length === letters.length) {",
            '    console.log(path.join(""));',
            "    return;",
            "  }",
            "  for (let i = 0; i < letters.length; i++) {",
            "    if (!used[i]) {",
            "      used[i] = true; // choose",
            "      path.push(letters[i]);",
            "      explore(); // explore",
            "      path.pop(); // unchoose",
            "      used[i] = false;",
            "    }",
            "  }",
            "}",
            "",
            "explore();",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "take-or-leave",
        type: "predict",
        prompt:
          "A subset is any selection of items, from all of them down to none. Backtracking finds every subset with two choices per item: take it, or leave it out. This program always tries taking first. Type the four lines it prints, in order, then run it to check.",
        mode: "console",
        starter: { "main.js": SUBSETS_PREDICT },
        solution: { "main.js": SUBSETS_PREDICT },
        answer: "xy\nx\ny\n(none)",
        wrongAnswer: "x\ny\nxy\n(none)",
        hints: [
          "Follow the first path all the way down: what is in `path` when `i` first reaches 2?",
          "Each call explores the take branch completely before the leave branch. After `path.pop()` the item is gone again, so the second call explores without it. See the section on choose, explore, unchoose and [backtracking](/reference/backtracking).",
          "xy\n_\n_\n(none)",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "subsets",
        type: "code",
        prompt:
          'Now return the subsets instead of printing them. Finish `explore(i)` inside `subsets(items)` so that it adds every subset to `result` as its own array, in the same order as before: at each item, first take it, then leave it out. `subsets(["a", "b"])` should be `[["a", "b"], ["a"], ["b"], []]`. Remember that `path` keeps changing after you record it.',
        mode: "console",
        starter: {
          "main.js": js(...SUBSETS_HEAD, "    // your code here", ...SUBSETS_TAIL),
        },
        solution: {
          "main.js": js(
            ...SUBSETS_HEAD,
            "    if (i === items.length) {",
            "      result.push([...path]);",
            "      return;",
            "    }",
            "    path.push(items[i]);",
            "    explore(i + 1);",
            "    path.pop();",
            "    explore(i + 1);",
            ...SUBSETS_TAIL,
          ),
        },
        wrongExample: {
          "main.js": js(
            ...SUBSETS_HEAD,
            "    if (i === items.length) {",
            "      result.push(path);",
            "      return;",
            "    }",
            "    path.push(items[i]);",
            "    explore(i + 1);",
            "    path.pop();",
            "    explore(i + 1);",
            ...SUBSETS_TAIL,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "subsets",
            args: [[]],
            expected: [[]],
            message: "An empty list has exactly one subset: the empty one.",
          },
          {
            type: "call",
            fn: "subsets",
            args: [["a"]],
            expected: [["a"], []],
            message:
              "One item should give two subsets, each recorded as its own array: with the item, then without it.",
          },
          {
            type: "call",
            fn: "subsets",
            args: [["a", "b", "c"]],
            expected: [
              ["a", "b", "c"],
              ["a", "b"],
              ["a", "c"],
              ["a"],
              ["b", "c"],
              ["b"],
              ["c"],
              [],
            ],
            message:
              "Three items should give all eight subsets, taking each item before leaving it out.",
          },
        ],
        hints: [
          "This is the predict program again. What changes is what happens when `i` reaches the end.",
          "At the end, record a copy of the path, `[...path]`: the path array itself is emptied again by the unchoose steps, so every recorded entry would end up empty. Then take, explore, unchoose and explore again. See the section on choose, explore, unchoose and [backtracking](/reference/backtracking).",
          "if (i === items.length) {\n  result.push([..._____]);\n  return;\n}\npath.push(items[i]);\nexplore(i + 1);\npath.___();\nexplore(i + 1);",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/06-pruning-and-limits.mdx"),
      example: {
        files: {
          "main.js": js(
            "const n = 4;",
            "const cols = []; // cols[row] is the column of the queen in that row",
            "let tried = 0;",
            "",
            "function safe(col) {",
            "  const row = cols.length;",
            "  for (let r = 0; r < row; r++) {",
            "    const c = cols[r];",
            "    if (c === col || Math.abs(c - col) === row - r) {",
            "      return false;",
            "    }",
            "  }",
            "  return true;",
            "}",
            "",
            "function place() {",
            "  if (cols.length === n) {",
            "    for (const c of cols) {",
            '      console.log(".".repeat(c) + "Q" + ".".repeat(n - c - 1));',
            "    }",
            '    console.log("----");',
            "    return;",
            "  }",
            "  for (let col = 0; col < n; col++) {",
            "    tried++;",
            "    if (safe(col)) {",
            "      cols.push(col); // choose",
            "      place(); // explore",
            "      cols.pop(); // unchoose",
            "    }",
            "  }",
            "}",
            "",
            "place();",
            'console.log("squares tried:", tried);',
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "forgot-to-unchoose",
        type: "fix",
        prompt:
          "`permutations(items)` should return every order of the items, so three letters give 6 arrays. Run it: it finds only one. The function chooses and explores, but one of its two choices is never taken back. Fix it.",
        mode: "console",
        starter: { "main.js": permutations(["        path.pop();"]) },
        solution: {
          "main.js": permutations(["        path.pop();", "        used[i] = false;"]),
        },
        checks: [
          {
            type: "call",
            fn: "permutations",
            args: [["a", "b"]],
            expected: [
              ["a", "b"],
              ["b", "a"],
            ],
            message: "Two letters should give two orders.",
          },
          {
            type: "call",
            fn: "permutations",
            args: [[1, 2, 3]],
            expected: [
              [1, 2, 3],
              [1, 3, 2],
              [2, 1, 3],
              [2, 3, 1],
              [3, 1, 2],
              [3, 2, 1],
            ],
            message: "Three items should give all six orders, starting with each item in turn.",
          },
        ],
        hints: [
          "Compare what happens to `path` and to `used` before and after the recursive call.",
          "Unchoose must undo every part of choose. The item is taken out of `path`, but it stays marked as used, so later branches can never pick it again. See the section on choose, explore, unchoose and [backtracking](/reference/backtracking).",
          "explore();\npath.pop();\nused[i] = _____;",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "teams",
        type: "code",
        prompt:
          'Finish `explore(start)` inside `teams(names, size)` so that it returns every team of exactly `size` names, keeping the names in their original order. `teams(["Ana", "Bo", "Cy"], 2)` is `[["Ana", "Bo"], ["Ana", "Cy"], ["Bo", "Cy"]]`. Prune: once the path is full, record it and stop. Each call should only choose names from position `start` onwards, so no team repeats in a different order.',
        mode: "console",
        starter: {
          "main.js": js(...TEAMS_HEAD, "    // your code here", ...TEAMS_TAIL),
        },
        solution: {
          "main.js": js(...TEAMS_HEAD, ...teamsBody("i + 1"), ...TEAMS_TAIL),
        },
        wrongExample: {
          "main.js": js(...TEAMS_HEAD, ...teamsBody("start + 1"), ...TEAMS_TAIL),
        },
        checks: [
          {
            type: "call",
            fn: "teams",
            args: [["Ana", "Bo", "Cy"], 2],
            expected: [
              ["Ana", "Bo"],
              ["Ana", "Cy"],
              ["Bo", "Cy"],
            ],
            message:
              "Three names in teams of two should give three teams, each name used once per team.",
          },
          {
            type: "call",
            fn: "teams",
            args: [["A", "B", "C", "D"], 3],
            expected: [
              ["A", "B", "C"],
              ["A", "B", "D"],
              ["A", "C", "D"],
              ["B", "C", "D"],
            ],
            message: "Four names in teams of three should give four teams.",
          },
          {
            type: "call",
            fn: "teams",
            args: [["A"], 2],
            expected: [],
            message: "When there are not enough names for one team, the result should be empty.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "recursiveCall", name: "explore" },
            message: "Build the teams by backtracking: explore should call itself.",
          },
        ],
        hints: [
          "This is permutations with two changes: stop at `size` names, and never look back at earlier names.",
          "When the path holds `size` names, push a copy and return. Otherwise loop `i` from `start`, choose `names[i]`, explore from `i + 1` (the position after the name you just chose), then unchoose. See the section on pruning and limits and [pruning](/reference/pruning).",
          "if (path.length === ____) {\n  result.push([...path]);\n  return;\n}\nfor (let i = _____; i < names.length; i++) {\n  path.push(names[i]);\n  explore(_____);\n  path.pop();\n}",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "backtracking-unchoose",
      prompt: "In choose, explore, unchoose, what is the unchoose step for?",
      options: [
        {
          id: "a",
          text: "It puts the path back as it was, so the next option can be tried",
          explanation: "Right. Every call shares one path, so each choice must be taken back.",
        },
        {
          id: "b",
          text: "It stops the recursion",
          explanation:
            "No. The base case stops the recursion; unchoose runs after the explore call returns.",
        },
        {
          id: "c",
          text: "It deletes the answers found so far",
          explanation: "No. Recorded answers stay in the result; only the path changes.",
        },
        {
          id: "d",
          text: "It makes the search faster by skipping options",
          explanation: "No. That is pruning, which happens before a choice is made.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "backtracking-copy",
      prompt: "Why does a backtracking function record `[...path]` instead of `path`?",
      options: [
        {
          id: "a",
          text: "The path array keeps changing, and every recorded entry would be that same array",
          explanation:
            "Right. Without a copy, the result holds the same array many times, and it ends up empty.",
        },
        {
          id: "b",
          text: "Spread syntax sorts the items",
          explanation: "No. `[...path]` copies the items in the same order.",
        },
        {
          id: "c",
          text: "`push` cannot add an array to an array",
          explanation: "No. It can; the problem is which array gets added.",
        },
        {
          id: "d",
          text: "It makes no difference; it is only a style choice",
          explanation: "No. Leaving the copy out is the bug from the subsets exercise.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "backtracking-count",
      prompt: "How many permutations do four different letters have?",
      options: [
        {
          id: "a",
          text: "24",
          explanation: "Right. 4 × 3 × 2 × 1: four choices first, then three, two and one.",
        },
        {
          id: "b",
          text: "16",
          explanation: "No. That is 4 × 4, which would allow a letter to be used twice.",
        },
        {
          id: "c",
          text: "4",
          explanation: "No. Each letter can start, and every start has several orders after it.",
        },
        {
          id: "d",
          text: "10",
          explanation: "No. That is 4 + 3 + 2 + 1; the choices multiply, they do not add.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "backtracking-pruning",
      prompt: "What does pruning do in a backtracking search?",
      options: [
        {
          id: "a",
          text: "It skips a choice that cannot lead to a valid answer, along with every path that would start with it",
          explanation: "Right. One check saves all the work below that choice.",
        },
        {
          id: "b",
          text: "It removes duplicate answers after the search",
          explanation: "No. Pruning happens during the search, before the work is done.",
        },
        {
          id: "c",
          text: "It shortens the code",
          explanation: "No. It usually adds a check; it shortens the search.",
        },
        {
          id: "d",
          text: "It turns the recursion into a loop",
          explanation: "No. The search stays recursive; it just visits fewer paths.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "backtracking-too-slow",
      prompt:
        "A search for every order of 14 items runs until Hoist stops it. What is the most useful next step?",
      options: [
        {
          id: "a",
          text: "Prune paths that cannot work, or test with fewer items first",
          explanation:
            "Right. 14 items have billions of orders; the search has to visit fewer of them.",
        },
        {
          id: "b",
          text: "Add a base case",
          explanation: "No. The search ends correctly; it simply has far too many paths to visit.",
        },
        {
          id: "c",
          text: "Copy the path more often",
          explanation: "No. Copying adds work and does not reduce the number of paths.",
        },
        {
          id: "d",
          text: "Run it again until it finishes",
          explanation: "No. It will be stopped every time; the amount of work is the problem.",
        },
      ],
      correct: ["a"],
    },
  ],
});
