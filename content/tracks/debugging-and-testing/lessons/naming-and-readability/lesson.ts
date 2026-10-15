import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

const BORROW_CALLS = (fn: string) => [
  "",
  `console.log(${fn}({ loans: 1, fines: 0 }));`,
  `console.log(${fn}({ loans: 3, fines: 0 }));`,
  `console.log(${fn}({ loans: 0, fines: 2 }));`,
];

const borrow = (names: [string, string, string, string], operator = "<") =>
  js(
    `function ${names[0]}(${names[1]}) {`,
    `  const ${names[2]} = ${names[1]}.loans ${operator} 3;`,
    `  const ${names[3]} = ${names[1]}.fines === 0;`,
    `  return ${names[2]} && ${names[3]};`,
    "}",
    ...BORROW_CALLS(names[0]),
  );

const SHIPPING_TAIL = [
  "",
  "const light = shippingCost(10);",
  "const heavy = shippingCost(24);",
  "console.log(light, heavy);",
];

const shipping = (base: string, included: string, perKg: string, header: string[] = []) =>
  js(
    ...header,
    "function shippingCost(weightKg) {",
    `  if (weightKg > ${included}) {`,
    `    return ${base} + (weightKg - ${included}) * ${perKg};`,
    "  }",
    `  return ${base};`,
    "}",
    ...SHIPPING_TAIL,
  );

const SHIPPING_CONSTANTS = [
  "const BASE_FEE = 4.5;",
  "const INCLUDED_KG = 20;",
  "const PRICE_PER_EXTRA_KG = 0.75;",
  "",
];

const FILM_TAIL = [
  "",
  'console.log(describeFilm("Tides", 95));',
  "console.log(describeDouble(95, 110));",
];

const COPY = (value: string) =>
  `  const length = \`\${Math.floor(${value} / 60)}h \${String(${value} % 60).padStart(2, "0")}m\`;`;

const FILM_STARTER = js(
  "function describeFilm(title, minutes) {",
  COPY("minutes"),
  "  return `${title} (${length})`;",
  "}",
  "",
  "function describeDouble(firstMinutes, secondMinutes) {",
  "  const total = firstMinutes + secondMinutes;",
  COPY("total"),
  "  return `Double bill: ${length}`;",
  "}",
  ...FILM_TAIL,
);

const FORMAT_LENGTH = [
  "function formatLength(minutes) {",
  '  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;',
  "}",
  "",
];

const tickets = (
  firstLimit: string,
  firstPrice: string,
  secondLimit: string,
  secondPrice: string,
) =>
  js(
    "const CHILD_PRICE = 6;",
    "const ADULT_PRICE = 11;",
    "",
    "function ticketPrice(age) {",
    `  if (age < ${firstLimit}) {`,
    `    return ${firstPrice};`,
    "  }",
    `  if (age < ${secondLimit}) {`,
    `    return ${secondPrice};`,
    "  }",
    "  return ADULT_PRICE;",
    "}",
    "",
    "console.log(ticketPrice(2), ticketPrice(9), ticketPrice(40));",
  );

const LIES = js(
  "function getDiscount(price) {",
  "  return price * 0.8;",
  "}",
  'const isReady = "no";',
  "",
  "console.log(getDiscount(50));",
  "if (isReady) {",
  '  console.log("Start");',
  "} else {",
  '  console.log("Wait");',
  "}",
);

