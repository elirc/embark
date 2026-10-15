import { defineLesson, mdx } from "@/lib/content/define";

const stairsTop =
  "const stairs = {\n  from: 1,\n  to: 4,\n  [Symbol.iterator]() {\n    let step = this.from;\n    const last = this.to;\n    return {\n      next() {\n";
const stairsBottom =
  "      },\n    };\n  },\n};\n\nexport const steps = [...stairs];\nconsole.log(steps);\n\n// The checks use these two functions. Leave them as they are.\nexport function stepsBetween(from, to) {\n  return [...{ ...stairs, from, to }];\n}\nexport function firstStep() {\n  return stairs[Symbol.iterator]().next();\n}\n";

const gridTop = 'import { size, setCell } from "hoist/grid";\n\n';
const gridBottom =
  '\nsize(6, 4);\nfor (const cell of cells(6, 4)) {\n  const color = (cell.x + cell.y) % 2 === 0 ? "teal" : "gold";\n  setCell(cell.x, cell.y, color);\n}\n\n// The checks use this function. Leave it as it is.\nexport function listCells(columns, rows) {\n  return [...cells(columns, rows)];\n}\n';

const takeTop =
  "function* naturals() {\n  let n = 1;\n  while (true) {\n    yield n;\n    n += 1;\n  }\n}\n\n";
const takeBottom =
  '\nexport const firstFour = [...take(4, naturals())];\nconsole.log(firstFour.join(", "));\n\n// The checks use this function. Leave it as it is.\nexport function firstOf(count, list) {\n  return [...take(count, list)];\n}\n';

const lettersProgram =
  'function* letters() {\n  console.log("start");\n  yield "a";\n  console.log("after a");\n  yield "b";\n  console.log("end");\n}\n\nconst it = letters();\nconsole.log("made it");\nconsole.log(it.next().value);\nconsole.log(it.next().value);\nconsole.log(it.next().done);\n';

const shiftsTop =
  'function* shifts() {\n  yield "Early";\n  yield "Day";\n  yield "Late";\n}\n\nconst rota = shifts();\nconsole.log(`There are ${[...rota].length} shifts.`);\n';

