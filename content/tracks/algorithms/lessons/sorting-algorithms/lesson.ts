import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

/** The grid scaffold shared by the visual examples: one row of coloured cells per pass. */
const GRID = [
  'import { size, setCell } from "hoist/grid";',
  "",
  "// Colours for the values 1 to 5, from light (small) to dark (large).",
  'const COLORS = ["white", "#fde68a", "#fbbf24", "#f97316", "#dc2626", "#7f1d1d"];',
  "",
  "function drawRow(row, items) {",
  "  for (let x = 0; x < items.length; x++) {",
  "    setCell(x, row, COLORS[items[x]]);",
  "  }",
  "}",
  "",
];

const LEGEND = { "1": "#fde68a", "2": "#fbbf24", "3": "#f97316", "4": "#dc2626", "5": "#7f1d1d" };

const BUBBLE_PREDICT = js(
  "const items = [3, 5, 1, 4, 2];",
  "",
  "for (let pass = 1; pass <= 2; pass++) {",
  "  for (let i = 0; i < items.length - pass; i++) {",
  "    if (items[i] > items[i + 1]) {",
  "      [items[i], items[i + 1]] = [items[i + 1], items[i]];",
  "    }",
  "  }",
  '  console.log(items.join(" "));',
  "}",
);

const SELECTION_HEAD = [...GRID, "function selectionSort(items) {", "  drawRow(0, items);"];
const SELECTION_TAIL = [
  "  return items;",
  "}",
  "",
  "size(5, 6);",
  "selectionSort([4, 2, 5, 1, 3]);",
];
const selectionBody = (innerEnd: string) => [
  "  for (let i = 0; i < items.length - 1; i++) {",
  "    let smallest = i;",
  `    for (let j = i + 1; j < ${innerEnd}; j++) {`,
  "      if (items[j] < items[smallest]) {",
  "        smallest = j;",
  "      }",
  "    }",
  "    [items[i], items[smallest]] = [items[smallest], items[i]];",
  "    drawRow(i + 1, items);",
  "  }",
];

const byAge = (compare: string, place: string) =>
  js(
    "function sortByAge(people) {",
    "  for (let i = 1; i < people.length; i++) {",
    "    const current = people[i];",
    "    let j = i - 1;",
    `    while (j >= 0 && ${compare}) {`,
    "      people[j + 1] = people[j];",
    "      j--;",
    "    }",
    `    people[${place}] = current;`,
    "  }",
    "  return people;",
    "}",
    "",
    "const people = [",
    '  { name: "Ines", age: 31 },',
    '  { name: "Tom", age: 25 },',
    '  { name: "Ravi", age: 31 },',
    '  { name: "Mia", age: 25 },',
    "];",
    'console.log(sortByAge(people).map((person) => person.name).join(" "));',
  );

const MERGE_USE = ["", 'console.log(merge([1, 4, 9], [2, 3, 10]).join(" "));'];

const MERGE = [
  "function merge(left, right) {",
  "  const result = [];",
  "  let i = 0;",
  "  let j = 0;",
  "  while (i < left.length && j < right.length) {",
  "    if (left[i] <= right[j]) {",
  "      result.push(left[i]);",
  "      i++;",
  "    } else {",
  "      result.push(right[j]);",
  "      j++;",
  "    }",
  "  }",
];

const mergeSort = (stop: string) =>
  js(
    ...MERGE,
    "  return [...result, ...left.slice(i), ...right.slice(j)];",
    "}",
    "",
    "function mergeSort(items) {",
    `  if (${stop}) {`,
    "    return items;",
    "  }",
    "  const mid = Math.floor(items.length / 2);",
    "  return merge(mergeSort(items.slice(0, mid)), mergeSort(items.slice(mid)));",
    "}",
    "",
    'console.log(mergeSort([5, 2, 4, 1, 3]).join(" "));',
  );

const LACKS_SORT = {
  type: "structure",
  rule: "lacks",
  construct: { is: "methodCall", name: "sort" },
  message: "Do the sorting yourself, without the built-in sort method.",
} as const;