export default defineLesson({
  slug: "naming-and-readability",
  track: "debugging-and-testing",
  title: "Naming and readability",
  summary:
    "Choose names that explain themselves, replace magic numbers with named constants, split work into small helper functions, flatten logic with early returns and write comments that say why.",
  minutes: 25,
  access: "pro",
  concepts: [
    "naming",
    "readability",
    "named-constants",
    "helper-functions",
    "early-return",
    "comments",
  ],
  glossary: ["magic-number", "named-constant", "helper-function"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-names-that-explain.mdx"),
      example: {
        files: {
          "main.js": js(
            "// Version 1: what are d, f, x, t and n?",
            "const d = [25, 40, 15];",
            "function f(x) {",
            "  let t = 0;",
            "  for (const n of x) {",
            "    t += n;",
            "  }",
            "  return t;",
            "}",
            "console.log(f(d));",
            "",
            "// Version 2: the same program, with names that explain it",
            "const minutesPerTask = [25, 40, 15];",
            "function sumMinutes(durations) {",
            "  let total = 0;",
            "  for (const minutes of durations) {",
            "    total += minutes;",
            "  }",
            "  return total;",
            "}",
            "console.log(sumMinutes(minutesPerTask));",
            "",
            "const isOverAnHour = sumMinutes(minutesPerTask) > 60;",
            "console.log(isOverAnHour);",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "rename-can-borrow",
        type: "code",
        prompt:
          "This function decides whether a library member may borrow another book. It works, but its names hide what it does. Rename the function `chk` to `canBorrow`, its parameter `m` to `member`, `a` to `isUnderLimit` and `b` to `hasNoFines`, and update the three calls at the bottom. Leave the `3` alone for now; you will deal with numbers like it later in this lesson. The three answers must stay exactly the same.",
        mode: "console",
        starter: { "main.js": borrow(["chk", "m", "a", "b"]) },
        solution: { "main.js": borrow(["canBorrow", "member", "isUnderLimit", "hasNoFines"]) },
        wrongExample: {
          "main.js": borrow(["canBorrow", "member", "isUnderLimit", "hasNoFines"], "<="),
        },
        checks: [
          {
            type: "call",
            fn: "canBorrow",
            args: [{ loans: 1, fines: 0 }],
            expected: true,
            message: "canBorrow should say yes to a member with 1 loan and no fines.",
          },
          {
            type: "call",
            fn: "canBorrow",
            args: [{ loans: 3, fines: 0 }],
            expected: false,
            message:
              "A member who already has 3 loans should still be refused: a rename must not change any answer.",
          },
          {
            type: "call",
            fn: "canBorrow",
            args: [{ loans: 0, fines: 2 }],
            expected: false,
            message: "A member with unpaid fines should still be refused.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "isUnderLimit", kind: "const" },
            within: "canBorrow",
            message: "Inside canBorrow, the loan-limit test should be a const called isUnderLimit.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "hasNoFines", kind: "const" },
            within: "canBorrow",
            message: "Inside canBorrow, the fines test should be a const called hasNoFines.",
          },
          {
            type: "structure",
            rule: "lacks",
            construct: { is: "declaration", name: "chk", kind: "any" },
            message: "The old name chk should be gone, so nobody calls the unclear version.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "true\nfalse\nfalse",
            message: "The three lines at the bottom should print the same answers as before.",
          },
        ],
        hints: [
          "Change one name at a time, and change it everywhere it appears, including the calls at the bottom.",
          "Booleans read best as yes-or-no questions, which is why `isUnderLimit` and `hasNoFines` start with `is` and `has`. Renaming never touches the operators. See the section on names that explain themselves.",
          "function canBorrow(______) {\n  const isUnderLimit = member.loans < 3;\n  const __________ = member.fines === 0;\n  return ____________ && hasNoFines;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "names-that-lie",
        type: "predict",
        prompt:
          "The names in this program promise one thing. Ignore what they promise, read what the code really does, and type the two lines it prints.",
        mode: "console",
        starter: { "main.js": LIES },
        solution: { "main.js": LIES },
        answer: "40\nStart",
        wrongAnswer: "10\nWait",
        hints: [
          'Work out `50 * 0.8` yourself instead of trusting the word Discount. Then ask whether the text `"no"` counts as true or false in an `if`.',
          "A non-empty string is [truthy](/reference/truthy), whatever its words say. A name is only a promise; the code decides. See the section on names that explain themselves.",
          "__\nSt___",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "pick-good-names",
        type: "choice",
        prompt: "Use the habits from the first section to judge each name.",
        question: {
          id: "pick-good-names",
          prompt:
            "Which of these names follow the advice in this lesson? Choose every one that does.",
          multi: true,
          options: [
            {
              id: "a",
              text: "`isLoggedIn` for a value that is true when someone is signed in",
              explanation:
                "Yes. A boolean named as a yes-or-no question reads naturally: `if (isLoggedIn)`.",
            },
            {
              id: "b",
              text: "`calcTtlPrc` for a function that works out a total price",
              explanation:
                "No. The abbreviations save a few letters and make every reader decode them. `calculateTotalPrice` is clearer.",
            },
            {
              id: "c",
              text: "`sendReminder` for a function that sends a reminder email",
              explanation: "Yes. It starts with a verb and says exactly what the function does.",
            },
            {
              id: "d",
              text: "`data2` for a list of overdue books",
              explanation:
                "No. `data2` says nothing about what the list holds. `overdueBooks` would say it all.",
            },
            {
              id: "e",
              text: "`unpaidInvoices` for an array of invoices nobody has paid yet",
              explanation: "Yes. It says what the items are and which ones are in the list.",
            },
            {
              id: "f",
              text: "`flag` for a value that is true when the basket is empty",
              explanation:
                "No. Every boolean is a flag; the name should say which question it answers, such as `isBasketEmpty`.",
            },
          ],
          correct: ["a", "c", "e"],
        },
        hints: [
          "For each name, imagine reading it alone on a line. Would you know what it holds or does?",
          "Good names say what a value means, start functions with a verb, ask a question for booleans and avoid abbreviations. See the section on names that explain themselves.",
          "Three of the six names are good: one boolean, one function and one array.",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/05-small-flat-explained.mdx"),
      example: {
        files: {
          "main.js": js(
            "const FREE_DELIVERY_FROM = 40;",
            "const DELIVERY_FEE = 4.5;",
            "",
            "function formatAmount(amount) {",
            "  return amount.toFixed(2);",
            "}",
            "",
            "function deliveryFor(basketTotal) {",
            "  if (basketTotal >= FREE_DELIVERY_FROM) {",
            "    return 0;",
            "  }",
            "  return DELIVERY_FEE;",
            "}",
            "",
            "function summary(basketTotal) {",
            "  const delivery = deliveryFor(basketTotal);",
            "  return `Basket ${formatAmount(basketTotal)}, delivery ${formatAmount(delivery)}`;",
            "}",
            "",
            "console.log(summary(25));",
            "console.log(summary(52.3));",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "name-the-numbers",
        type: "code",
        prompt:
          "`shippingCost` hides three magic numbers. Declare three named constants above the function: `BASE_FEE` for `4.5`, `INCLUDED_KG` for `20` (the weight the base fee covers) and `PRICE_PER_EXTRA_KG` for `0.75`. Then use each constant everywhere its number appears in the function. The program must still print `4.5 7.5`.",
        mode: "console",
        starter: { "main.js": shipping("4.5", "20", "0.75") },
        solution: {
          "main.js": shipping("BASE_FEE", "INCLUDED_KG", "PRICE_PER_EXTRA_KG", SHIPPING_CONSTANTS),
        },
        wrongExample: {
          "main.js": shipping("BASE_FEE", "INCLUDED_KG", "0.75", SHIPPING_CONSTANTS),
        },
        checks: [
          {
            type: "call",
            fn: "shippingCost",
            args: [10],
            expected: 4.5,
            message: "A 10 kg parcel should still cost the base fee.",
          },
          {
            type: "call",
            fn: "shippingCost",
            args: [24],
            expected: 7.5,
            message: "A 24 kg parcel should still cost the base fee plus 4 extra kilograms.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "BASE_FEE", kind: "const" },
            message: "Declare BASE_FEE as a const above the function.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "INCLUDED_KG", kind: "const" },
            message: "Declare INCLUDED_KG as a const above the function.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "PRICE_PER_EXTRA_KG", kind: "const" },
            message: "Declare PRICE_PER_EXTRA_KG as a const above the function.",
          },
          {
            type: "noHardcode",
            name: "light",
            mustDeriveFrom: ["BASE_FEE"],
            message:
              "The price of a light parcel should come from BASE_FEE, so changing the constant changes the price.",
          },
          {
            type: "noHardcode",
            name: "heavy",
            mustDeriveFrom: ["BASE_FEE"],
            message: "The price of a heavy parcel should also start from BASE_FEE.",
          },
          {
            type: "noHardcode",
            name: "heavy",
            mustDeriveFrom: ["INCLUDED_KG"],
            message: "The weight limit in the function should come from INCLUDED_KG.",
          },
          {
            type: "noHardcode",
            name: "heavy",
            mustDeriveFrom: ["PRICE_PER_EXTRA_KG"],
            message: "The price of each extra kilogram should come from PRICE_PER_EXTRA_KG.",
          },
        ],
        hints: [
          "Write the three `const` lines first, then replace each number in the function with its name. `20` appears twice.",
          "A [named constant](/reference/named-constant) is declared once and used everywhere its value is needed, so no copy of the number is left behind. See the section on small, flat, explained code.",
          "const BASE_FEE = 4.5;\nconst INCLUDED_KG = __;\nconst PRICE_PER_EXTRA_KG = ____;\n\nfunction shippingCost(weightKg) {\n  if (weightKg > ___________) {\n    return ________ + (weightKg - INCLUDED_KG) * __________________;\n  }\n  return BASE_FEE;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "extract-format-length",
        type: "code",
        prompt:
          "Both functions build a length such as `1h 35m` with the same long line (`padStart(2, \"0\")` puts a zero in front of single-digit minutes). Extract that line into a helper function `formatLength(minutes)` that returns the text, then call `formatLength` from both `describeFilm` and `describeDouble` instead of keeping the copies. The program must still print `Tides (1h 35m)` and `Double bill: 3h 25m`.",
        mode: "console",
        starter: { "main.js": FILM_STARTER },
        solution: {
          "main.js": js(
            ...FORMAT_LENGTH,
            "function describeFilm(title, minutes) {",
            "  return `${title} (${formatLength(minutes)})`;",
            "}",
            "",
            "function describeDouble(firstMinutes, secondMinutes) {",
            "  const total = firstMinutes + secondMinutes;",
            "  return `Double bill: ${formatLength(total)}`;",
            "}",
            ...FILM_TAIL,
          ),
        },
        wrongExample: {
          "main.js": js(
            ...FORMAT_LENGTH,
            "function describeFilm(title, minutes) {",
            "  return `${title} (${formatLength(minutes)})`;",
            "}",
            "",
            "function describeDouble(firstMinutes, secondMinutes) {",
            "  const total = firstMinutes + secondMinutes;",
            COPY("total"),
            "  return `Double bill: ${length}`;",
            "}",
            ...FILM_TAIL,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "formatLength",
            args: [65],
            expected: "1h 05m",
            message:
              "formatLength should turn a number of minutes into hours and two-digit minutes.",
          },
          {
            type: "call",
            fn: "describeFilm",
            args: ["Tides", 95],
            expected: "Tides (1h 35m)",
            message: "describeFilm should give the same text as before.",
          },
          {
            type: "call",
            fn: "describeDouble",
            args: [95, 110],
            expected: "Double bill: 3h 25m",
            message: "describeDouble should give the same text as before.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "functionCall", name: "formatLength" },
            within: "describeFilm",
            message: "describeFilm should call formatLength instead of building the length itself.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "functionCall", name: "formatLength" },
            within: "describeDouble",
            message:
              "describeDouble should call formatLength too, so only one copy of the formatting is left.",
          },
        ],
        hints: [
          "Copy the long line into a new function, change it to `return` the text, then replace each copy with a call.",
          "A [helper function](/reference/helper-function) takes what differs as a parameter: here, the number of minutes. See the section on small, flat, explained code.",
          'function formatLength(minutes) {\n  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;\n}\n\n// in describeFilm:   return `${title} (${____________(minutes)})`;\n// in describeDouble: return `Double bill: ${formatLength(_____)}`;',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "guard-order",
        type: "fix",
        prompt:
          "The early returns make `ticketPrice` flat and easy to read, and the comment says why under-threes are free. But a two-year-old is charged the child price. Fix the bug without changing any names or prices. The program should print `0 6 11`.",
        mode: "console",
        starter: {
          "main.js": js(
            "const CHILD_PRICE = 6;",
            "const ADULT_PRICE = 11;",
            "",
            "function ticketPrice(age) {",
            "  if (age < 16) {",
            "    return CHILD_PRICE;",
            "  }",
            "  // Under-threes sit on a lap, so they travel free.",
            "  if (age < 3) {",
            "    return 0;",
            "  }",
            "  return ADULT_PRICE;",
            "}",
            "",
            "console.log(ticketPrice(2), ticketPrice(9), ticketPrice(40));",
          ),
        },
        solution: {
          "main.js": js(
            "const CHILD_PRICE = 6;",
            "const ADULT_PRICE = 11;",
            "",
            "function ticketPrice(age) {",
            "  // Under-threes sit on a lap, so they travel free.",
            "  if (age < 3) {",
            "    return 0;",
            "  }",
            "  if (age < 16) {",
            "    return CHILD_PRICE;",
            "  }",
            "  return ADULT_PRICE;",
            "}",
            "",
            "console.log(ticketPrice(2), ticketPrice(9), ticketPrice(40));",
          ),
        },
        wrongExample: { "main.js": tickets("3", "0", "16", "ADULT_PRICE") },
        checks: [
          {
            type: "call",
            fn: "ticketPrice",
            args: [2],
            expected: 0,
            message: "A two-year-old should travel free.",
          },
          {
            type: "call",
            fn: "ticketPrice",
            args: [9],
            expected: 6,
            message: "A nine-year-old should pay the child price.",
          },
          {
            type: "call",
            fn: "ticketPrice",
            args: [3],
            expected: 6,
            message: "A three-year-old is no longer free and should pay the child price.",
          },
          {
            type: "call",
            fn: "ticketPrice",
            args: [40],
            expected: 11,
            message: "An adult should pay the adult price.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "0 6 11",
            message: "The console should show the three prices from the task.",
          },
        ],
        hints: [
          "Follow `ticketPrice(2)` line by line. Which `return` does it reach first?",
          "The first `return` the program reaches ends the call, so a narrower check placed after a wider one can never run. See the section on small, flat, explained code and [early return](/reference/early-return).",
          "function ticketPrice(age) {\n  if (age < _) {\n    return 0;\n  }\n  if (age < __) {\n    return CHILD_PRICE;\n  }\n  return ADULT_PRICE;\n}",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "naming-boolean",
      prompt:
        "Which is the best name for a value that is true when a shopping cart holds no items?",
      options: [
        {
          id: "a",
          text: "`isCartEmpty`",
          explanation:
            "Right. It asks a yes-or-no question, so `if (isCartEmpty)` reads like a sentence.",
        },
        {
          id: "b",
          text: "`cartCheck`",
          explanation: "No. It does not say what is checked or which answer true means.",
        },
        {
          id: "c",
          text: "`c`",
          explanation: "No. A one-letter name makes every reader work out what it holds.",
        },
        {
          id: "d",
          text: "`emptyCart`",
          explanation:
            "No. It sounds like a function that empties the cart, an action, rather than a question.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "naming-magic-number",
      prompt: "In `if (attempts > 5) { lockAccount(); }`, why is `5` called a magic number?",
      options: [
        {
          id: "a",
          text: "Nothing in the code says what the 5 means",
          explanation:
            "Right. A named constant such as `MAX_LOGIN_ATTEMPTS` would explain it and keep it in one place.",
        },
        {
          id: "b",
          text: "It is a small number",
          explanation: "No. Size has nothing to do with it; `86400` can be just as mysterious.",
        },
        {
          id: "c",
          text: "It makes the code slower",
          explanation: "No. A named constant runs exactly the same. The problem is for readers.",
        },
        {
          id: "d",
          text: "Numbers are not allowed in conditions",
          explanation: "No. They are allowed. They are just clearer with a name.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "naming-comment-why",
      prompt: "Which comment is the most useful?",
      options: [
        {
          id: "a",
          text: "`// Wait 2 seconds: the printer drops jobs sent too close together.`",
          explanation: "Right. It gives the reason, which the code cannot show by itself.",
        },
        {
          id: "b",
          text: "`// Add 1 to count.` above `count += 1;`",
          explanation: "No. It repeats what the line already says.",
        },
        {
          id: "c",
          text: "`// Loop` above a `for` loop",
          explanation: "No. Anyone reading the code can see it is a loop.",
        },
        {
          id: "d",
          text: "`// Fixed it` above a changed line",
          explanation: "No. It does not say what was wrong or why the new line is right.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "naming-short-name",
      prompt: "When is a short name such as `i` a reasonable choice?",
      options: [
        {
          id: "a",
          text: "For a counter in a loop that is only a few lines long",
          explanation:
            "Right. Its whole life fits on screen, and `i` is a name every reader knows.",
        },
        {
          id: "b",
          text: "For any variable, because short names are faster to type",
          explanation: "No. You type a name once and read it many times, so readability wins.",
        },
        {
          id: "c",
          text: "For a value used across the whole file",
          explanation: "No. The further a name reaches, the more it needs to explain itself.",
        },
        {
          id: "d",
          text: "Never",
          explanation: "No. In a short loop `i` is clear, and a long name would add noise.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "naming-helper",
      prompt:
        "You notice a comment `// work out the tax` above five lines in a long function. What does it suggest?",
      options: [
        {
          id: "a",
          text: "Those lines could become a helper function such as `calculateTax`",
          explanation:
            "Right. A comment that says what the next lines do is a name waiting to happen.",
        },
        {
          id: "b",
          text: "The comment should be longer",
          explanation: "No. A helper with a clear name would make the comment unnecessary.",
        },
        {
          id: "c",
          text: "The five lines should be squeezed onto one line",
          explanation: "No. Shorter lines are not clearer lines; a name is what helps.",
        },
        {
          id: "d",
          text: "Nothing, comments are always the best way to explain code",
          explanation:
            "No. Comments are best for why. Names and small functions are better for what.",
        },
      ],
      correct: ["a"],
    },
  ],
});