export default defineLesson({
  slug: "iterators-and-generators",
  track: "modern-javascript",
  title: "Iterators and generators",
  summary:
    "See how for...of really works: the iteration protocol, iterators with next(), your own iterable objects, and generator functions that yield values lazily, even forever.",
  minutes: 30,
  access: "pro",
  concepts: ["iterators", "iterables", "generators", "yield", "lazy-evaluation", "for-of"],
  glossary: [
    "iterable",
    "iterator",
    "protocol",
    "generator",
    "yield",
    "lazy-evaluation",
    "array-from",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-iterables-and-iterators.mdx"),
      example: {
        files: {
          "main.js":
            'const iterator = ["red", "blue"][Symbol.iterator]();\nconsole.log(iterator.next());\nconsole.log(iterator.next());\nconsole.log(iterator.next());\n\nconst countdown = {\n  from: 3,\n  [Symbol.iterator]() {\n    let current = this.from;\n    return {\n      next() {\n        if (current < 1) return { value: undefined, done: true };\n        const value = current;\n        current -= 1;\n        return { value, done: false };\n      },\n    };\n  },\n};\n\nfor (const n of countdown) {\n  console.log(n);\n}\nconsole.log([...countdown]);\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "stairs-iterator",
        type: "code",
        prompt:
          "`stairs` is an iterable object that should count up from `from` to `to`, both included: `[...stairs]` should be `[1, 2, 3, 4]`. Its iterator has an empty `next()` method, so the spread stops with a TypeError. Write the body of `next()`. Return `{ value: step, done: false }` and move `step` on by one while `step` is not past `last`; after that, return an object with `done: true`.",
        mode: "console",
        starter: {
          "main.js": stairsTop + "        // Return { value, done } here.\n" + stairsBottom,
        },
        solution: {
          "main.js":
            stairsTop +
            "        // Return { value, done } here.\n        if (step > last) {\n          return { value: undefined, done: true };\n        }\n        const value = step;\n        step += 1;\n        return { value, done: false };\n" +
            stairsBottom,
        },
        wrongExample: {
          "main.js":
            stairsTop +
            "        if (step >= last) {\n          return { value: undefined, done: true };\n        }\n        const value = step;\n        step += 1;\n        return { value, done: false };\n" +
            stairsBottom,
        },
        checks: [
          {
            type: "value",
            name: "steps",
            expected: [1, 2, 3, 4],
            message: "Spreading stairs should give every number from 1 to 4, both ends included.",
          },
          {
            type: "call",
            fn: "stepsBetween",
            args: [3, 6],
            expected: [3, 4, 5, 6],
            message: "The iterator should use the from and to of the object it belongs to.",
          },
          {
            type: "call",
            fn: "stepsBetween",
            args: [5, 4],
            expected: [],
            message: "When from is already past to, the iterator should be done at once.",
          },
          {
            type: "call",
            fn: "firstStep",
            expected: { value: 1, done: false },
            message:
              "The first call to next() should give the first number with done set to false.",
          },
        ],
        hints: [
          "Each call to `next()` answers one question: is there another step? If so, which one?",
          "`next()` returns `{ value, done }`. While `done` is false, `value` is the next item; the variables outside `next()` remember where you are. See the section on iterables and [iterator](/reference/iterator).",
          "if (step _ last) {\n  return { value: undefined, done: ____ };\n}\nconst value = step;\nstep += _;\nreturn { value, done: _____ };",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-generators.mdx"),
      example: {
        files: {
          "main.js":
            'function* countdown(from) {\n  for (let n = from; n > 0; n -= 1) {\n    yield n;\n  }\n  yield "Lift off!";\n}\n\nconst steps = countdown(3);\nconsole.log(steps.next());\nconsole.log(steps.next().value);\nfor (const step of steps) {\n  console.log(step);\n}\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "evens-generator",
        type: "order",
        prompt:
          "Arrange the lines into a generator function `evens(limit)` that yields every even number from 0 up to `limit`, then a line that prints `0 2 4 6`. One line is not needed.",
        mode: "console",
        lines: [
          "function* evens(limit) {",
          "  for (let n = 0; n <= limit; n += 2) {",
          "    yield n;",
          "  } // end for",
          "} // end evens",
          'console.log([...evens(6)].join(" "));',
          "    return n;",
        ],
        accepted: [
          [0, 1, 2, 3, 4, 5],
          [5, 0, 1, 2, 3, 4],
        ],
        wrongOrder: [0, 1, 6, 3, 4, 5],
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "0 2 4 6",
            message: "The program should print every even number from 0 to 6.",
          },
        ],
        hints: [
          "The generator's loop goes inside the function, and the line that uses it can go at the end.",
          "`yield` hands out a value and keeps the loop going; `return` would end the generator at the first number. See the section on generators and [yield](/reference/yield).",
          'function* evens(limit) {\n  for (let n = 0; n <= limit; n += 2) {\n    _____ n;\n  } // end for\n} // end evens\nconsole.log([...evens(6)].join(" "));',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "grid-cells",
        type: "code",
        prompt:
          "The loop at the bottom colours a 6 by 4 grid like a chessboard, but it needs a generator to walk the cells. Write a generator function `cells(columns, rows)` that yields an object `{ x, y }` for every cell, row by row: all of row 0 from left to right, then all of row 1, and so on.",
        mode: "canvas",
        starter: {
          "main.js":
            gridTop + "// Write the generator function cells(columns, rows) here.\n" + gridBottom,
        },
        solution: {
          "main.js":
            gridTop +
            "// Write the generator function cells(columns, rows) here.\nfunction* cells(columns, rows) {\n  for (let y = 0; y < rows; y += 1) {\n    for (let x = 0; x < columns; x += 1) {\n      yield { x, y };\n    }\n  }\n}\n" +
            gridBottom,
        },
        wrongExample: {
          "main.js":
            gridTop +
            "function* cells(columns, rows) {\n  for (let x = 0; x < columns; x += 1) {\n    for (let y = 0; y < rows; y += 1) {\n      yield { x, y };\n    }\n  }\n}\n" +
            gridBottom,
        },
        checks: [
          {
            type: "helperCalls",
            helper: "hoist/grid",
            predicate: "gridHasPattern",
            args: [["#o#o#o", "o#o#o#", "#o#o#o", "o#o#o#"], { "#": "teal", o: "gold" }],
            message: "Every cell of the 6 by 4 grid should be coloured in a chessboard pattern.",
          },
          {
            type: "call",
            fn: "listCells",
            args: [2, 2],
            expected: [
              { x: 0, y: 0 },
              { x: 1, y: 0 },
              { x: 0, y: 1 },
              { x: 1, y: 1 },
            ],
            message:
              "cells should yield the cells row by row: across the top row first, then the next row.",
          },
          {
            type: "call",
            fn: "listCells",
            args: [3, 1],
            expected: [
              { x: 0, y: 0 },
              { x: 1, y: 0 },
              { x: 2, y: 0 },
            ],
            message: "A grid with one row should give one cell per column.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "yield" },
            message: "Make cells a generator that hands out each cell with yield.",
          },
        ],
        hints: [
          "Row by row means the loop over `y` is the outer loop and the loop over `x` is inside it.",
          "A generator is written with `function*`, and `yield` can sit inside nested loops. See the section on generators and [generator](/reference/generator).",
          "function* cells(columns, rows) {\n  for (let _ = 0; _ < ____; _ += 1) {\n    for (let _ = 0; _ < _______; _ += 1) {\n      _____ { x, y };\n    }\n  }\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "lazy-order",
        type: "predict",
        prompt:
          "The generator and the code that uses it both print. Read the program and type every line it prints, in order. Remember when the body of a generator runs.",
        mode: "console",
        starter: { "main.js": lettersProgram },
        solution: { "main.js": lettersProgram },
        answer: "made it\nstart\na\nafter a\nb\nend\ntrue",
        wrongAnswer: "start\nafter a\nend\nmade it\na\nb\ntrue",
        hints: [
          "Does calling `letters()` run any of its body?",
          "The body runs only when `next()` is called, and only as far as the next `yield`. See the section on generators and [lazy evaluation](/reference/lazy-evaluation).",
          "made it\n_____\na\n_______\nb\n___\n____",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "take-first",
        type: "code",
        prompt:
          "`naturals()` yields 1, 2, 3 and so on forever. Write a generator function `take(count, iterable)` that yields the first `count` items of any iterable and then stops. It must also stop early if the iterable runs out first. If `take` never stops, Hoist's loop guard ends the program after 3 seconds. The program should print `1, 2, 3, 4`.",
        mode: "console",
        starter: {
          "main.js":
            takeTop + "// Write the generator function take(count, iterable) here.\n" + takeBottom,
        },
        solution: {
          "main.js":
            takeTop +
            "// Write the generator function take(count, iterable) here.\nfunction* take(count, iterable) {\n  let taken = 0;\n  for (const item of iterable) {\n    if (taken === count) {\n      return;\n    }\n    yield item;\n    taken += 1;\n  }\n}\n" +
            takeBottom,
        },
        wrongExample: {
          "main.js":
            takeTop +
            "function* take(count, iterable) {\n  let taken = 0;\n  for (const item of iterable) {\n    if (taken > count) {\n      return;\n    }\n    yield item;\n    taken += 1;\n  }\n}\n" +
            takeBottom,
        },
        checks: [
          {
            type: "value",
            name: "firstFour",
            expected: [1, 2, 3, 4],
            message: "take(4, naturals()) should give exactly the first four numbers.",
          },
          {
            type: "call",
            fn: "firstOf",
            args: [2, ["a", "b", "c"]],
            expected: ["a", "b"],
            message: "take should work on any iterable, such as an array.",
          },
          {
            type: "call",
            fn: "firstOf",
            args: [5, ["a", "b"]],
            expected: ["a", "b"],
            message: "When the iterable has fewer items than count, take should give all of them.",
          },
          {
            type: "call",
            fn: "firstOf",
            args: [0, ["a"]],
            expected: [],
            message: "Taking 0 items should give nothing.",
          },
        ],
        hints: [
          "Loop over the iterable with `for...of`, yield each item, and keep a count of how many you have handed out.",
          "`return` inside a generator ends it, so `done` becomes true. Without a stop, an endless iterable keeps the loop going forever. See the section on generators and [lazy evaluation](/reference/lazy-evaluation).",
          "function* take(count, iterable) {\n  let taken = 0;\n  for (const item of iterable) {\n    if (taken === _____) {\n      ______;\n    }\n    _____ item;\n    taken += 1;\n  }\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "shifts-reuse",
        type: "fix",
        prompt:
          "This program should count the shifts and then list them, but the list never appears: only `There are 3 shifts.` is printed. Fix it so it prints the count and then `- Early`, `- Day` and `- Late`, each on its own line.",
        mode: "console",
        starter: {
          "main.js": shiftsTop + "for (const shift of rota) {\n  console.log(`- ${shift}`);\n}\n",
        },
        solution: {
          "main.js":
            shiftsTop + "for (const shift of shifts()) {\n  console.log(`- ${shift}`);\n}\n",
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "There are 3 shifts.\n- Early\n- Day\n- Late",
            message: "The console should show the count, then one line per shift.",
          },
        ],
        hints: [
          "What is left in `rota` after the spread on the line before the loop has read it?",
          "A generator object can be used up only once. Call the generator function again to get a fresh one. See the section on generators and [generator](/reference/generator).",
          "for (const shift of ______()) {\n  console.log(`- ${shift}`);\n}",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "next-result",
      prompt: "What does every call to an iterator's `next()` give back?",
      options: [
        {
          id: "a",
          text: "An object `{ value, done }`",
          explanation: "Right. value is the item and done says whether the sequence has ended.",
        },
        {
          id: "b",
          text: "The next item itself",
          explanation:
            "No. The item is wrapped in an object, so that the end of the sequence can be signalled with done.",
        },
        {
          id: "c",
          text: "`true` or `false`",
          explanation: "No. done is true or false, but it comes together with value.",
        },
        {
          id: "d",
          text: "A new array of the remaining items",
          explanation: "No. An iterator hands out one item per call.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "what-makes-iterable",
      prompt: "What makes an object iterable, so that `for...of` can loop over it?",
      options: [
        {
          id: "a",
          text: "A `[Symbol.iterator]()` method that returns an iterator",
          explanation:
            "Right. for...of calls that method first, then calls next() on what it gives.",
        },
        {
          id: "b",
          text: "A `length` property",
          explanation:
            "No. An object with a length but no iterator method cannot be used in for...of.",
        },
        {
          id: "c",
          text: "Numbered keys 0, 1, 2 and so on",
          explanation: "No. Keys alone are not enough; for...of looks for the iterator method.",
        },
        {
          id: "d",
          text: "Being created with `new`",
          explanation: "No. Any object, however it was made, is iterable once it has the method.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "calling-a-generator",
      prompt:
        '`function* g() { console.log("hi"); yield 1; }` What happens on the line `const it = g();`?',
      options: [
        {
          id: "a",
          text: "Nothing is printed; `it` is a generator object",
          explanation: "Right. The body only starts on the first it.next().",
        },
        {
          id: "b",
          text: "`hi` is printed and `it` is 1",
          explanation: "No. Calling a generator function runs none of its body.",
        },
        {
          id: "c",
          text: "`hi` is printed and `it` is a generator object",
          explanation: "No. hi appears only when next() runs the body up to the yield.",
        },
        {
          id: "d",
          text: "A TypeError, because generators need `new`",
          explanation: "No. You call a generator function like any other function.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "endless-generator",
      prompt: "`naturals()` yields 1, 2, 3 and so on forever. Which line is safe?",
      options: [
        {
          id: "a",
          text: "`for (const n of naturals()) { if (n > 3) break; console.log(n); }`",
          explanation: "Right. The loop stops asking after 3, so the generator stays paused.",
        },
        {
          id: "b",
          text: "`console.log([...naturals()]);`",
          explanation: "No. Spread asks for every item, and there is no last one.",
        },
        {
          id: "c",
          text: "`const all = Array.from(naturals());`",
          explanation: "No. Array.from also reads until done, which never comes.",
        },
        {
          id: "d",
          text: "`const unique = new Set(naturals());`",
          explanation: "No. A Set is filled from every item too.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "reuse-generator",
      prompt:
        "`const nums = take(3, naturals());` After `console.log([...nums]);`, what does a second `console.log([...nums]);` print?",
      options: [
        {
          id: "a",
          text: "`[]`",
          explanation: "Right. The generator object is used up, and a done generator stays done.",
        },
        {
          id: "b",
          text: "`[1, 2, 3]`",
          explanation: "No. That needs a fresh generator: call take(3, naturals()) again.",
        },
        {
          id: "c",
          text: "`[4, 5, 6]`",
          explanation: "No. take returned after three items, so it does not carry on.",
        },
        {
          id: "d",
          text: "A TypeError",
          explanation: "No. Spreading a finished generator is allowed; it simply gives nothing.",
        },
      ],
      correct: ["a"],
    },
  ],
});
