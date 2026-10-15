import { defineProject, files, mdx } from "@/lib/content/define";

/**
 * A messy but working report.js is refactored one step at a time while the locked test suite
 * (report.test.js, 9 tests) stays green. main.js is the locked entry: it prints this week's
 * report (`weekReport`, built from `WEEK`), imports the suite, and re-exports report.js and
 * format.js with `export *` so `call` checks can reach the learner's exported helpers (only the
 * entry module's exports and top-level names are visible to checks). format.js starts as a
 * comment, because the workspace cannot create files.
 *
 * Every task checks the suite with a `summary [9, 0]` sequence and the behaviour with a `call`
 * of buildReport on this week's sales; the refactor itself is checked with `structure`
 * (declarations, `lacks` else / `*` / toFixed, `functionCall` minCount, `file`), `noHardcode`
 * (weekReport must follow each constant) and `call`s of the extracted helpers. Mutation of the
 * input is checked by reading `WEEK` in main.js after the run.
 */
const locked = [
  { file: "main.js", fromLine: 1, toLine: 21 },
  { file: "report.test.js", fromLine: 1, toLine: 91 },
  { file: "report.js", fromLine: 1, toLine: 2 },
  { file: "format.js", fromLine: 1, toLine: 1 },
];

const WEEK = [
  { item: "Seed packet", category: "garden", price: 2.5, qty: 12 },
  { item: "Teapot", category: "kitchen", price: 24, qty: 5 },
  { item: "Cookbook", category: "books", price: 18, qty: 1 },
  { item: "Watering can", category: "garden", price: 15.5, qty: 4 },
  { item: "Mug", category: "kitchen", price: 8.25, qty: 10 },
  { item: "Tea towel", category: "kitchen", price: 6, qty: 3 },
];

const WEEK_REPORT = [
  "SALES REPORT",
  "Kitchen: 3 sales, $212.25",
  "Garden: 2 sales, $89.00",
  "Books: 1 sale, $18.00",
  "Total: $319.25",
  "Best sale: Teapot, $120.00",
  "Order sizes: 1 large, 2 medium, 3 small",
].join("\n");

/** Every test in the locked suite still passes. */
const suiteGreen = {
  type: "helperCalls" as const,
  helper: "hoist/test" as const,
  sequence: [{ fn: "summary", args: [9, 0] }],
  message: "All 9 tests in report.test.js should still pass after your change.",
};

/** buildReport still gives exactly the same report for this week's sales. */
const sameReport = {
  type: "call" as const,
  fn: "buildReport",
  args: [WEEK],
  expected: WEEK_REPORT,
  message: "`buildReport` should still give exactly the same report for this week's sales.",
};

const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  tolerance: 1e-9,
  message,
});

/**
 * A structure check that `name` is (or is not) declared in report.js, optionally with a kind.
 * Limited to report.js because the locked test file declares names such as `report` too.
 */
const declares = (
  name: string,
  message: string,
  rule: "contains" | "lacks" = "contains",
  kind: "const" | "let" | "function" | "any" = "any",
) => ({
  type: "structure" as const,
  rule,
  construct: { is: "declaration" as const, name, kind },
  file: "report.js",
  message,
});

/** weekReport must change when the constant `name` changes. */
const follows = (name: string, message: string) => ({
  type: "noHardcode" as const,
  name: "weekReport",
  mustDeriveFrom: [name],
  message,
});

const sale = (item: string, category: string, price: number, qty: number) => ({
  item,
  category,
  price,
  qty,
});

const SMALL_WEEK = [
  sale("Teapot", "kitchen", 24, 1),
  sale("Mug", "kitchen", 8.25, 2),
  sale("Trowel", "garden", 11, 1),
];

