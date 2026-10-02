import { defineLesson, mdx } from "@/lib/content/define";

/** Join source lines into a file (with a final newline). */
const js = (...lines: string[]) => `${lines.join("\n")}\n`;

/** A no-break space, as Intl puts between a German amount and the euro sign. */
const NBSP = " ";

const LAUNCH_HEAD = ['const launch = new Date("2026-07-20T14:05:00Z");', ""];
const LAUNCH_TAIL = ["", "console.log(`${day}/${month}/${year} at ${hour}:05`);"];

const launchParts = (month: string, hour: string) =>
  js(
    ...LAUNCH_HEAD,
    "const year = launch.getUTCFullYear();",
    `const month = ${month};`,
    "const day = launch.getUTCDate();",
    `const hour = ${hour};`,
    ...LAUNCH_TAIL,
  );

const DAYS_HEAD = ["const DAY_MS = 24 * 60 * 60 * 1000;", ""];
const DAYS_TAIL = ["", 'console.log(daysBetween("2026-01-30", "2026-03-02"));'];

const ADD_DAYS_TAIL = [
  "",
  'const order = new Date("2026-02-26T00:00:00Z");',
  "const due = addDays(order, 5);",
  "console.log(order.toISOString().slice(0, 10));",
  "console.log(due.toISOString().slice(0, 10));",
];

const receipt = (style: string, zone: string, method: string) =>
  js(
    `const money = new Intl.NumberFormat("de-DE", { style: ${style}, currency: "EUR" });`,
    `const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: ${zone} });`,
    "",
    "function receiptLine(amount, iso) {",
    `  return \`\${day.format(new Date(iso))}: \${money.${method}(amount)}\`;`,
    "}",
    "",
    'console.log(receiptLine(1234.5, "2026-03-01T00:30:00Z"));',
  );

const PREDICT = js(
  "const price = 1.005;",
  "const rounded = price.toFixed(2);",
  "console.log(rounded);",
  "console.log(typeof rounded);",
  "console.log((2.5).toFixed(0));",
  "console.log(rounded + 1);",
);

