import { defineProject, files, mdx, text } from "@/lib/content/define";

/**
 * The learner writes tests in cart.test.js (the entry) for the given cart.js, which is locked
 * whole: it is the correct implementation and the learner never edits it. The test file keeps
 * its title comments, imports and sample products locked.
 *
 * Every task's main check is a `tests` check: the learner's file must pass against the correct
 * cart.js and fail against each planted-bug version in `broken/<name>/cart.js` (generated from
 * the correct file by small edits). Before it, a `helperCalls` count of hoist/test's recorded
 * `testResult` calls says how many tests ran, and an `output` check that the summary line reads
 * "0 failed" (the summary call's passed count varies with the learner's tests, so a fixed
 * `summary [N, 0]` sequence would reject extra tests). The last task of each step also counts
 * `test(...)` calls in the source.
 */
const locked = [
  { file: "cart.js", fromLine: 1, toLine: 89 },
  { file: "cart.test.js", fromLine: 1, toLine: 22 },
];

const CORRECT = { "cart.js": text("files/cart.js") };

/** Planted bugs, each completing "Your tests all passed against …". */
const BUGS = {
  "add-duplicates": "a cart that adds a second line when the same product is added again",
  "add-ignores-quantity": "a cart that adds one of a product whatever quantity you pass",
  "subtotal-ignores-quantity": "a cart whose subtotal ignores quantities",
  "remove-all": "a cart where removeItem empties the whole cart",
  "remove-keeps-only": "a cart where removeItem keeps only the product you remove",
  "update-adds": "a cart where updateQuantity adds to the quantity instead of replacing it",
  "zero-keeps-line": "a cart that keeps a line with a quantity of 0",
  "percent-as-dollars": "a cart that takes a percent discount off as dollars",
  "rounding-truncates": "a cart that cuts off fractions of a cent instead of rounding them",
  "ignores-cap": "a cart that ignores the max of a percent discount",
  "discount-exceeds-subtotal": "a cart whose discount can be bigger than its subtotal",
  "free-shipping-off-by-one": "a cart that charges shipping on goods worth exactly 50",
  "fee-counts-toward-free": "a cart that counts the shipping fee toward free shipping",
  "empty-subtotal-throws": "a cart whose subtotal crashes when the cart is empty",
  "empty-cart-shipping": "a cart that charges shipping on an empty cart",
  "discount-twice": "a cart that takes the discount off twice",
  "shipping-before-discount": "a cart that decides on free shipping before taking the discount off",
} as const;
type Bug = keyof typeof BUGS;

/** The learner's tests pass on the real cart.js and fail on every listed planted bug. */
const catches = (bugs: Bug[], message: string) => ({
  type: "tests" as const,
  implementation: CORRECT,
  broken: bugs.map((bug) => files(`broken/${bug}`)),
  brokenLabels: bugs.map((bug) => BUGS[bug]),
  message,
});

/** At least `min` tests ran (hoist/test records one `testResult` call per test). */
const testsRan = (min: number) => ({
  type: "helperCalls" as const,
  helper: "hoist/test" as const,
  countOf: "testResult",
  min,
  message: `Your file should now run at least ${min} tests, one for each behaviour so far.`,
});

/** The summary line printed after the last test says that none failed. */
const allPass = {
  type: "output" as const,
  mode: "matches" as const,
  expected: "^\\d+ passed, 0 failed$",
  flags: "m",
  message:
    "Every test should pass against the real cart.js, so the last line in the console ends with 0 failed.",
};

/** The source calls `name(...)` at least `minCount` times. */
const calls = (name: string, minCount: number, message: string) => ({
  type: "structure" as const,
  rule: "contains" as const,
  construct: { is: "functionCall" as const, name, minCount },
  file: "cart.test.js",
  message,
});

const ALL_BUGS = Object.keys(BUGS) as Bug[];