export default defineProject({
  slug: "rescue-the-script",
  track: "debugging-and-testing",
  title: "Rescue the script",
  pitch:
    "The shop's weekly sales report comes from a script that works but that nobody wants to touch: one long function, names such as d and t, the same discount sum written out seven times, numbers with no names, if statements nested inside each other, and a sort that quietly reorders the data it was given. A complete test suite comes with it, and every test passes. You will rescue the script one refactoring at a time: rename, extract functions, name the numbers, flatten the ifs, remove the copies, stop changing the input and split it into two modules. After every change, the report stays exactly the same and the tests stay green.",
  minutes: 180,
  access: "pro",
  concepts: [
    "refactoring",
    "naming",
    "extract-function",
    "named-constants",
    "early-return",
    "duplication",
    "immutability",
    "modules",
  ],
  prerequisites: [
    "debugging-and-testing/first-tests",
    "debugging-and-testing/naming-and-readability",
    "debugging-and-testing/refactoring",
    "functions/pure-functions",
    "arrays-and-objects/map-filter-find",
    "arrays-and-objects/reduce",
    "arrays-and-objects/sorting-and-searching",
    "objects-and-classes/immutability",
    "modern-javascript/import-and-export",
    "modern-javascript/structuring-programs",
  ],
  mode: "console",
  helpers: ["hoist/test"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a messy report script with a full set of tests.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Seven refactorings, each done while the tests stay green.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the rescued script: the same report, from much clearer code.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "console" },
    },
    {
      id: "safety-net",
      title: "A safety net",
      summary: "Refactoring changes how code is written, never what it does.",
      kind: "concept",
      body: mdx("steps/04-safety-net.mdx"),
      example: {
        files: {
          "main.js":
            'import { test, expect } from "hoist/test";\n\n// Before: it works, but what are x, y and z?\nfunction f(x, y) {\n  const z = x * y;\n  return z - z * 0.2;\n}\n\n// After: the same steps, with names that explain them.\nfunction priceAfterSale(unitPrice, quantity) {\n  const fullPrice = unitPrice * quantity;\n  return fullPrice - fullPrice * 0.2;\n}\n\nfor (const version of [f, priceAfterSale]) {\n  test(`${version.name} takes 20% off 3 at 5`, () => {\n    expect(version(5, 3)).toBeCloseTo(12);\n  });\n  test(`${version.name} gives 0 for nothing`, () => {\n    expect(version(5, 0)).toBe(0);\n  });\n}\n',
        },
        mode: "console",
      },
    },
    {
      id: "rename",
      title: "Rename",
      summary: "Give the report, the total and the amounts names that say what they hold.",
      kind: "practice",
      body: mdx("steps/05-rename.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "rename-report-and-total",
          text: "In `buildReport`, rename the parameter `d` to `sales`, the text `out` to `report` and the running total `t` to `grandTotal`. Change every place each name is used.",
          checks: [
            declares("report", "Declare the text of the report as `report`."),
            declares("grandTotal", "Declare the running total as `grandTotal`."),
            declares("out", "No variable should be called `out` any more.", "lacks"),
            declares("t", "No variable should be called `t` any more.", "lacks"),
            suiteGreen,
            sameReport,
          ],
          hints: [
            "Rename one name at a time and run the tests after each one. A name you missed shows up as a ReferenceError.",
            "Renaming is the simplest [refactoring](/reference/refactoring). A good name says what a value holds, so the reader does not have to work it out. If you miss a use of an old name, the program stops with an error such as `t is not defined`. See [Naming and readability](/lessons/debugging-and-testing/naming-and-readability).",
            'export function buildReport(_____) {\n  if (sales.length === 0) {\n    return "SALES REPORT\\nNo sales this week.";\n  }\n  let ______ = "SALES REPORT\\n";\n  let __________ = 0;',
          ],
        },
        {
          id: "rename-amounts",
          text: "Rename every `a` to `amount`, and `ab` (the amount of the best sale) to `bestAmount`.",
          checks: [
            declares("a", "No variable should be called `a` any more.", "lacks"),
            declares("amount", "Declare each sale's amount as `amount`."),
            declares("ab", "No variable should be called `ab` any more.", "lacks"),
            declares("bestAmount", "Declare the best sale's amount as `bestAmount`."),
            suiteGreen,
            sameReport,
          ],
          hints: [
            "`a` is declared four times, once in each loop. Each one is its own variable, so rename all four and every use inside its loop.",
            "Each `let a` lives only inside its own block (the braces of the loop), so the four do not clash. A [local variable](/reference/local-variable) can share a name with one in another block. See [Naming and readability](/lessons/debugging-and-testing/naming-and-readability).",
            "      let ______ = sales[i].price * sales[i].qty;\n      if (sales[i].qty >= 10) {\n        amount = ______ * 0.9;\n      }\n\n  let __________ = sales[0].price * sales[0].qty;",
          ],
        },
      ],
      filesAfter: files("after/rename"),
    },
    {
      id: "one-job-one-function",
      title: "One job, one function",
      summary: "Code that appears in many places belongs in one function with a name.",
      kind: "concept",
      body: mdx("steps/06-one-job-one-function.mdx"),
      example: {
        files: {
          "main.js":
            "// Before: the same rule, written out twice.\nconst teaPrice = 4.5 * 12 >= 50 ? 4.5 * 12 * 0.95 : 4.5 * 12;\nconst jamPrice = 3 * 20 >= 50 ? 3 * 20 * 0.95 : 3 * 20;\nconsole.log(teaPrice, jamPrice);\n\n// After: the rule lives in one function, and each use is one call.\nfunction orderPrice(unitPrice, quantity) {\n  const full = unitPrice * quantity;\n  if (full >= 50) {\n    return full * 0.95;\n  }\n  return full;\n}\n\nconsole.log(orderPrice(4.5, 12), orderPrice(3, 20));\nconsole.log(orderPrice(2, 10));\n",
        },
        mode: "console",
      },
    },
    {
      id: "extract-function",
      title: "Extract a function",
      summary: "Move the amount of a sale into saleAmount and call it everywhere.",
      kind: "practice",
      body: mdx("steps/07-extract-function.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "write-sale-amount",
          text: "Above `buildReport`, write and export a function `saleAmount(sale)` that returns the sale's price times its `qty`, with 10% off when `qty` is 10 or more.",
          checks: [
            declares("saleAmount", "Declare a function called `saleAmount`."),
            call(
              "saleAmount",
              [sale("Teapot", "kitchen", 24, 5)],
              120,
              "`saleAmount` should return the price times the quantity for fewer than 10 items. Remember to export it.",
            ),
            call(
              "saleAmount",
              [sale("Mug", "kitchen", 8.25, 10)],
              74.25,
              "`saleAmount` should take 10% off a sale of 10 items or more.",
            ),
            suiteGreen,
          ],
          hints: [
            "Copy one of the amount calculations out of `buildReport`, then change `sales[i]` to the parameter `sale` and return the amount.",
            "A function with a clear name and a [return value](/reference/return-value) replaces a block of code that was copied. `export` lets other files, and Hoist's checks, call it. See [Refactoring safely](/lessons/debugging-and-testing/refactoring).",
            "export function __________(sale) {\n  let amount = sale._____ * sale.___;\n  if (sale.qty >= 10) {\n    amount = amount * ___;\n  }\n  ______ amount;\n}",
          ],
        },
        {
          id: "use-sale-amount",
          text: "Replace every amount calculation in `buildReport` with a call to `saleAmount`: in the three category loops, in the sort, for the best sale, and in the sizes loop. `buildReport` should multiply nothing itself.",
          checks: [
            {
              type: "structure",
              rule: "contains",
              construct: { is: "functionCall", name: "saleAmount", minCount: 2 },
              within: "buildReport",
              message:
                "`buildReport` should call `saleAmount` wherever it needs the amount of a sale.",
            },
            {
              type: "structure",
              rule: "lacks",
              construct: { is: "keyword", name: "*" },
              within: "buildReport",
              message:
                "`buildReport` should not multiply anything itself: every amount comes from `saleAmount`.",
            },
            suiteGreen,
            sameReport,
          ],
          hints: [
            "Work through `buildReport` from top to bottom. Each block of four lines that works out `amount` becomes one call, such as `saleAmount(sales[i])`.",
            "The sort's comparison function can call `saleAmount` too: `(x, y) => saleAmount(y) - saleAmount(x)`. When a [function call](/reference/function-call) replaces copied code, a change to the rule happens in one place. See the One job, one function step.",
            '    if (sales[i].category === "kitchen") {\n      n1 = n1 + 1;\n      s1 = s1 + __________(sales[i]);\n    }\n\n  sales.sort((x, y) => saleAmount(_) - saleAmount(_));',
          ],
        },
      ],
      filesAfter: files("after/extract-function"),
    },
    {
      id: "numbers-with-names",
      title: "Numbers with names",
      summary: "A magic number hides its meaning; a named constant says it.",
      kind: "concept",
      body: mdx("steps/08-numbers-with-names.mdx"),
      example: {
        files: {
          "main.js":
            "// Before: what do 3 and 0.5 mean?\nfunction lateFeeBefore(daysLate) {\n  return daysLate > 3 ? (daysLate - 3) * 0.5 : 0;\n}\n\n// After: the rules have names, and live in one place at the top.\nconst FREE_DAYS = 3;\nconst FEE_PER_DAY = 0.5;\n\nfunction lateFee(daysLate) {\n  if (daysLate <= FREE_DAYS) {\n    return 0;\n  }\n  return (daysLate - FREE_DAYS) * FEE_PER_DAY;\n}\n\nconsole.log(lateFeeBefore(7), lateFee(7));\nconsole.log(lateFeeBefore(2), lateFee(2));\n",
        },
        mode: "console",
      },
    },
    {
      id: "name-the-numbers",
      title: "Name the numbers",
      summary: "Replace 10, 0.9, 100 and 50 with named constants.",
      kind: "practice",
      body: mdx("steps/09-name-the-numbers.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "bulk-constants",
          text: "Under the title comment, declare `const BULK_QUANTITY = 10;` and `const BULK_DISCOUNT = 0.1;`. Use them in `saleAmount` instead of `10` and `0.9`, so the sale is multiplied by `1 - BULK_DISCOUNT`.",
          checks: [
            declares("BULK_QUANTITY", "Declare `BULK_QUANTITY` with `const`.", "contains", "const"),
            declares("BULK_DISCOUNT", "Declare `BULK_DISCOUNT` with `const`.", "contains", "const"),
            follows(
              "BULK_QUANTITY",
              "The report should change when `BULK_QUANTITY` changes, so `saleAmount` must use it instead of the number 10.",
            ),
            follows(
              "BULK_DISCOUNT",
              "The report should change when `BULK_DISCOUNT` changes, so `saleAmount` must use it instead of the number 0.9.",
            ),
            suiteGreen,
            sameReport,
          ],
          hints: [
            "Hoist checks this by changing your constants and running the report again. If the report stays the same, the number is still typed in somewhere.",
            "A [named constant](/reference/named-constant) declared with `const` at the top of the file can be read inside every function below it. 10% off means paying `1 - 0.1` of the price. See [Naming and readability](/lessons/debugging-and-testing/naming-and-readability).",
            "const BULK_QUANTITY = __;\nconst BULK_DISCOUNT = ___;\n\n  if (sale.qty >= _____________) {\n    amount = amount * (1 - _____________);\n  }",
          ],
        },
        {
          id: "size-constants",
          text: "Declare `const LARGE_ORDER = 100;` and `const MEDIUM_ORDER = 50;` next to the other constants, and use them in the sizes loop instead of `100` and `50`.",
          checks: [
            declares("LARGE_ORDER", "Declare `LARGE_ORDER` with `const`.", "contains", "const"),
            declares("MEDIUM_ORDER", "Declare `MEDIUM_ORDER` with `const`.", "contains", "const"),
            follows(
              "LARGE_ORDER",
              "The order sizes should change when `LARGE_ORDER` changes, so the sizes loop must use it instead of the number 100.",
            ),
            follows(
              "MEDIUM_ORDER",
              "The order sizes should change when `MEDIUM_ORDER` changes, so the sizes loop must use it instead of the number 50.",
            ),
            suiteGreen,
            sameReport,
          ],
          hints: [
            "There are two numbers in the sizes loop: `amount >= 50` and `amount >= 100`.",
            'Each of these numbers is a [magic number](/reference/magic-number). Constant names in capitals with underscores tell the reader "this is a fixed rule, set once". Keep them together at the top so the rules are easy to find and change. See the Numbers with names step.',
            "const LARGE_ORDER = ___;\nconst MEDIUM_ORDER = __;\n\n    if (amount >= ____________) {\n      if (amount >= ___________) {",
          ],
        },
      ],
      filesAfter: files("after/name-the-numbers"),
    },
    {
      id: "return-early",
      title: "Return early",
      summary: "Early returns turn a staircase of nested ifs into a flat list of rules.",
      kind: "concept",
      body: mdx("steps/10-return-early.mdx"),
      example: {
        files: {
          "main.js":
            '// Before: each rule pushes the next one further right.\nfunction gradeBefore(score) {\n  let grade;\n  if (score >= 50) {\n    if (score >= 80) {\n      grade = "merit";\n    } else {\n      grade = "pass";\n    }\n  } else {\n    grade = "retry";\n  }\n  return grade;\n}\n\n// After: one rule per line, checked from the top.\nfunction grade(score) {\n  if (score >= 80) {\n    return "merit";\n  }\n  if (score >= 50) {\n    return "pass";\n  }\n  return "retry";\n}\n\n// A lookup object counts each kind without more ifs.\nconst counts = { merit: 0, pass: 0, retry: 0 };\nfor (const score of [91, 64, 50, 12]) {\n  counts[grade(score)] += 1;\n}\nconsole.log(counts);\nconsole.log(gradeBefore(64) === grade(64));\n',
        },
        mode: "console",
      },
    },
    {
      id: "flatten-the-ifs",
      title: "Flatten the ifs",
      summary: "Write orderSize with early returns and count sizes with a lookup object.",
      kind: "practice",
      body: mdx("steps/11-flatten-the-ifs.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "order-size",
          text: 'Write and export a function `orderSize(amount)` that returns `"large"` from `LARGE_ORDER` up, `"medium"` from `MEDIUM_ORDER` up, and `"small"` below that. Use early returns and no `else`.',
          checks: [
            declares("orderSize", "Declare a function called `orderSize`."),
            call(
              "orderSize",
              [100],
              "large",
              "An amount of exactly `LARGE_ORDER` should be large. Remember to export `orderSize`.",
            ),
            call(
              "orderSize",
              [99.99],
              "medium",
              "An amount just under `LARGE_ORDER` should be medium.",
            ),
            call(
              "orderSize",
              [50],
              "medium",
              "An amount of exactly `MEDIUM_ORDER` should be medium.",
            ),
            call("orderSize", [49.99], "small", "An amount under `MEDIUM_ORDER` should be small."),
            {
              type: "structure",
              rule: "lacks",
              construct: { is: "keyword", name: "else" },
              within: "orderSize",
              message: "Write `orderSize` with early returns, without `else`.",
            },
            suiteGreen,
          ],
          hints: [
            "Check the biggest size first. Once an amount is large, return straight away; the lines below only see amounts that were not large.",
            "An [early return](/reference/early-return) leaves the function as soon as the answer is known, so the next `if` needs no `else`. See the Return early step.",
            'export function _________(amount) {\n  if (amount >= ___________) {\n    return "large";\n  }\n  if (amount >= ____________) {\n    return "______";\n  }\n  return "_____";\n}',
          ],
        },
        {
          id: "count-with-a-lookup",
          text: "In `buildReport`, replace the nested ifs of the sizes loop: count sizes in an object `{ large: 0, medium: 0, small: 0 }`, adding 1 to the entry that `orderSize` names for each sale, and build the sizes line from it.",
          checks: [
            {
              type: "structure",
              rule: "contains",
              construct: { is: "functionCall", name: "orderSize" },
              within: "buildReport",
              message: "`buildReport` should ask `orderSize` for the size of each sale.",
            },
            {
              type: "structure",
              rule: "lacks",
              construct: { is: "keyword", name: "else" },
              within: "buildReport",
              message: "`buildReport` should have no nested ifs with `else` left.",
            },
            follows(
              "LARGE_ORDER",
              "The order sizes should still change when `LARGE_ORDER` changes.",
            ),
            follows(
              "MEDIUM_ORDER",
              "The order sizes should still change when `MEDIUM_ORDER` changes.",
            ),
            suiteGreen,
            sameReport,
          ],
          hints: [
            "`orderSize` returns the very words the object uses as keys, so `sizes[orderSize(amount)]` is the counter to add 1 to.",
            "Square brackets read a property whose name is in a variable or comes from a call: this is a [lookup object](/reference/lookup-object), and it replaces a chain of ifs. See the Return early step and [Objects](/lessons/arrays-and-objects/objects).",
            '  const sizes = { large: _, medium: _, small: _ };\n  for (const sale of sales) {\n    sizes[_________(saleAmount(sale))] += 1;\n  }\n  report = report + "Order sizes: " + sizes._____ + " large, " + sizes.medium + " medium, " + sizes.small + " small";',
          ],
        },
      ],
      filesAfter: files("after/flatten-the-ifs"),
    },
    {
      id: "say-it-once",
      title: "Say it once",
      summary: "Three copies of a block become one function with parameters.",
      kind: "concept",
      body: mdx("steps/12-say-it-once.mdx"),
      example: {
        files: {
          "main.js":
            'const pets = [\n  { name: "Rex", kind: "dog", age: 4 },\n  { name: "Tib", kind: "cat", age: 9 },\n  { name: "Nell", kind: "dog", age: 2 },\n];\n\n// The parts that differed between the copies are now parameters.\nfunction kindLine(animals, kind, label) {\n  const ofKind = animals.filter((animal) => animal.kind === kind);\n  const years = ofKind.reduce((total, animal) => total + animal.age, 0);\n  return `${label}: ${ofKind.length}, ${years} years in all`;\n}\n\nconsole.log(kindLine(pets, "dog", "Dogs"));\nconsole.log(kindLine(pets, "cat", "Cats"));\nconsole.log(kindLine(pets, "fish", "Fish"));\n',
        },
        mode: "console",
      },
    },
    {
      id: "remove-duplication",
      title: "Remove the copies",
      summary: "Turn the three category blocks into calls to categoryLine.",
      kind: "practice",
      body: mdx("steps/13-remove-duplication.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "category-line",
          text: "Write and export a function `categoryLine(sales, category, label)` that returns the line for one category, such as `Kitchen: 2 sales, $40.50`, or `Garden: 1 sale, $11.00` for a single sale. Use `filter`, `reduce` and `saleAmount`.",
          checks: [
            declares("categoryLine", "Declare a function called `categoryLine`."),
            call(
              "categoryLine",
              [SMALL_WEEK, "kitchen", "Kitchen"],
              "Kitchen: 2 sales, $40.50",
              "`categoryLine` should give the label, the number of sales and their total for one category. Remember to export it.",
            ),
            call(
              "categoryLine",
              [SMALL_WEEK, "garden", "Garden"],
              "Garden: 1 sale, $11.00",
              "`categoryLine` should say sale, not sales, for a single sale.",
            ),
            call(
              "categoryLine",
              [SMALL_WEEK, "books", "Books"],
              "Books: 0 sales, $0.00",
              "`categoryLine` should give 0 sales and $0.00 for a category with no sales.",
            ),
            suiteGreen,
          ],
          hints: [
            "Compare the three blocks: only the category and the label differ. Those two become parameters, along with the sales.",
            "[filter](/reference/array-filter) keeps the sales of one category, and [reduce](/reference/array-reduce) adds up their amounts, starting from 0 so an empty category gives 0. See the Say it once step.",
            'export function ____________(sales, category, label) {\n  const inCategory = sales.______((sale) => sale.category === ________);\n  const sum = inCategory.reduce((total, sale) => total + __________(sale), _);\n  const word = inCategory.length === 1 ? "____" : "sales";\n  return label + ": " + inCategory.length + " " + word + ", $" + sum.toFixed(2);\n}',
          ],
        },
        {
          id: "use-category-line",
          text: "In `buildReport`, replace the three category blocks with three calls to `categoryLine`, and work out `grandTotal` from all the sales with `reduce` and `saleAmount`.",
          checks: [
            {
              type: "structure",
              rule: "contains",
              construct: { is: "functionCall", name: "categoryLine" },
              within: "buildReport",
              message: "`buildReport` should build its category lines with `categoryLine`.",
            },
            declares(
              "s2",
              "The copied garden block, with `n2` and `s2`, should be gone from `buildReport`.",
              "lacks",
            ),
            declares(
              "s3",
              "The copied books block, with `n3` and `s3`, should be gone from `buildReport`.",
              "lacks",
            ),
            suiteGreen,
            sameReport,
          ],
          hints: [
            "Each block of a dozen lines becomes one line that adds `categoryLine(...)` and a line break to the report.",
            "Every sale is in one of the three categories (the comment at the top of report.js says so), so the grand total is the sum of every sale's amount. [reduce](/reference/array-reduce) works it out in one line. See [Refactoring safely](/lessons/debugging-and-testing/refactoring).",
            '  report = report + categoryLine(sales, "_______", "Kitchen") + "\\n";\n  report = report + ____________(sales, "garden", "Garden") + "\\n";\n  report = report + categoryLine(sales, "books", "_____") + "\\n";\n  const grandTotal = sales.______((total, sale) => total + saleAmount(sale), _);',
          ],
        },
      ],
      filesAfter: files("after/remove-duplication"),
    },
    {
      id: "inputs-stay-put",
      title: "Inputs stay put",
      summary: "A function that changes the array it was given surprises its caller.",
      kind: "concept",
      body: mdx("steps/14-inputs-stay-put.mdx"),
      example: {
        files: {
          "main.js":
            "const scores = [12, 40, 7];\n\n// sort changes the array it is called on.\nfunction topScoreBefore(list) {\n  list.sort((a, b) => b - a);\n  return list[0];\n}\n\nconsole.log(topScoreBefore(scores));\nconsole.log(scores);\n\n// reduce only reads the array.\nfunction topScore(list) {\n  return list.reduce((best, score) => (score > best ? score : best));\n}\n\nconst fresh = [12, 40, 7];\nconsole.log(topScore(fresh));\nconsole.log(fresh);\n\n// A copy made with spread can be sorted without touching the original.\nconsole.log([...fresh].sort((a, b) => a - b), fresh);\n",
        },
        mode: "console",
      },
    },
    {
      id: "leave-the-input-alone",
      title: "Leave the input alone",
      summary: "Find the best sale without sorting the array buildReport was given.",
      kind: "practice",
      body: mdx("steps/15-leave-the-input-alone.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "stop-sorting-the-input",
          text: "`buildReport` sorts the `sales` array it is given, so `WEEK` in main.js ends up in a different order. Find the best sale without changing `sales`, for example with `reduce`, keeping the first sale when two amounts are equal.",
          checks: [
            {
              type: "value",
              name: "WEEK",
              expected: WEEK,
              message:
                "After the report is built, `WEEK` in main.js should still hold every sale in its original order.",
            },
            suiteGreen,
            sameReport,
          ],
          hints: [
            "You only need the one sale with the biggest amount, so there is no need to sort anything.",
            "`sort` changes the array it is called on, which is a [mutation](/reference/mutation) the caller never asked for. [reduce](/reference/array-reduce) reads the array and returns one value. Copying first with [spread syntax](/reference/spread-syntax) works too. See the Inputs stay put step.",
            '  const best = sales.______((top, sale) => (saleAmount(sale) > saleAmount(___) ? ____ : top));\n  report = report + "Best sale: " + best.____ + ", $" + saleAmount(____).toFixed(2) + "\\n";',
          ],
        },
      ],
      filesAfter: files("after/leave-the-input-alone"),
    },
    {
      id: "files-with-a-purpose",
      title: "Files with a purpose",
      summary: "Split a file when one part of it does a different job.",
      kind: "concept",
      body: mdx("steps/16-files-with-a-purpose.mdx"),
      example: {
        files: {
          "main.js":
            'import { formatWeight } from "./units.js";\n\nconst parcels = [0.25, 1.5, 12];\nfor (const kilos of parcels) {\n  console.log(`Parcel: ${formatWeight(kilos)}`);\n}\n',
          "units.js":
            "// units.js: turns numbers into text with units.\nexport function formatWeight(kilos) {\n  if (kilos < 1) {\n    return `${kilos * 1000} g`;\n  }\n  return `${kilos.toFixed(1)} kg`;\n}\n",
        },
        mode: "console",
      },
    },
    {
      id: "split-into-modules",
      title: "Split into modules",
      summary: "Move the money formatting into format.js and import it.",
      kind: "practice",
      body: mdx("steps/17-split-into-modules.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "format-module",
          text: "In format.js, write and export `formatMoney(amount)`, which returns text such as `$3.50`. In report.js, import it and use it for every amount of money in the report, so report.js no longer calls `toFixed`.",
          checks: [
            {
              type: "structure",
              rule: "contains",
              construct: { is: "declaration", name: "formatMoney", kind: "any" },
              file: "format.js",
              message: "Declare `formatMoney` in format.js.",
            },
            call(
              "formatMoney",
              [3.5],
              "$3.50",
              "`formatMoney` should return a dollar sign and the amount with two decimals. Remember to export it from format.js.",
            ),
            call(
              "formatMoney",
              [212.25],
              "$212.25",
              "`formatMoney` should keep every cent of the amount.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "keyword", name: "import" },
              file: "report.js",
              message: "report.js should import `formatMoney` from format.js.",
            },
            {
              type: "structure",
              rule: "contains",
              construct: { is: "functionCall", name: "formatMoney", minCount: 3 },
              file: "report.js",
              message:
                "report.js should call `formatMoney` for every amount: the category lines, the total and the best sale.",
            },
            {
              type: "structure",
              rule: "lacks",
              construct: { is: "methodCall", name: "toFixed" },
              file: "report.js",
              message:
                "report.js should leave formatting money to format.js, with no `toFixed` of its own.",
            },
            suiteGreen,
            sameReport,
          ],
          hints: [
            'Start in format.js. Then add one import line under the title comment of report.js, and replace each `", $" + x.toFixed(2)` with `", " + formatMoney(x)`.',
            'A [named export](/reference/named-export) in one [module](/reference/module) is brought into another with `import { formatMoney } from "./format.js";`. Each file then has one job. See [Import and export](/lessons/modern-javascript/import-and-export).',
            'export function ___________(amount) {\n  return "$" + amount.toFixed(_);\n}\n\nimport { formatMoney } from "./_________";\n\n  report = report + "Total: " + ___________(grandTotal) + "\\n";',
          ],
        },
      ],
      filesAfter: files("after/split-into-modules"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Seven refactorings, and the habit of keeping the tests green.",
      kind: "recap",
      body: mdx("steps/18-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking the rescued script further.",
      kind: "recap",
      body: mdx("steps/19-next-steps.mdx"),
    },
  ],
  extensions: [
    "Turn the three categoryLine calls into a loop over a CATEGORIES list of { category, label } objects, so adding a fourth category is a one-line change. Add a test for it first.",
    'Rewrite the report with template literals and an array of lines joined with "\\n", instead of adding to one long string. The tests tell you when every line is right.',
    "The comment at the top says every sale is in one of three categories. Decide what the report should do with a sale in an unknown category, write a test for it, and then change the code until the test passes.",
  ],
});