export default defineLesson({
  slug: "sorting-algorithms",
  track: "algorithms",
  title: "Sorting algorithms",
  summary:
    "Sort by hand with bubble, selection and insertion sort, count their steps, see what stability means, and meet the faster merge sort and quicksort behind the built-in sort.",
  minutes: 30,
  access: "pro",
  concepts: [
    "sorting",
    "bubble-sort",
    "selection-sort",
    "insertion-sort",
    "merge-sort",
    "quicksort",
    "stability",
    "grid",
  ],
  glossary: [
    "bubble-sort",
    "selection-sort",
    "insertion-sort",
    "stable-sort",
    "merge-sort",
    "quicksort",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-bubble-sort.mdx"),
      example: {
        files: {
          "main.js": js(
            ...GRID,
            "size(5, 5);",
            "const items = [5, 1, 4, 2, 3];",
            "drawRow(0, items);",
            "let comparisons = 0;",
            "",
            "for (let pass = 1; pass < items.length; pass++) {",
            "  for (let i = 0; i < items.length - pass; i++) {",
            "    comparisons++;",
            "    if (items[i] > items[i + 1]) {",
            "      [items[i], items[i + 1]] = [items[i + 1], items[i]];",
            "    }",
            "  }",
            "  drawRow(pass, items);",
            "}",
            'console.log(items.join(" "), "after", comparisons, "comparisons");',
          ),
        },
        mode: "canvas",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "two-passes",
        type: "predict",
        prompt:
          "This bubble sort stops after two passes and prints the array after each one. Work through the swaps by hand and type the two lines it prints. Then run it to check.",
        mode: "console",
        starter: { "main.js": BUBBLE_PREDICT },
        solution: { "main.js": BUBBLE_PREDICT },
        answer: "3 1 4 2 5\n1 3 2 4 5",
        wrongAnswer: "1 3 5 4 2\n1 2 3 5 4",
        hints: [
          "Compare 3 and 5 first, then 5 and 1, and so on. Write the array down after every swap.",
          "Bubble sort carries the largest item to the end in pass 1; the smallest item moves only one place left per pass. Pass 2 stops one comparison earlier. See the section on bubble sort and [bubble sort](/reference/bubble-sort).",
          "3 1 4 _ 5\n1 _ _ 4 5",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "selection-sort",
        type: "code",
        prompt:
          "**[Selection sort](/reference/selection-sort)** works the other way round: in pass `i`, find the smallest item from position `i` to the end and swap it into position `i`. Write it in `selectionSort(items)`, which sorts the array in place and returns it. After each pass `i`, call `drawRow(i + 1, items)` so the grid shows every pass below the starting row.",
        mode: "canvas",
        starter: {
          "main.js": js(...SELECTION_HEAD, "  // your code here", ...SELECTION_TAIL),
        },
        solution: {
          "main.js": js(...SELECTION_HEAD, ...selectionBody("items.length"), ...SELECTION_TAIL),
        },
        wrongExample: {
          "main.js": js(...SELECTION_HEAD, ...selectionBody("items.length - 1"), ...SELECTION_TAIL),
        },
        checks: [
          {
            type: "call",
            fn: "selectionSort",
            args: [[3, 1, 2]],
            expected: [1, 2, 3],
            message: "selectionSort should return the array sorted from smallest to largest.",
          },
          {
            type: "call",
            fn: "selectionSort",
            args: [[2, 5, 2, 1]],
            expected: [1, 2, 2, 5],
            message: "Repeated values should all be kept and end up next to each other.",
          },
          {
            type: "call",
            fn: "selectionSort",
            args: [[]],
            expected: [],
            message: "An empty array should come back empty, without an error.",
          },
          {
            type: "helperCalls",
            helper: "hoist/grid",
            predicate: "gridHasPattern",
            args: [["42513", "12543", "12543", "12345", "12345"], LEGEND],
            message:
              "The grid should show the starting row, then one row after each pass, with the smallest remaining value swapped into place each time.",
          },
          LACKS_SORT,
        ],
        hints: [
          "You need two loops: the outer one for the position to fill, the inner one to search the rest of the array for the smallest item.",
          "Keep the index of the smallest item seen so far. The search starts at `i + 1` and must reach the very last index. After the search, swap the two items with destructuring and draw the row. See the section on bubble sort and [selection sort](/reference/selection-sort).",
          "for (let i = 0; i < items.length - 1; i++) {\n  let smallest = i;\n  for (let j = i + 1; j < ____________; j++) {\n    if (items[j] < items[smallest]) {\n      smallest = _;\n    }\n  }\n  [items[i], items[smallest]] = [items[smallest], items[i]];\n  drawRow(_____, items);\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/04-insertion-sort.mdx"),
      example: {
        files: {
          "main.js": js(
            "let comparisons = 0;",
            "",
            "function isBigger(a, b) {",
            "  comparisons++;",
            "  return a > b;",
            "}",
            "",
            "function insertionSort(items) {",
            "  for (let i = 1; i < items.length; i++) {",
            "    const current = items[i];",
            "    let j = i - 1;",
            "    while (j >= 0 && isBigger(items[j], current)) {",
            "      items[j + 1] = items[j];",
            "      j--;",
            "    }",
            "    items[j + 1] = current;",
            "  }",
            "  return items;",
            "}",
            "",
            "insertionSort([1, 2, 3, 4, 5, 6, 7, 8]);",
            'console.log("already sorted:", comparisons, "comparisons");',
            "comparisons = 0;",
            "insertionSort([8, 7, 6, 5, 4, 3, 2, 1]);",
            'console.log("reverse order:", comparisons, "comparisons");',
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "stable-by-age",
        type: "blanks",
        prompt:
          "`sortByAge(people)` is an insertion sort for objects. Fill in the comparison that decides when to keep shifting, and the index where `current` lands. The sort must be stable: the program should print `Tom Mia Ines Ravi`, with people of the same age in their original order.",
        mode: "console",
        starter: { "main.js": byAge("{{compare}}", "{{place}}") },
        solution: { "main.js": byAge("people[j].age > current.age", "j + 1") },
        blanks: [
          {
            id: "compare",
            answer: "people[j].age > current.age",
            accept: ["current.age < people[j].age"],
          },
          { id: "place", answer: "j + 1" },
        ],
        wrongExample: { "main.js": byAge("people[j].age >= current.age", "j + 1") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Tom Mia Ines Ravi",
            message:
              "The names should be sorted by age, youngest first, and people of the same age should stay in their original order.",
          },
          {
            type: "call",
            fn: "sortByAge",
            args: [
              [
                { name: "A", age: 9 },
                { name: "B", age: 3 },
                { name: "C", age: 9 },
                { name: "D", age: 3 },
                { name: "E", age: 1 },
              ],
            ],
            expected: [
              { name: "E", age: 1 },
              { name: "B", age: 3 },
              { name: "D", age: 3 },
              { name: "A", age: 9 },
              { name: "C", age: 9 },
            ],
            message: "The sort should be stable for any list: equal ages keep their order.",
          },
          LACKS_SORT,
        ],
        hints: [
          "The loop should keep shifting while the person to the left is older than `current`. What about someone of the same age?",
          "Shift only when the age on the left is strictly bigger, `>`. With `>=`, people of the same age jump past each other and the sort is no longer stable. When the loop stops, `j` is just left of the gap. See the section on insertion sort and [stable sort](/reference/stable-sort).",
          "while (j >= 0 && people[j].age _ current.age) {\n  ...\n}\npeople[j _ 1] = current;",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/06-divide-and-conquer.mdx"),
      example: {
        files: {
          "main.js": js(
            "function quickSort(items) {",
            "  if (items.length <= 1) {",
            "    return items;",
            "  }",
            "  const [pivot, ...rest] = items;",
            "  const smaller = rest.filter((x) => x < pivot);",
            "  const notSmaller = rest.filter((x) => x >= pivot);",
            "  return [...quickSort(smaller), pivot, ...quickSort(notSmaller)];",
            "}",
            "",
            'console.log(quickSort([38, 27, 43, 3, 9, 27, 10]).join(" "));',
            "",
            "// In real code: the built-in sort with a compare function.",
            'console.log([38, 27, 43, 3, 9, 27, 10].sort((a, b) => a - b).join(" "));',
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "merge",
        type: "code",
        prompt:
          "Write `merge(left, right)`, the heart of merge sort. Both arrays are already sorted, smallest first. Return one sorted array of all their items: compare the two front items, take the smaller, and move on in that array. When one array runs out, add the rest of the other. On a tie, take from `left`.",
        mode: "console",
        starter: {
          "main.js": js("function merge(left, right) {", "  // your code here", "}", ...MERGE_USE),
        },
        solution: {
          "main.js": js(
            ...MERGE,
            "  return [...result, ...left.slice(i), ...right.slice(j)];",
            "}",
            ...MERGE_USE,
          ),
        },
        wrongExample: {
          "main.js": js(...MERGE, "  return result;", "}", ...MERGE_USE),
        },
        checks: [
          {
            type: "call",
            fn: "merge",
            args: [
              [1, 4, 9],
              [2, 3, 10],
            ],
            expected: [1, 2, 3, 4, 9, 10],
            message: "Merging two sorted arrays should give every item, in order.",
          },
          {
            type: "call",
            fn: "merge",
            args: [[], [1, 2]],
            expected: [1, 2],
            message: "When one array is empty, the result should be the other array's items.",
          },
          {
            type: "call",
            fn: "merge",
            args: [[1, 3, 5, 7], [2]],
            expected: [1, 2, 3, 5, 7],
            message: "Items left over when the other array runs out should go on the end.",
          },
          {
            type: "call",
            fn: "merge",
            args: [
              [2, 2],
              [1, 2],
            ],
            expected: [1, 2, 2, 2],
            message: "Repeated values should all be kept.",
          },
          LACKS_SORT,
        ],
        hints: [
          "Keep one index for each array. Each step pushes exactly one item and moves exactly one index.",
          "Loop while both arrays still have items, pushing the smaller front item. After the loop, one array has items left: they are already sorted, so add them to the end, for example with `slice` and spread. See the section on divide and conquer and [merge sort](/reference/merge-sort).",
          "while (i < left.length && j < right.length) {\n  if (left[i] <= right[j]) {\n    result.push(left[i]);\n    i++;\n  } else {\n    ...\n  }\n}\nreturn [...result, ...left.slice(_), ...right.slice(_)];",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "merge-sort-base-case",
        type: "fix",
        prompt:
          "This merge sort uses a working `merge`. Run it: it stops with `RangeError: Maximum call stack size exceeded`. Work out which array keeps being split without getting smaller, and fix the base case.",
        mode: "console",
        starter: { "main.js": mergeSort("items.length === 0") },
        solution: { "main.js": mergeSort("items.length <= 1") },
        checks: [
          {
            type: "call",
            fn: "mergeSort",
            args: [[5, 2, 4, 1, 3]],
            expected: [1, 2, 3, 4, 5],
            message: "mergeSort should sort the five numbers.",
          },
          {
            type: "call",
            fn: "mergeSort",
            args: [[7]],
            expected: [7],
            message: "An array of one item is already sorted and should come straight back.",
          },
          {
            type: "call",
            fn: "mergeSort",
            args: [[]],
            expected: [],
            message: "An empty array should come back empty.",
          },
          {
            type: "call",
            fn: "mergeSort",
            args: [[3, 1, 3, 2]],
            expected: [1, 2, 3, 3],
            message: "Repeated values should all be kept.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "recursiveCall", name: "mergeSort" },
            message: "Keep the recursion: mergeSort should still sort each half by calling itself.",
          },
        ],
        hints: [
          "Split `[7]` by hand: what are `items.slice(0, mid)` and `items.slice(mid)` when there is one item?",
          "A one-item array splits into an empty half and the same one-item array, so that call repeats forever. The base case must catch every array that is already sorted. See the section on divide and conquer and [stack overflow](/reference/stack-overflow).",
          "if (items.length <= _) {\n  return items;\n}",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "sorting-first-pass",
      prompt:
        "After the first pass of bubble sort, which item is certain to be in its final place?",
      options: [
        {
          id: "a",
          text: "The largest item, at the end",
          explanation: "Right. Every comparison carries it one place further right.",
        },
        {
          id: "b",
          text: "The smallest item, at the start",
          explanation: "No. The smallest item moves only one place left per pass.",
        },
        {
          id: "c",
          text: "The middle item",
          explanation: "No. Nothing in the middle is settled after one pass.",
        },
        {
          id: "d",
          text: "None of them",
          explanation:
            "No. One item is always settled per pass, which is why each pass can be shorter.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "sorting-insertion-best",
      prompt: "Which input does insertion sort handle with the fewest comparisons?",
      options: [
        {
          id: "a",
          text: "An array that is already sorted",
          explanation: "Right. Every item is already in place, so each one needs one comparison.",
        },
        {
          id: "b",
          text: "An array in reverse order",
          explanation: "No. That is the worst case: every item slides all the way to the front.",
        },
        {
          id: "c",
          text: "A shuffled array",
          explanation: "No. Items in a shuffled array slide about halfway on average.",
        },
        {
          id: "d",
          text: "The input makes no difference",
          explanation: "No. The example counted 7 comparisons for one input and 28 for another.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "sorting-stable",
      prompt: "What does it mean that a sort is stable?",
      options: [
        {
          id: "a",
          text: "Items that compare as equal keep the order they had before sorting",
          explanation: "Right. Two people of the same age stay in their original order.",
        },
        {
          id: "b",
          text: "It never throws an error",
          explanation: "No. Stability is about the order of equal items.",
        },
        {
          id: "c",
          text: "It always takes the same time",
          explanation: "No. A stable sort can still be faster on some inputs than on others.",
        },
        {
          id: "d",
          text: "It does not change the original array",
          explanation: "No. That is about copying; a stable sort may still work in place.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "sorting-quadratic",
      prompt:
        "Bubble sort needs about 500,000 comparisons for 1,000 items. About how many does it need for 2,000 items?",
      options: [
        {
          id: "a",
          text: "About 2,000,000, four times as many",
          explanation: "Right. The work grows with n × n, so doubling n multiplies it by four.",
        },
        {
          id: "b",
          text: "About 1,000,000, twice as many",
          explanation: "No. That would be linear growth; bubble sort is quadratic.",
        },
        {
          id: "c",
          text: "About 500,000, the same",
          explanation: "No. More items always mean more comparisons.",
        },
        {
          id: "d",
          text: "About 22,000",
          explanation: "No. That is the size of n × log₂ n, the speed of merge sort.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "sorting-real-code",
      prompt: "In everyday code, how should you sort an array of numbers from smallest to largest?",
      options: [
        {
          id: "a",
          text: "`numbers.sort((a, b) => a - b)`",
          explanation:
            "Right. The built-in sort is fast and stable; the compare function makes it numeric.",
        },
        {
          id: "b",
          text: "Write a bubble sort",
          explanation: "No. It works, but it is slow for large arrays and easy to get wrong.",
        },
        {
          id: "c",
          text: "`numbers.sort()` with no compare function",
          explanation: "No. Without one, numbers are compared as text, so 10 comes before 9.",
        },
        {
          id: "d",
          text: "Write a quicksort",
          explanation: "No. Learn it, but the built-in sort is already fast and guaranteed stable.",
        },
      ],
      correct: ["a"],
    },
  ],
});
