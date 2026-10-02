import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const ROUTE_HEADER = ['const route = ["Depot", "Market", "Library"];', "// Change route below."];

const belt = (take: string, put: string) =>
  js(
    'const belt = ["box", "bag", "crate"];',
    `const moved = belt.${take}();`,
    `belt.${put}(moved);`,
    "console.log(moved, belt);",
  );

const SEATS_HEADER = [
  'const seats = ["A1", "A2", "A3", "A4", "A5"];',
  "// Remove A3 from seats below, and keep what splice gives back in removed.",
];

const SHARED_PREDICT = js(
  "const original = [1, 2, 3];",
  "const alias = original;",
  "const copy = original.slice();",
  "alias.push(4);",
  "copy[0] = 99;",
  "console.log(original);",
  "console.log(copy.length);",
  "console.log(original === alias, original === copy);",
);

const withExtra = (firstLine: string) =>
  js(
    "function withExtra(list, item) {",
    `  ${firstLine}`,
    "  result.push(item);",
    "  return result;",
    "}",
    "",
    'const base = ["flour", "eggs"];',
    'const pancakes = withExtra(base, "milk");',
    "console.log(base);",
    "console.log(pancakes);",
  );

export default defineLesson({
  slug: "changing-arrays",
  track: "arrays-and-objects",
  title: "Adding, removing, changing items",
  summary:
    "Change arrays in place: assign to an index, push and pop at the end, shift and unshift at the start, splice in the middle, and copy with slice when two names must not share one array.",
  minutes: 25,
  access: "pro",
  concepts: ["arrays", "mutation", "array-methods", "copying", "shared-arrays"],
  glossary: ["mutation"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-change-an-item.mdx"),
      example: {
        files: {
          "main.js": js(
            'const lights = ["red", "amber", "green"];',
            'lights[1] = "yellow";',
            "console.log(lights);",
            'const stack = ["plate"];',
            'const newLength = stack.push("bowl", "cup");',
            "console.log(newLength, stack);",
            "const top = stack.pop();",
            "console.log(top, stack);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "bus-route",
        type: "code",
        prompt:
          "The array `route` lists the stops of a bus. Change it in place instead of writing a new array: rename the second stop to `Market Square`, then add `Harbour` to the end with `push`. The last line prints the route.",
        mode: "console",
        starter: { "main.js": js(...ROUTE_HEADER, "", "console.log(route);") },
        solution: {
          "main.js": js(
            ...ROUTE_HEADER,
            'route[1] = "Market Square";',
            'route.push("Harbour");',
            "console.log(route);",
          ),
        },
        wrongExample: {
          "main.js": js(
            ...ROUTE_HEADER,
            'route[2] = "Market Square";',
            'route.push("Harbour");',
            "console.log(route);",
          ),
        },
        checks: [
          {
            type: "value",
            name: "route",
            expected: ["Depot", "Market Square", "Library", "Harbour"],
            message:
              "route should hold four stops: the second one renamed, and the new stop at the end.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "push" },
            message: "Add the new stop with push.",
          },
          {
            type: "output",
            mode: "equals",
            expected: '["Depot", "Market Square", "Library", "Harbour"]',
            message: "The console should show the changed route.",
          },
        ],
        hints: [
          "The second stop is at index 1. Assign to that index, then push the new stop.",
          "`list[i] = value` replaces the item at index `i`, and `push(item)` adds an item to the end. Both change the array in place, which `const` allows. See the section on changing an item and [mutation](/reference/mutation).",
          'route[_] = "Market Square";\nroute.____("Harbour");',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-both-ends-and-the-middle.mdx"),
      example: {
        files: {
          "main.js": js(
            'const queue = ["Ben", "Cleo"];',
            'queue.unshift("Ada");',
            "const next = queue.shift();",
            "console.log(next, queue);",
            "",
            'const seats = ["A1", "A2", "A3", "A4"];',
            "const removed = seats.splice(1, 2);",
            "console.log(removed, seats);",
            'seats.splice(1, 0, "B1");',
            "console.log(seats);",
            "",
            'const letters = ["a", "b", "c", "d"];',
            "console.log(letters.slice(1, 3), letters);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "conveyor-belt",
        type: "blanks",
        prompt:
          'A conveyor belt moves its first item to the back. Fill in the two method names so that the program takes the **first** item off `belt`, keeps it in `moved`, and then adds it to the **end**. It should print `box` and then `["bag", "crate", "box"]` on one line.',
        mode: "console",
        starter: { "main.js": belt("{{take}}", "{{put}}") },
        solution: { "main.js": belt("shift", "push") },
        blanks: [
          { id: "take", answer: "shift" },
          { id: "put", answer: "push" },
        ],
        wrongExample: { "main.js": belt("pop", "unshift") },
        checks: [
          {
            type: "value",
            name: "moved",
            expected: "box",
            message: "moved should hold the item that was first on the belt.",
          },
          {
            type: "value",
            name: "belt",
            expected: ["bag", "crate", "box"],
            message: "belt should end with the moved item at the back.",
          },
        ],
        hints: [
          "One method removes from the front and gives the item back. The other adds to the end.",
          "`shift()` and `unshift()` work at the start of an array; `pop()` and `push()` work at the end. See the section on both ends and the middle and [mutation](/reference/mutation).",
          "const moved = belt.s____();\nbelt.p___(moved);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "cancel-seat",
        type: "code",
        prompt:
          "Seat `A3` has been cancelled. Use `indexOf` to find where it is in `seats`, then use `splice` to remove just that one seat. Keep what `splice` gives back in a variable called `removed`. Do not type the index yourself: the seat might be somewhere else next time.",
        mode: "console",
        starter: { "main.js": js(...SEATS_HEADER, "", "console.log(seats);") },
        solution: {
          "main.js": js(
            ...SEATS_HEADER,
            'const at = seats.indexOf("A3");',
            "const removed = seats.splice(at, 1);",
            "console.log(seats);",
          ),
        },
        wrongExample: {
          "main.js": js(
            ...SEATS_HEADER,
            'const removed = seats.splice(seats.indexOf("A3"));',
            "console.log(seats);",
          ),
        },
        checks: [
          {
            type: "value",
            name: "seats",
            expected: ["A1", "A2", "A4", "A5"],
            message: "seats should still hold every seat except A3, in the same order.",
          },
          {
            type: "value",
            name: "removed",
            expected: ["A3"],
            message:
              "removed should hold what splice gave back: an array with only the cancelled seat.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "methodCall", name: "indexOf" },
            message: "Find the position of the seat with indexOf instead of typing it.",
          },
        ],
        hints: [
          "First find the position, then remove one item at that position.",
          "`indexOf(value)` gives the index of an item. `splice(start, count)` removes `count` items from `start` and returns them in an array. Leave out `count` and it removes everything to the end. See the section on both ends and the middle and [mutation](/reference/mutation).",
          'const at = seats.indexOf("__");\nconst removed = seats.splice(__, _);',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-two-names-one-array.mdx"),
      example: {
        files: {
          "main.js": js(
            'const today = ["tea", "toast"];',
            "const tomorrow = today;",
            'tomorrow.push("eggs");',
            "console.log(today);",
            "const copy = today.slice();",
            "copy.pop();",
            "console.log(today.length, copy.length);",
            "console.log(today === tomorrow, today === copy);",
          ),
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "alias-or-copy",
        type: "predict",
        prompt:
          "One array, a second name for it and a copy. Read the program and type the three lines it prints. For each change, ask which box in memory it touches. Then run it, and try Visualize to watch the arrows.",
        mode: "console",
        starter: { "main.js": SHARED_PREDICT },
        solution: { "main.js": SHARED_PREDICT },
        answer: "[1, 2, 3, 4]\n3\ntrue false",
        wrongAnswer: "[1, 2, 3]\n4\ntrue true",
        hints: [
          "`alias` and `original` point at one array. `copy` is a separate array made by `slice()`.",
          "Pushing through `alias` changes the array that `original` also points at. Changing `copy` touches only the copy. `===` on arrays is true only for the very same array. See the section on two names, one array and [mutation](/reference/mutation).",
          "[1, 2, 3, _]\n_\ntrue _____",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "with-extra",
        type: "fix",
        prompt:
          '`withExtra(list, item)` should return a **new** array with `item` added at the end, and leave `list` as it was. The program should print `["flour", "eggs"]` and then `["flour", "eggs", "milk"]`, but `base` gets the milk too. Fix the first line of the function.',
        mode: "console",
        starter: { "main.js": withExtra("const result = list;") },
        solution: { "main.js": withExtra("const result = list.slice();") },
        checks: [
          {
            type: "value",
            name: "base",
            expected: ["flour", "eggs"],
            message:
              "base should keep its two items: withExtra must not change the array it is given.",
          },
          {
            type: "value",
            name: "pancakes",
            expected: ["flour", "eggs", "milk"],
            message: "pancakes should hold the two items from base plus the extra one.",
          },
          {
            type: "call",
            fn: "withExtra",
            args: [["a"], "b"],
            expected: ["a", "b"],
            message: "withExtra should return the items of the list with the new item at the end.",
          },
        ],
        hints: [
          "Does `const result = list;` make a new array, or a second name for the one that was passed in?",
          "Inside the function, `list` points at the caller's array. Make a copy with `slice()` and push to the copy. See the section on two names, one array and [mutation](/reference/mutation).",
          "const result = list._____();",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "changing-arrays-pop",
      prompt: 'With `const stack = ["a", "b", "c"];`, what does `stack.pop()` give back?',
      options: [
        {
          id: "a",
          text: '`"c"`',
          explanation: "Right. pop removes the last item and returns it.",
        },
        {
          id: "b",
          text: '`["a", "b"]`',
          explanation:
            "No. That is what stack holds afterwards. pop returns only the removed item.",
        },
        {
          id: "c",
          text: "`2`",
          explanation: "No. push returns a length; pop returns the removed item.",
        },
        {
          id: "d",
          text: '`"a"`',
          explanation: "No. That would be shift, which works at the start.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "changing-arrays-const",
      prompt: 'Does `const tags = ["new"]; tags.push("sale");` work?',
      options: [
        {
          id: "a",
          text: "Yes. `const` stops the variable being reassigned, not the array changing inside",
          explanation: "Right. tags still points at the same array, which now has two items.",
        },
        {
          id: "b",
          text: "No. It stops with `TypeError: Assignment to constant variable.`",
          explanation: "No. That error comes from tags = ..., which reassigns the variable.",
        },
        {
          id: "c",
          text: "It runs, but the push is ignored",
          explanation: "No. The push happens. The array grows to two items.",
        },
        {
          id: "d",
          text: "Only if you write `let` instead",
          explanation: "No. let is not needed to change items. It is only needed to reassign.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "changing-arrays-splice",
      prompt:
        'With `const list = ["a", "b", "c", "d"];`, what does `list` hold after `list.splice(1, 2);`?',
      options: [
        {
          id: "a",
          text: '`["a", "d"]`',
          explanation: "Right. Two items are removed, starting at index 1.",
        },
        {
          id: "b",
          text: '`["b", "c"]`',
          explanation:
            "No. Those are the removed items, which splice returns. list keeps the rest.",
        },
        {
          id: "c",
          text: '`["a", "b", "c", "d"]`',
          explanation: "No. That would be slice, which never changes the array. splice does.",
        },
        {
          id: "d",
          text: '`["a"]`',
          explanation: "No. The second argument is how many to remove, not where to stop.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "changing-arrays-alias",
      prompt: "After `const a = [1, 2]; const b = a; b.push(3);`, what is `a`?",
      options: [
        {
          id: "a",
          text: "`[1, 2, 3]`",
          explanation:
            "Right. a and b are two names for one array, so the push shows through both.",
        },
        {
          id: "b",
          text: "`[1, 2]`",
          explanation: "No. const b = a does not copy. Use a.slice() for a separate array.",
        },
        {
          id: "c",
          text: "`[3]`",
          explanation: "No. push adds to the end; it does not replace the items.",
        },
        {
          id: "d",
          text: "It stops with a TypeError",
          explanation: "No. Changing the items of a const array is allowed.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "changing-arrays-slice",
      prompt: "Which call leaves the original array exactly as it was?",
      options: [
        {
          id: "a",
          text: "`list.slice(0, 2)`",
          explanation: "Right. slice copies items into a new array and never changes the original.",
        },
        {
          id: "b",
          text: "`list.splice(0, 2)`",
          explanation: "No. splice removes items from the original.",
        },
        {
          id: "c",
          text: "`list.shift()`",
          explanation: "No. shift removes the first item from the original.",
        },
        {
          id: "d",
          text: '`list.unshift("x")`',
          explanation: "No. unshift adds an item to the start of the original.",
        },
      ],
      correct: ["a"],
    },
  ],
});