export default defineProject({
  slug: "test-the-cart",
  track: "debugging-and-testing",
  title: "Test the cart",
  pitch:
    "A small web shop has a shopping cart module that works, and the team wants to keep it that way. You will write the tests that guard it: adding and removing products, changing quantities, percent and fixed discounts with their limits, free shipping from 50 dollars, the empty cart and the final total. Hoist then runs your tests against the real cart and against secret copies with planted bugs, such as a discount taken off twice or shipping charged at exactly 50 dollars. A test suite is good when it passes on the real code and fails on every broken copy.",
  minutes: 150,
  access: "free",
  concepts: [
    "testing",
    "unit-tests",
    "assertions",
    "arrange-act-assert",
    "edge-cases",
    "floating-point",
    "modules",
  ],
  prerequisites: [
    "debugging-and-testing/debugging-method",
    "debugging-and-testing/first-tests",
    "debugging-and-testing/test-driven-development",
    "debugging-and-testing/naming-and-readability",
    "modern-javascript/import-and-export",
    "arrays-and-objects/objects",
    "arrays-and-objects/map-filter-find",
    "functions/callbacks",
    "first-steps/numbers",
  ],
  mode: "console",
  entry: "cart.test.js",
  helpers: ["hoist/test"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: tests that guard a shopping cart.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Arrange, act, assert; one behaviour per test; edge cases; money.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished test file and read its results.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "console", entry: "cart.test.js" },
    },
    {
      id: "tests-are-programs",
      title: "Tests are small programs",
      summary: "A test arranges some data, acts on it, and asserts what should be true.",
      kind: "concept",
      body: mdx("steps/04-tests-are-programs.mdx"),
      example: {
        files: {
          "main.js":
            'import { test, expect } from "hoist/test";\n\n// The code under test: a label for the shop window.\nfunction priceLabel(name, price) {\n  return `${name}: $${price.toFixed(2)}`;\n}\n\ntest("shows the price with two decimals", () => {\n  // Arrange\n  const name = "Green tea";\n\n  // Act\n  const label = priceLabel(name, 4.5);\n\n  // Assert\n  expect(label).toBe("Green tea: $4.50");\n});\n\ntest("gives a whole price two zeros", () => {\n  expect(priceLabel("Stone mug", 12)).toBe("Stone mug: $12.00");\n});\n\ntest("toEqual compares the contents of objects", () => {\n  const line = { id: "tea", quantity: 2 };\n  expect(line).toEqual({ id: "tea", quantity: 2 });\n});\n\nconsole.log("The file has finished. Now the tests run.");\n',
        },
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "first-tests",
      title: "First tests",
      summary: "Test that addItem fills the cart and that subtotal multiplies by quantity.",
      kind: "practice",
      body: mdx("steps/05-first-tests.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "test-add-item",
          text: "Write at least two tests for `addItem`: one that adds a product with a quantity and checks the line's `quantity`, and one that adds the same product twice and checks that the cart still has one line, holding both quantities together.",
          checks: [
            testsRan(2),
            allPass,
            catches(
              ["add-ignores-quantity", "add-duplicates"],
              "Your `addItem` tests should pass on the real cart and fail when adding goes wrong.",
            ),
          ],
          hints: [
            "Each test makes its own cart with `createCart()`, calls `addItem` one or more times, then looks at `cart.lines`.",
            "A test is `test(name, () => { ... })`, and the [assertion](/reference/assertion) `expect(value).toBe(expected)` fails the test when the two differ. Count lines with `toHaveLength`. See [Writing first tests](/lessons/debugging-and-testing/first-tests).",
            'test("adding the same product again makes its line bigger", () => {\n  const cart = createCart();\n\n  addItem(cart, TEA);\n  addItem(cart, ___, 2);\n\n  expect(cart.lines).toHaveLength(_);\n  expect(cart.lines[0].________).toBe(_);\n});',
          ],
        },
        {
          id: "test-subtotal",
          text: "Write a test for `subtotal`: put more than one of a product in a cart, plus another product, and check the subtotal with `toBeCloseTo`.",
          checks: [
            testsRan(3),
            allPass,
            catches(
              ["subtotal-ignores-quantity"],
              "Your `subtotal` test should pass on the real cart and fail when the subtotal is wrong.",
            ),
            calls(
              "test",
              3,
              "Write each behaviour as its own `test(...)` call, so the file has at least 3.",
            ),
          ],
          hints: [
            "Work the answer out by hand first: three teas at 4.50 and one mug at 12 make 25.50.",
            "A test that only uses a quantity of 1 cannot tell price times quantity from price alone. `toBeCloseTo` compares money to the cent. See the Tests are small programs step and [Writing first tests](/lessons/debugging-and-testing/first-tests).",
            'test("subtotal multiplies each price by its quantity", () => {\n  const cart = createCart();\n  addItem(cart, TEA, _);\n  addItem(cart, MUG);\n\n  expect(________(cart)).toBeCloseTo(____);\n});',
          ],
        },
      ],
      filesAfter: files("after/first-tests"),
    },
    {
      id: "planted-bugs",
      title: "How a test catches a bug",
      summary: "A good test passes on working code and fails on broken code.",
      kind: "concept",
      body: mdx("steps/06-planted-bugs.mdx"),
      example: {
        files: {
          "main.js":
            'import { test, expect } from "hoist/test";\n\n// The real rule: you can hire a bike from the age of 16.\nfunction canHireReal(age) {\n  return age >= 16;\n}\n\n// A copy with a planted bug: > instead of >=.\nfunction canHireBroken(age) {\n  return age > 16;\n}\n\nconst versions = [\n  ["real", canHireReal],\n  ["broken", canHireBroken],\n];\n\nfor (const [label, canHire] of versions) {\n  test(`${label}: a 30-year-old can hire a bike`, () => {\n    expect(canHire(30)).toBe(true);\n  });\n  test(`${label}: a 16-year-old can hire a bike`, () => {\n    expect(canHire(16)).toBe(true);\n  });\n}\n',
        },
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "taking-things-out",
      title: "Taking things out",
      summary: "Test removeItem and updateQuantity, including a quantity of 0.",
      kind: "practice",
      body: mdx("steps/07-taking-things-out.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "test-remove-item",
          text: "Write a test for `removeItem`: put three different products in a cart, remove the one in the middle, and check the ids of the lines that are left.",
          checks: [
            testsRan(4),
            allPass,
            catches(
              ["remove-all", "remove-keeps-only"],
              "Your `removeItem` test should pass on the real cart and fail when removing takes out the wrong lines.",
            ),
          ],
          hints: [
            "Check what is left, not only how many lines there are. `cart.lines.map((line) => line.id)` gives the ids in order.",
            "The [matcher](/reference/matcher) `toEqual` compares the contents of two arrays, item by item. A test that removes the only product in the cart cannot tell `removeItem` from emptying the cart. See [Writing first tests](/lessons/debugging-and-testing/first-tests).",
            'test("removing a product keeps every other line", () => {\n  const cart = createCart();\n  addItem(cart, TEA);\n  addItem(cart, MUG);\n  addItem(cart, HONEY);\n\n  removeItem(cart, "___");\n\n  expect(cart.lines.map((line) => line.id)).toEqual([_____, _______]);\n});',
          ],
        },
        {
          id: "test-update-quantity",
          text: "Write two tests for `updateQuantity`: one that changes a quantity and checks the new number, and one that sets a quantity to 0 and checks that the line is gone.",
          checks: [
            testsRan(6),
            allPass,
            catches(
              ["update-adds", "zero-keeps-line"],
              "Your `updateQuantity` tests should pass on the real cart and fail when updating goes wrong.",
            ),
            calls(
              "test",
              6,
              "Test one behaviour per `test(...)` call, so the file has at least 6.",
            ),
          ],
          hints: [
            "Start the line at a quantity that is not 0 or 1, such as 2, so replacing and adding give different answers.",
            "One behaviour per test: a name such as `a quantity of 0 removes the line` tells you exactly what broke when it fails. A quantity of 0 is an [edge case](/reference/edge-case), where bugs like to hide. See the How a test catches a bug step.",
            'test("a quantity of 0 removes the line", () => {\n  const cart = createCart();\n  addItem(cart, TEA, 2);\n  addItem(cart, MUG);\n\n  ______________(cart, "tea", _);\n\n  expect(cart.lines.map((line) => line.id)).toEqual([_____]);\n});',
          ],
        },
      ],
      filesAfter: files("after/taking-things-out"),
    },
    {
      id: "money-and-decimals",
      title: "Money and decimals",
      summary: "Decimal sums carry tiny errors, so compare money with toBeCloseTo.",
      kind: "concept",
      body: mdx("steps/08-money-and-decimals.mdx"),
      example: {
        files: {
          "main.js":
            'import { test, expect } from "hoist/test";\n\nconsole.log(0.1 + 0.2);\nconsole.log(1.1 * 3);\nconsole.log(Math.round(1.999 * 100) / 100);\nconsole.log(Math.floor(1.999 * 100) / 100);\n\ntest("toBe sees the tiny error", () => {\n  expect(0.1 + 0.2).not.toBe(0.3);\n});\n\ntest("toBeCloseTo compares to the cent", () => {\n  expect(0.1 + 0.2).toBeCloseTo(0.3);\n});\n\ntest("one cent is still a real difference", () => {\n  expect(1.99).not.toBeCloseTo(2);\n});\n',
        },
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "discounts",
      title: "Discounts",
      summary: "Test a percent discount, its max, and a fixed discount bigger than the cart.",
      kind: "practice",
      body: mdx("steps/09-discounts.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "test-percent-discount",
          text: "Write a test for a percent discount: put the honey (19.99) in a cart, apply 10% off, and check `discountAmount` with `toBeCloseTo`. Work the expected amount out by hand, rounded to the cent.",
          checks: [
            testsRan(7),
            allPass,
            catches(
              ["percent-as-dollars", "rounding-truncates"],
              "Your percent discount test should pass on the real cart and fail when the discount is worked out or rounded wrongly.",
            ),
          ],
          hints: [
            "10% of 19.99 is 1.999. Rounded to the cent, that is 2.00, not 1.99.",
            "`toBeCloseTo(n)` passes when the value is within half a cent of `n`, so it ignores the tiny errors of decimal sums but still sees a whole cent. An awkward price such as 19.99 finds rounding bugs that a round price hides. See the Money and decimals step.",
            'test("10% off 19.99 takes 2.00 off", () => {\n  const cart = createCart();\n  addItem(cart, _____);\n\n  applyDiscount(cart, { kind: "_______", amount: __ });\n\n  expect(discountAmount(cart)).toBeCloseTo(_);\n});',
          ],
        },
        {
          id: "test-discount-limits",
          text: "Write two tests for the limits of a discount: a percent discount with a `max` that would take off more than its max, and a fixed discount bigger than the subtotal. Check `discountAmount` in both.",
          checks: [
            testsRan(9),
            allPass,
            catches(
              ["ignores-cap", "discount-exceeds-subtotal"],
              "Your discount limit tests should pass on the real cart and fail when a discount goes past its limit.",
            ),
            calls(
              "test",
              9,
              "Give each limit its own `test(...)` call, so the file has at least 9.",
            ),
          ],
          hints: [
            "Pick numbers where the limit matters: 20% of two lamps (104) is 20.80, more than a max of 15. A fixed 10 off one tea (4.50) is more than the tea costs.",
            "A limit is an [edge case](/reference/edge-case): the rule changes there. Read the comments above `applyDiscount` and `discountAmount` in cart.js for the two shapes of discount. See the Money and decimals step and [Writing first tests](/lessons/debugging-and-testing/first-tests).",
            'test("a percent discount never takes off more than its max", () => {\n  const cart = createCart();\n  addItem(cart, LAMP, 2);\n\n  applyDiscount(cart, { kind: "percent", amount: 20, max: __ });\n\n  expect(discountAmount(cart)).toBeCloseTo(__);\n});\n\ntest("a fixed discount never takes off more than the subtotal", () => {\n  const cart = createCart();\n  addItem(cart, TEA);\n\n  applyDiscount(cart, { kind: "_____", amount: 10 });\n\n  expect(discountAmount(cart)).toBeCloseTo(___);\n});',
          ],
        },
      ],
      filesAfter: files("after/discounts"),
    },
    {
      id: "edges-and-boundaries",
      title: "Edges and boundaries",
      summary: "Bugs gather where a rule changes, and where there is nothing at all.",
      kind: "concept",
      body: mdx("steps/10-edges-and-boundaries.mdx"),
      example: {
        files: {
          "main.js":
            'import { test, expect } from "hoist/test";\n\n// Returning a book is free for up to 3 days late, then costs 2.\nfunction lateFee(daysLate) {\n  return daysLate > 3 ? 2 : 0;\n}\n\n// The average of some star ratings, or 0 when there are none.\nfunction averageRating(ratings) {\n  if (ratings.length === 0) {\n    return 0;\n  }\n  const sum = ratings.reduce((total, r) => total + r, 0);\n  return sum / ratings.length;\n}\n\ntest("no fee on the last free day", () => {\n  expect(lateFee(3)).toBe(0);\n});\n\ntest("a fee on the first day after", () => {\n  expect(lateFee(4)).toBe(2);\n});\n\ntest("no ratings give an average of 0", () => {\n  expect(averageRating([])).toBe(0);\n});\n\nconsole.log(averageRating([4, 5]));\nconsole.log([].reduce((total, r) => total + r, 0) / 0);\n',
        },
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "shipping",
      title: "Shipping and the empty cart",
      summary: "Test both sides of the free shipping line, and a cart with nothing in it.",
      kind: "practice",
      body: mdx("steps/11-shipping.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "test-free-shipping",
          text: "Write two tests for `shippingFor`: one on the free shipping line itself (goods worth exactly 50) and one just under it (49.99).",
          checks: [
            testsRan(11),
            allPass,
            catches(
              ["free-shipping-off-by-one", "fee-counts-toward-free"],
              "Your shipping tests should pass on the real cart and fail when free shipping starts in the wrong place.",
            ),
          ],
          hints: [
            "`shippingFor` takes an amount, so these tests need no cart: `expect(shippingFor(50))...`.",
            "Test both sides of a boundary: the value where the rule starts and the value just before it. A `>` written instead of `>=` is an [off-by-one error](/reference/off-by-one-error), and only the boundary value shows it. See the Edges and boundaries step.",
            'test("shipping is free for goods worth exactly 50", () => {\n  expect(shippingFor(__)).toBe(_);\n});\n\ntest("shipping costs the fee for goods worth 49.99", () => {\n  expect(shippingFor(_____)).toBe(____);\n});',
          ],
        },
        {
          id: "test-empty-cart",
          text: "Write two tests for an empty cart: its `subtotal` is 0, and its `total` is 0 too, with no shipping.",
          checks: [
            testsRan(13),
            allPass,
            catches(
              ["empty-subtotal-throws", "empty-cart-shipping"],
              "Your empty cart tests should pass on the real cart and fail when an empty cart is handled wrongly.",
            ),
            calls(
              "test",
              13,
              "Give each edge case its own `test(...)` call, so the file has at least 13.",
            ),
          ],
          hints: [
            "Make a cart with `createCart()` and add nothing. Then act and assert in one line each.",
            "Empty input is the most common [edge case](/reference/edge-case). A function that crashes on it fails the test, because hoist/test counts an error thrown inside a test as a failure. See the Edges and boundaries step.",
            'test("an empty cart has a subtotal of 0", () => {\n  const cart = __________();\n\n  expect(________(cart)).toBe(_);\n});\n\ntest("an empty cart costs nothing, not even shipping", () => {\n  const cart = createCart();\n\n  expect(_____(cart)).toBe(0);\n});',
          ],
        },
      ],
      filesAfter: files("after/shipping"),
    },
    {
      id: "grouping-tests",
      title: "Grouping tests",
      summary: "describe gathers the tests of one function under one name.",
      kind: "concept",
      body: mdx("steps/12-grouping-tests.mdx"),
      example: {
        files: {
          "main.js":
            'import { test, describe, expect } from "hoist/test";\n\nfunction initials(name) {\n  return name\n    .split(" ")\n    .map((word) => word[0].toUpperCase())\n    .join("");\n}\n\nfunction shout(text) {\n  return `${text.toUpperCase()}!`;\n}\n\ndescribe("initials", () => {\n  test("takes the first letter of each word", () => {\n    expect(initials("ada quist")).toBe("AQ");\n  });\n\n  test("works with one word", () => {\n    expect(initials("bo")).toBe("B");\n  });\n});\n\ndescribe("shout", () => {\n  test("adds capitals and an exclamation mark", () => {\n    expect(shout("hello")).toBe("HELLO!");\n  });\n});\n',
        },
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "the-total",
      title: "The total",
      summary: "Test the whole bill, then group every test by what it covers.",
      kind: "practice",
      body: mdx("steps/13-the-total.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "test-total",
          text: "Write two tests for `total`: a lamp (52) with a fixed 5 dollars off, which brings the goods under 50 so shipping is added, and a lamp with no discount, which ships free.",
          checks: [
            testsRan(15),
            allPass,
            catches(
              ["discount-twice", "shipping-before-discount"],
              "Your `total` tests should pass on the real cart and fail when the parts of the total are put together wrongly.",
            ),
          ],
          hints: [
            "Work each total out by hand first: 52 minus 5 is 47, under 50, so 4.95 shipping is added.",
            "The total combines three parts: the subtotal, the discount and shipping. Choose a cart where the order of those steps changes the answer, so a mistake in the order shows. See the Edges and boundaries step.",
            'test("the total takes the discount off, then adds shipping under 50", () => {\n  const cart = createCart();\n  addItem(cart, ____);\n  applyDiscount(cart, { kind: "fixed", amount: _ });\n\n  expect(total(cart)).toBeCloseTo(_____);\n});',
          ],
        },
        {
          id: "group-with-describe",
          text: "Wrap your tests in `describe` groups, one group for each function or case (such as `addItem`, `discounts`, `shipping`, `total`), with at least 4 groups. Every planted bug must still be caught.",
          checks: [
            calls(
              "describe",
              4,
              "Group your tests with at least 4 `describe(...)` calls, one for each function or case.",
            ),
            testsRan(15),
            allPass,
            catches(
              ALL_BUGS,
              "Your whole test file should pass on the real cart and catch every planted bug.",
            ),
          ],
          hints: [
            'Cut and paste: put `describe("addItem", () => {` above the addItem tests and `});` below them, then do the same for the others.',
            "`describe(name, fn)` runs `fn` straight away and puts its name in front of every test inside, such as `addItem > adding with a quantity stores that quantity`. You can shorten test names inside a group. See the Grouping tests step.",
            'describe("________", () => {\n  test("is free for goods worth exactly 50", () => {\n    expect(shippingFor(50)).toBe(0);\n  });\n\n  test("costs the fee for goods worth 49.99", () => {\n    expect(shippingFor(49.99)).toBe(4.95);\n  });\n}__',
          ],
        },
      ],
      filesAfter: files("after/the-total"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "A test suite that passes on working code and fails on broken code.",
      kind: "recap",
      body: mdx("steps/14-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your tests further.",
      kind: "recap",
      body: mdx("steps/15-next-steps.mdx"),
    },
  ],
  extensions: [
    "Add a removeItem test for an id that is not in the cart: nothing should change. Then write the planted bug yourself in a copy of cart.js, such as removing the last line when the id is not found, and check that your test fails on it.",
    "Test that applyDiscount replaces an earlier discount instead of adding to it: apply 10% off, then 5 dollars off, and check discountAmount.",
    "Write a test for every comment in cart.js that states a rule. For each rule with no test yet, think of the bug that would break it, and write the test that would catch it.",
  ],
});