export default defineLesson({
  slug: "dates-numbers-intl",
  track: "modern-javascript",
  title: "Dates, numbers and Intl",
  summary:
    "Make dates from fixed strings, read their parts in UTC, count days between them, and format numbers and dates for any locale with Intl.",
  minutes: 25,
  access: "pro",
  concepts: ["dates", "timestamps", "date-arithmetic", "rounding", "intl", "locales"],
  glossary: ["date-object", "timestamp", "utc", "locale", "intl"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-dates.mdx"),
      example: {
        files: {
          "main.js": js(
            'const launch = new Date("2026-03-14T09:30:00Z");',
            "console.log(launch.toISOString());",
            "console.log(launch.getTime());",
            "",
            "// Months count from 0, so March is 2.",
            "console.log(launch.getUTCFullYear(), launch.getUTCMonth(), launch.getUTCDate());",
            "// Days of the week count from 0 (Sunday), so 6 is Saturday.",
            "console.log(launch.getUTCDay());",
            "",
            "const sameMoment = new Date(Date.UTC(2026, 2, 14, 9, 30));",
            "console.log(sameMoment.getTime() === launch.getTime());",
            "console.log(new Date(0).toISOString());",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "launch-parts",
        type: "code",
        prompt:
          "A rocket launches at `2026-07-20T14:05:00Z`. Using the UTC getters, create four constants: `year`, `month` (counted the way people count, so July is `7`), `day` (the day of the month) and `hour`. The last line then prints `20/7/2026 at 14:05`.",
        mode: "console",
        starter: {
          "main.js": js(
            ...LAUNCH_HEAD,
            "// Create year, month, day and hour here.",
            "",
            ...LAUNCH_TAIL,
          ),
        },
        solution: {
          "main.js": launchParts("launch.getUTCMonth() + 1", "launch.getUTCHours()"),
        },
        wrongExample: {
          "main.js": launchParts("launch.getUTCMonth()", "launch.getUTCHours()"),
        },
        checks: [
          {
            type: "value",
            name: "year",
            expected: 2026,
            message: "`year` should hold the launch year as a number.",
          },
          {
            type: "value",
            name: "month",
            expected: 7,
            message: "`month` should count the way people do, with January as 1.",
          },
          {
            type: "value",
            name: "day",
            expected: 20,
            message: "`day` should be the day of the month, not the day of the week.",
          },
          {
            type: "value",
            name: "hour",
            expected: 14,
            message:
              "`hour` should be the hour in UTC, the same on every computer, not in the local time zone.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "20/7/2026 at 14:05",
            message: "The console should show the launch day, month, year and time.",
          },
        ],
        hints: [
          "Each constant is one getter call on `launch`. Every getter you need has `UTC` in its name.",
          "`getUTCMonth()` counts from 0, so add 1 for the month people use. `getUTCDate()` is the day of the month; `getUTCDay()` is the day of the week. See the section on Date objects and [UTC](/reference/utc).",
          "const year = launch.getUTCFullYear();\nconst month = launch.getUTCMonth() + _;\nconst day = launch.getUTC____();\nconst hour = launch.getUTC_____();",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-date-arithmetic.mdx"),
      example: {
        files: {
          "main.js": js(
            "const DAY_MS = 24 * 60 * 60 * 1000;",
            'const order = new Date("2026-02-26T00:00:00Z");',
            "",
            "const due = new Date(order.getTime() + 5 * DAY_MS);",
            "console.log(due.toISOString().slice(0, 10));",
            "console.log((due - order) / DAY_MS);",
            "",
            "// Copy first, then change the copy with a setter.",
            "const nextWeek = new Date(order);",
            "nextWeek.setUTCDate(nextWeek.getUTCDate() + 7);",
            "console.log(nextWeek.toISOString().slice(0, 10));",
            "console.log(order.toISOString().slice(0, 10));",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "days-between",
        type: "code",
        prompt:
          'Write `daysBetween(fromIso, toIso)`. It takes two date-only strings such as `"2026-01-30"` and returns how many whole days lie between them: `31` from 30 January to 2 March 2026. When `toIso` is the earlier date the answer is negative.',
        mode: "console",
        starter: {
          "main.js": js(
            ...DAYS_HEAD,
            "function daysBetween(fromIso, toIso) {",
            "  // Return the number of whole days from fromIso to toIso.",
            "}",
            ...DAYS_TAIL,
          ),
        },
        solution: {
          "main.js": js(
            ...DAYS_HEAD,
            "function daysBetween(fromIso, toIso) {",
            "  const from = new Date(fromIso);",
            "  const to = new Date(toIso);",
            "  return Math.round((to - from) / DAY_MS);",
            "}",
            ...DAYS_TAIL,
          ),
        },
        wrongExample: {
          "main.js": js(
            ...DAYS_HEAD,
            "function daysBetween(fromIso, toIso) {",
            "  return new Date(toIso).getUTCDate() - new Date(fromIso).getUTCDate();",
            "}",
            ...DAYS_TAIL,
          ),
        },
        checks: [
          {
            type: "call",
            fn: "daysBetween",
            args: ["2026-01-30", "2026-03-02"],
            expected: 31,
            message:
              "daysBetween should count every day between the dates, across the end of a month.",
          },
          {
            type: "call",
            fn: "daysBetween",
            args: ["2026-12-25", "2027-01-01"],
            expected: 7,
            message: "daysBetween should work across the end of a year too.",
          },
          {
            type: "call",
            fn: "daysBetween",
            args: ["2026-05-01", "2026-05-01"],
            expected: 0,
            message: "The same date twice should be zero days apart.",
          },
          {
            type: "call",
            fn: "daysBetween",
            args: ["2026-03-10", "2026-03-03"],
            expected: -7,
            message: "When the second date is earlier, the answer should be negative.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "31",
            message: "The console should show the result of the call at the bottom.",
          },
        ],
        hints: [
          "Turn both strings into dates. What do you get when you subtract one date from another?",
          "Subtracting dates gives the milliseconds between them. Divide by `DAY_MS` and round. Comparing day-of-month numbers breaks as soon as the dates are in different months. See the section on date arithmetic and [timestamp](/reference/timestamp).",
          "const from = new Date(fromIso);\nconst to = new Date(toIso);\nreturn Math.round((__ - ____) / ______);",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "add-days-copy",
        type: "fix",
        prompt:
          "`addDays(date, days)` should return a new date that many days later and leave the date it was given alone. Instead, the order date moves too, so both lines print `2026-03-03`. Fix `addDays` so the program prints `2026-02-26` and then `2026-03-03`.",
        mode: "console",
        starter: {
          "main.js": js(
            "function addDays(date, days) {",
            "  date.setUTCDate(date.getUTCDate() + days);",
            "  return date;",
            "}",
            ...ADD_DAYS_TAIL,
          ),
        },
        solution: {
          "main.js": js(
            "function addDays(date, days) {",
            "  const copy = new Date(date);",
            "  copy.setUTCDate(copy.getUTCDate() + days);",
            "  return copy;",
            "}",
            ...ADD_DAYS_TAIL,
          ),
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "2026-02-26\n2026-03-03",
            message:
              "The order date should stay as it was, and the due date should be five days later.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "keyword", name: "new" },
            within: "addDays",
            message: "addDays should make a new Date instead of changing the one it was given.",
          },
        ],
        hints: [
          "`order` and the `date` parameter are two names for one object. What does `setUTCDate` do to that object?",
          "Setters change the date itself. Copy it with `new Date(date)` and change the copy, or build the result from `date.getTime()` plus the days in milliseconds. See the section on date arithmetic and [Date object](/reference/date-object).",
          "const copy = new Date(____);\ncopy.setUTCDate(copy.getUTCDate() + ____);\nreturn ____;",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/06-numbers-and-intl.mdx"),
      example: {
        files: {
          "main.js": js(
            'const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });',
            'const eur = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });',
            "console.log(usd.format(1234.5));",
            "console.log(eur.format(1234.5));",
            "",
            'const longDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });',
            'console.log(longDate.format(new Date("2026-03-14T09:30:00Z")));',
            "",
            'const ago = new Intl.RelativeTimeFormat("en", { numeric: "auto" });',
            'console.log(ago.format(-1, "day"), "/", ago.format(3, "day"));',
            "",
            'const list = new Intl.ListFormat("en", { type: "conjunction" });',
            'console.log(list.format(["tea", "rice", "beans"]));',
            "",
            'const plural = new Intl.PluralRules("en-US");',
            "console.log(plural.select(1), plural.select(5));",
          ),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "receipt-line",
        type: "blanks",
        prompt:
          "A shop in Germany prints receipt lines such as `1 March 2026: 1.234,50 €`. Fill in the blanks: the number formatter should show money, the date formatter should show the UTC day, and `receiptLine` should call the money formatter's formatting method.",
        mode: "console",
        starter: {
          "main.js": receipt("{{style}}", "{{zone}}", "{{method}}"),
        },
        solution: {
          "main.js": receipt('"currency"', '"UTC"', "format"),
        },
        blanks: [
          { id: "style", answer: '"currency"', accept: ["'currency'"] },
          { id: "zone", answer: '"UTC"', accept: ["'UTC'"] },
          { id: "method", answer: "format" },
        ],
        wrongExample: {
          "main.js": receipt('"currency"', '"Europe/Berlin"', "format"),
        },
        checks: [
          {
            type: "call",
            fn: "receiptLine",
            args: [1234.5, "2026-03-01T00:30:00Z"],
            expected: `1 March 2026: 1.234,50${NBSP}€`,
            message:
              "A receipt line should show the long UTC date, a colon and the amount in euros.",
          },
          {
            type: "call",
            fn: "receiptLine",
            args: [9.99, "2026-11-30T23:45:00Z"],
            expected: `30 November 2026: 9,99${NBSP}€`,
            message:
              "A payment late in the evening (UTC) should still show its UTC day, whatever time zone the reader is in.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "1 March 2026: 1.234,50 €",
            ignoreWhitespace: true,
            message: "The console should show the receipt line for the call at the bottom.",
          },
        ],
        hints: [
          "Look back at the `usd` and `eur` formatters in the example: which option turns a plain number into money?",
          '`style: "currency"` plus a `currency` code formats money. `timeZone: "UTC"` fixes the day. Every Intl formatter has a `format` method. See the section on numbers and [Intl](/reference/intl).',
          'style: "________"\ntimeZone: "___"\nmoney.______(amount)',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "to-fixed-predict",
        type: "predict",
        prompt:
          "Read the program and type the four lines it prints. Think about what `toFixed` gives back, not only about rounding.",
        mode: "console",
        starter: { "main.js": PREDICT },
        solution: { "main.js": PREDICT },
        answer: "1.00\nstring\n3\n1.001",
        wrongAnswer: "1.01\nnumber\n3\n2.01",
        hints: [
          "Work out each line on its own. The second and fourth lines depend on the type of `rounded`.",
          "`toFixed` returns a string, and `1.005` is stored a tiny bit below 1.005. Adding a number to a string joins them as text. See the section on numbers and Intl and [type conversion](/reference/type-conversion).",
          "1.00\n______\n3\n_____",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "intl-month-index",
      prompt: 'What does `new Date("2026-07-20T00:00:00Z").getUTCMonth()` return?',
      options: [
        {
          id: "a",
          text: "`6`",
          explanation: "Right. Months count from 0, so July, the seventh month, is 6.",
        },
        {
          id: "b",
          text: "`7`",
          explanation: "No. That is how people count months; the getter starts January at 0.",
        },
        {
          id: "c",
          text: '`"July"`',
          explanation: "No. The getters return numbers. Use Intl.DateTimeFormat for month names.",
        },
        {
          id: "d",
          text: "`20`",
          explanation: "No. 20 is the day of the month, which getUTCDate returns.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "intl-utc-option",
      prompt: 'Why do the date formatters in this lesson pass `timeZone: "UTC"`?',
      options: [
        {
          id: "a",
          text: "So every reader sees the same day, whatever time zone their computer is in",
          explanation:
            "Right. Without it the formatter uses the local time zone, and near midnight the day can change.",
        },
        {
          id: "b",
          text: "Because Intl.DateTimeFormat throws an error without it",
          explanation: "No. The option is optional; the formatter then uses local time.",
        },
        {
          id: "c",
          text: "To make formatting faster",
          explanation: "No. It changes which day and hour are shown, not the speed.",
        },
        {
          id: "d",
          text: "To turn the date into the reader's local time",
          explanation: "No. Leaving the option out does that; UTC is the same everywhere.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "intl-to-fixed",
      prompt: "What is `(19.999).toFixed(2)`?",
      options: [
        {
          id: "a",
          text: '`"20.00"` (a string)',
          explanation: "Right. It rounds up to 20 and always writes two decimals, as text.",
        },
        {
          id: "b",
          text: "`20` (a number)",
          explanation: "No. toFixed always returns a string, with the decimals written out.",
        },
        {
          id: "c",
          text: '`"19.99"`',
          explanation: "No. toFixed rounds; it does not cut the extra digits off.",
        },
        {
          id: "d",
          text: '`"19.999"`',
          explanation: "No. The argument 2 asks for exactly two decimal places.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "intl-subtract-dates",
      prompt: "`due` and `order` are dates. What does `due - order` give?",
      options: [
        {
          id: "a",
          text: "The number of milliseconds between them",
          explanation: "Right. Each date turns into its timestamp, and the timestamps subtract.",
        },
        {
          id: "b",
          text: "The number of days between them",
          explanation: "No. Divide the result by the milliseconds in a day to get days.",
        },
        {
          id: "c",
          text: "A new Date object",
          explanation: "No. Subtraction gives a plain number. Use new Date(...) to make a date.",
        },
        {
          id: "d",
          text: "`NaN`, because dates are not numbers",
          explanation: "No. A date has a timestamp inside, which subtraction uses.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "intl-german-number",
      prompt: 'What does `new Intl.NumberFormat("de-DE").format(1234.5)` return?',
      options: [
        {
          id: "a",
          text: '`"1.234,5"`',
          explanation:
            "Right. German writing uses a dot between thousands and a comma for decimals.",
        },
        {
          id: "b",
          text: '`"1,234.5"`',
          explanation: "No. That is how the en-US locale writes it.",
        },
        {
          id: "c",
          text: '`"1234.50"`',
          explanation: "No. That looks like toFixed(2), which knows nothing about locales.",
        },
        {
          id: "d",
          text: '`"1.234,50 €"`',
          explanation: "No. The currency style and a currency code are needed for the euro sign.",
        },
      ],
      correct: ["a"],
    },
  ],
});
