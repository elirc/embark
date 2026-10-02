import { defineProject, files, mdx } from "@/lib/content/define";

/** Every practice step keeps the title comment, the import and the bill locked. */
const bill = [{ file: "main.js", fromLine: 1, toLine: 11 }];

/** A hoist/card check: the last card shows these fields (other fields are ignored). */
const cardShows = (fields: Record<string, unknown>, message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/card" as const,
  predicate: "cardShows",
  args: [fields],
  message,
});

/** A call check: calling `fn` with `args` returns `expected`. */
const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  tolerance: 1e-9,
  message,
});

export default defineProject({
  slug: "bill-splitter",
  track: "functions",
  title: "Bill splitter",
  pitch:
    "Four friends share a dinner bill, and your code works out what each of them pays. Instead of one long sum, you will write small functions that each do one job: add up the food, add tax, add a tip, share the total and write an amount as money. Then you will compose them into a single function with a default tip, and call it in a loop to print a table of choices. Every function you write fills in another row of the bill card.",
  minutes: 150,
  access: "free",
  concepts: [
    "functions",
    "function-declarations",
    "parameters",
    "return-values",
    "function-composition",
    "default-parameters",
    "for-loops",
  ],
  prerequisites: [
    "functions/declaring-and-calling",
    "functions/parameters-and-return",
    "functions/scope",
    "functions/default-and-rest-parameters",
    "decisions-and-loops/for-loops",
    "first-steps/numbers",
  ],
  mode: "canvas",
  helpers: ["hoist/card"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a dinner bill that your functions share out fairly.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Declaring functions, parameters, return values, composing and default parameters.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished bill splitter and see how its functions fit together.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "canvas" },
    },
    {
      id: "your-first-function",
      title: "Your first function",
      summary: "Declare a function with a body and a return value, then call it.",
      kind: "concept",
      body: mdx("steps/04-your-first-function.mdx"),
      example: {
        files: {
          "main.js":
            'import { render } from "hoist/card";\n\nconst apples = 3;\nconst pears = 5;\n\nfunction fruitCount() {\n  return apples + pears;\n}\n\nconsole.log(fruitCount());\nconsole.log(fruitCount() * 2);\n\nrender({ title: "Fruit bowl", pieces: fruitCount() });\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "the-subtotal",
      title: "The subtotal",
      summary: "Write a function that adds up the food, and show it on the card.",
      kind: "practice",
      body: mdx("steps/05-the-subtotal.mdx"),
      readOnly: bill,
      tasks: [
        {
          id: "declare-subtotal",
          text: "Declare a function `subtotal()` that returns the four dish prices added up, and set `food` to the result of calling it.",
          checks: [
            call(
              "subtotal",
              [],
              32,
              "`subtotal()` should return the prices of the four dishes added together.",
            ),
            {
              type: "noHardcode",
              name: "food",
              mustDeriveFrom: ["noodles", "tea"],
              message:
                "`food` should come from calling `subtotal()`, which adds up the dish prices, rather than a number you typed.",
            },
            cardShows(
              { food: 32 },
              "The food row on the card should show the subtotal as a number.",
            ),
          ],
          hints: [
            "You need two changes: a new function under the functions comment, and a new right-hand side for `food`.",
            "A [function declaration](/reference/function-declaration) is `function name() { ... }`, and `return` hands the answer back to the caller. See the Your first function step.",
            "function subtotal() {\n  return _______ + _________ + ______ + ___;\n}\n\nconst food = ________();",
          ],
        },
      ],
      filesAfter: files("after/the-subtotal"),
    },
    {
      id: "parameters-and-return",
      title: "Parameters and return",
      summary: "Give a function inputs, and hand its answer back with return.",
      kind: "concept",
      body: mdx("steps/06-parameters-and-return.mdx"),
      example: {
        files: {
          "main.js":
            'const postage = 3;\n\nfunction withPostage(price) {\n  return price + postage;\n}\n\nconsole.log(withPostage(10));\nconsole.log(withPostage(25));\n\nfunction shout(word) {\n  console.log(word.toUpperCase());\n}\n\nconst result = shout("hello");\nconsole.log(result);\n',
        },
        mode: "console",
      },
    },
    {
      id: "tax-and-tip",
      title: "Tax and tip",
      summary: "Write addTax and addTip, each with parameters, and fill in two more rows.",
      kind: "practice",
      body: mdx("steps/07-tax-and-tip.mdx"),
      readOnly: bill,
      tasks: [
        {
          id: "add-tax",
          text: "Write `addTax(amount)` that returns `amount` plus `taxPercent` percent of it, and set `withTax` to `addTax(food)`.",
          checks: [
            call("addTax", [50], 55, "`addTax(50)` should return 50 plus 10 percent of 50."),
            call(
              "addTax",
              [200],
              220,
              "`addTax` should work for any amount, such as 200, not only for this bill.",
            ),
            {
              type: "noHardcode",
              name: "withTax",
              mustDeriveFrom: ["taxPercent"],
              message:
                "Read the rate from `taxPercent` inside `addTax`, so the card follows if the tax rate changes.",
            },
            {
              type: "noHardcode",
              name: "withTax",
              mustDeriveFrom: ["noodles"],
              message: "`withTax` should be worked out from `food`, not from a number you typed.",
            },
            cardShows(
              { withTax: 35.2 },
              "The with tax row should show the food plus 10 percent tax.",
            ),
          ],
          hints: [
            "A percent of an amount is the amount times the percent, divided by 100. Add that to the amount.",
            "`amount` is a [parameter](/reference/parameter): it holds whatever [argument](/reference/argument) the caller passes. The function can also read `taxPercent`, which is declared at the top of the file. See the Parameters and return step.",
            "function addTax(amount) {\n  return ______ + (______ * __________) / 100;\n}\n\nconst withTax = addTax(____);",
          ],
        },
        {
          id: "add-tip",
          text: "Write `addTip(amount, percent)` that returns `amount` plus `percent` percent of it, and set `withTip` to `withTax` with a 15 percent tip.",
          checks: [
            call(
              "addTip",
              [100, 20],
              120,
              "`addTip(100, 20)` should return 100 plus a 20 percent tip.",
            ),
            call(
              "addTip",
              [40, 15],
              46,
              "`addTip` should use its second argument as the percent: a 15 percent tip on 40 is 6.",
            ),
            {
              type: "noHardcode",
              name: "withTip",
              mustDeriveFrom: ["noodles"],
              message:
                "`withTip` should be worked out from `withTax`, not from a number you typed.",
            },
            cardShows(
              { withTip: 40.48 },
              "The with tip row should show the amount with tax plus a 15 percent tip.",
            ),
          ],
          hints: [
            "It is the same sum as `addTax`, with `percent` in place of `taxPercent`.",
            "The arguments fill the parameters in order, so in `addTip(withTax, 15)` the first parameter holds `withTax` and the second holds 15. A function can have as many [parameters](/reference/parameter) as it needs, separated by commas.",
            "function addTip(amount, percent) {\n  return ______ + (______ * _______) / 100;\n}\n\nconst withTip = addTip(_______, __);",
          ],
        },
      ],
      filesAfter: files("after/tax-and-tip"),
    },
    {
      id: "one-job-each",
      title: "One job each",
      summary:
        "Why small functions help, how results pass from one to the next, and long decimals.",
      kind: "concept",
      body: mdx("steps/08-one-job-each.mdx"),
      example: {
        files: {
          "main.js":
            "function addPostage(price) {\n  return price + 3;\n}\n\nfunction splitCost(total, people) {\n  return total / people;\n}\n\nconst book = 18;\nconst posted = addPostage(book);\nconst each = splitCost(posted, 3);\nconsole.log(posted, each);\n\nconsole.log(0.1 + 0.2);\nconsole.log(splitCost(10, 3));\n",
        },
        mode: "console",
      },
    },
    {
      id: "split-the-bill",
      title: "Split the bill",
      summary: "Share the total between the people at the table.",
      kind: "practice",
      body: mdx("steps/09-split-the-bill.mdx"),
      readOnly: bill,
      tasks: [
        {
          id: "split-between",
          text: "Write `splitBetween(total, count)` that returns `total` shared equally between `count` people, and set `each` to `withTip` shared between `people`.",
          checks: [
            call(
              "splitBetween",
              [90, 4],
              22.5,
              "`splitBetween(90, 4)` should share 90 between 4 people.",
            ),
            call(
              "splitBetween",
              [10, 2],
              5,
              "`splitBetween` should divide its first argument by its second, whatever they are.",
            ),
            {
              type: "noHardcode",
              name: "each",
              mustDeriveFrom: ["people"],
              message: "Share the bill between `people`, so the card follows if the table grows.",
            },
            cardShows({ each: 10.12 }, "The each row should show what one person pays."),
          ],
          hints: [
            "Sharing equally is one division.",
            "Give the function two [parameters](/reference/parameter) and [return](/reference/return-value) the first divided by the second. Pass `withTip` and `people` as the arguments, in that order.",
            "function splitBetween(total, count) {\n  return _____ / _____;\n}\n\nconst each = splitBetween(_______, ______);",
          ],
        },
      ],
      filesAfter: files("after/split-the-bill"),
    },
    {
      id: "functions-that-return-text",
      title: "Functions that return text",
      summary: "Round with toFixed inside a function that turns numbers into readable text.",
      kind: "concept",
      body: mdx("steps/10-functions-that-return-text.mdx"),
      example: {
        files: {
          "main.js":
            'console.log((7.5).toFixed(2));\nconsole.log((3.14159).toFixed(2));\n\nfunction formatWeight(grams) {\n  return (grams / 1000).toFixed(1) + " kg";\n}\n\nconsole.log(formatWeight(1250));\nconsole.log(formatWeight(800));\n\nconsole.log("$10" + 5);\n',
        },
        mode: "console",
      },
    },
    {
      id: "tidy-money",
      title: "Tidy money",
      summary: "Write formatMoney and use it on every money row of the card.",
      kind: "practice",
      body: mdx("steps/11-tidy-money.mdx"),
      readOnly: bill,
      tasks: [
        {
          id: "format-money",
          text: "Write `formatMoney(amount)` that returns a dollar sign followed by `amount` with two decimal places, and show `formatMoney(each)` in the each row.",
          checks: [
            call(
              "formatMoney",
              [7.5],
              "$7.50",
              "`formatMoney(7.5)` should return the amount as text with a dollar sign and two decimal places.",
            ),
            call(
              "formatMoney",
              [3.14159],
              "$3.14",
              "`formatMoney` should round to two decimal places.",
            ),
            call(
              "formatMoney",
              [12],
              "$12.00",
              "`formatMoney` should keep two decimal places even for a whole number.",
            ),
            cardShows({ each: "$10.12" }, "The each row should show the share formatted as money."),
          ],
          hints: [
            "The answer is text: a dollar sign joined to the rounded amount.",
            "`toFixed(2)` rounds a number to two decimal places and gives back a [string](/reference/string). Join the dollar sign to it with `+`. See the Functions that return text step.",
            'function formatMoney(amount) {\n  return "_" + ______.toFixed(_);\n}\n\nconst eachRow = ___________(each);',
          ],
        },
        {
          id: "format-every-row",
          text: "Use `formatMoney` for the food, with tax and with tip rows as well.",
          checks: [
            cardShows(
              { food: "$32.00", withTax: "$35.20", withTip: "$40.48" },
              "The food, with tax and with tip rows should all be formatted as money.",
            ),
            cardShows({ people: 4 }, "The people row should still show the number of people."),
          ],
          hints: [
            "Change the three row lines above `eachRow` the same way.",
            "Call the [function](/reference/function) on the amount in each row line. Keep the amount lines as numbers, because later lines still do sums with them.",
            "const foodRow = formatMoney(____);\nconst withTaxRow = formatMoney(_______);\nconst withTipRow = formatMoney(_______);",
          ],
        },
      ],
      filesAfter: files("after/tidy-money"),
    },
    {
      id: "composing-functions",
      title: "Composing functions",
      summary: "Pass one call straight into another, and name a whole chain as a function.",
      kind: "concept",
      body: mdx("steps/12-composing-functions.mdx"),
      example: {
        files: {
          "main.js":
            "function addPostage(price) {\n  return price + 3;\n}\n\nfunction formatPrice(amount) {\n  return amount.toFixed(2);\n}\n\nconst price = 18;\nconsole.log(formatPrice(addPostage(price)));\n\nfunction priceTag(price) {\n  const posted = addPostage(price);\n  return formatPrice(posted);\n}\n\nconsole.log(priceTag(18));\nconsole.log(priceTag(5));\n",
        },
        mode: "console",
      },
    },
    {
      id: "share-for",
      title: "One call for each share",
      summary: "Compose every function into shareFor and use it for the big tip row.",
      kind: "practice",
      body: mdx("steps/13-share-for.mdx"),
      readOnly: bill,
      tasks: [
        {
          id: "compose-share-for",
          text: "Write `shareFor(count, percent)` that returns what each of `count` people pays with a `percent` tip, formatted as money, and set `bigTipRow` to `shareFor(people, 20)`.",
          checks: [
            call(
              "shareFor",
              [4, 20],
              "$10.56",
              "`shareFor(4, 20)` should return what each of 4 people pays with a 20 percent tip, formatted as money.",
            ),
            call(
              "shareFor",
              [2, 10],
              "$19.36",
              "`shareFor` should use both of its arguments: 2 people with a 10 percent tip pay more each than 4 people do.",
            ),
            cardShows(
              { eachWithBigTip: "$10.56" },
              "The last row should show each share with a 20 percent tip.",
            ),
          ],
          hints: [
            "Follow the same order as your amount lines: subtotal, tax, tip, split, then format.",
            "Read a composed call from the inside out: the innermost call runs first, and its [return value](/reference/return-value) becomes the next call's argument. See the Composing functions step.",
            "function shareFor(count, percent) {\n  const total = addTip(addTax(________()), _______);\n  return formatMoney(splitBetween(_____, _____));\n}",
          ],
        },
      ],
      filesAfter: files("after/share-for"),
    },
    {
      id: "default-parameters",
      title: "Default parameters",
      summary: "Give a parameter a value to use when the caller leaves it out.",
      kind: "concept",
      body: mdx("steps/14-default-parameters.mdx"),
      example: {
        files: {
          "main.js":
            "function addPostageOld(price, postage) {\n  return price + postage;\n}\n\nconsole.log(addPostageOld(10));\n\nfunction addPostage(price, postage = 3) {\n  return price + postage;\n}\n\nconsole.log(addPostage(10));\nconsole.log(addPostage(10, 5));\n",
        },
        mode: "console",
      },
    },
    {
      id: "the-usual-tip",
      title: "The usual tip",
      summary: "Give shareFor a 15 percent default and print the usual share.",
      kind: "practice",
      body: mdx("steps/15-the-usual-tip.mdx"),
      readOnly: bill,
      tasks: [
        {
          id: "default-tip",
          text: "Give `percent` in `shareFor` a default of 15, then print `Each of 4 pays $10.12` using `people` and `shareFor(people)`.",
          checks: [
            call(
              "shareFor",
              [2],
              "$20.24",
              "`shareFor(2)` with no tip should use a 15 percent tip.",
            ),
            call(
              "shareFor",
              [2, 10],
              "$19.36",
              "A tip passed as the second argument should still be used instead of the default.",
            ),
            {
              type: "output",
              mode: "contains",
              expected: "Each of 4 pays $10.12",
              message: "The console should show the usual share, worded as in the task.",
            },
          ],
          hints: [
            "Only the first line of `shareFor` changes. Then add one `console.log` at the bottom of the file.",
            "A [default parameter](/reference/default-parameter) is written `name = value` inside the round brackets; it is used when the [argument](/reference/argument) is missing. Build the line with a [template literal](/reference/template-literal). See the Default parameters step.",
            "function shareFor(count, percent = __) {\n\nconsole.log(`Each of ${______} pays ${shareFor(______)}`);",
          ],
        },
      ],
      filesAfter: files("after/the-usual-tip"),
    },
    {
      id: "calling-in-a-loop",
      title: "Calling in a loop",
      summary: "Call a function many times from a for loop to print a table.",
      kind: "concept",
      body: mdx("steps/16-calling-in-a-loop.mdx"),
      example: {
        files: {
          "main.js":
            "function boxesNeeded(items, perBox = 6) {\n  return Math.ceil(items / perBox);\n}\n\nfor (let items = 10; items <= 40; items += 10) {\n  console.log(`${items} items need ${boxesNeeded(items)} boxes`);\n}\n\nfor (let size = 4; size <= 12; size += 4) {\n  console.log(`Boxes of ${size}: ${boxesNeeded(30, size)} boxes for 30 items`);\n}\n",
        },
        mode: "console",
      },
    },
    {
      id: "tip-table",
      title: "A table of tips",
      summary: "Print each share for tips from 10 to 25 percent with a loop.",
      kind: "practice",
      body: mdx("steps/17-tip-table.mdx"),
      readOnly: bill,
      tasks: [
        {
          id: "loop-over-tips",
          text: "Write a `for` loop that prints one line per tip, from 10 to 25 percent in steps of 5, such as `10% tip: $9.68 each`.",
          checks: [
            {
              type: "output",
              mode: "contains",
              expected:
                "10% tip: $9.68 each\n15% tip: $10.12 each\n20% tip: $10.56 each\n25% tip: $11.00 each",
              message:
                "The console should end with four lines, one for each tip from 10 to 25 percent, worded like the example.",
            },
            {
              type: "structure",
              rule: "contains",
              construct: { is: "loop", kind: "any" },
              message: "Print the table with a loop, so each line comes from the same call.",
            },
          ],
          hints: [
            "The loop variable is the tip. It starts at 10 and goes up by 5 while it is 25 or less.",
            "A [for loop](/reference/for-loop) has a start, a condition and a step. `percent += 5` adds 5 each time round. Call `shareFor(people, percent)` inside the loop. See the Calling in a loop step.",
            "for (let percent = __; percent <= __; percent += _) {\n  console.log(`${_______}% tip: ${shareFor(______, _______)} each`);\n}",
          ],
        },
      ],
      filesAfter: files("after/tip-table"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Declaring, parameters, return values, composing and defaults, in one bill.",
      kind: "recap",
      body: mdx("steps/18-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your bill splitter further.",
      kind: "recap",
      body: mdx("steps/19-next-steps.mdx"),
    },
  ],
  extensions: [
    "Add a row that shows how much of the total is tip, with a new function tipOnly(amount, percent).",
    "Round each share up to the next 10 cents with Math.ceil, in a function of its own that shareFor uses.",
    "Give addTax a tax rate parameter that defaults to taxPercent, and try a bill with a different rate.",
  ],
});
