import { defineProject, files, mdx, text } from "@/lib/content/define";

/**
 * Six bug reports for parking.js, worked through with the same rhythm each time: reproduce
 * the bug as a failing test (red), then fix the code (green). main.js is the locked entry: it
 * prints Monday's tickets (catching each ticket's error and printing its stack trace, so the
 * run never ends in an uncaught error) and imports the test file. parking.test.js keeps its
 * title, imports, `ticket` helper and the one old test locked (lines 1 to 18).
 *
 * "Write the test" tasks use a `tests` check: the learner's file must pass against the
 * finished parking.js and fail against the finished file with that one bug planted back in
 * (`broken/<bug>/parking.js`), so the check does not depend on whether the learner has fixed
 * their own copy yet. "Fix it" tasks use `call` checks on parking.js (`file`), an `output`
 * check on the report line the bug spoiled, and an `output` check that every test passes.
 *
 * Monday's report, bug by bug: 30 min $2.50 -> $0.00; 70 min $2.50 -> $5.00; the phone
 * ticket (no permit, "9:05") fails with a TypeError -> NaN -> 135 min, $7.50; takings fail
 * -> $NaN -> $22.50 (last ticket left out) -> $30.00.
 */
const locked = [
  { file: "main.js", fromLine: 1, toLine: 37 },
  { file: "parking.test.js", fromLine: 1, toLine: 18 },
  { file: "parking.js", fromLine: 1, toLine: 2 },
];

const CORRECT = { "parking.js": text("solution/parking.js") };

/** Planted bugs, each completing "Your tests all passed against …". */
const BUGS = {
  "free-boundary": "a car park that charges for a stay of exactly 30 minutes",
  "round-hours": "a car park that rounds a stay to the nearest hour instead of counting every started hour",
  "permit-crash": "a car park that crashes on a ticket with no permit",
  "short-hours": "a car park that cannot read a time with a one-digit hour, such as 9:05",
  "till-skips-last": "a till that leaves the last ticket out of the takings",
  "no-range-check": 'a car park that turns "25:00" into minutes instead of refusing it',
  "no-format-check": 'a car park that turns "noon" into NaN instead of refusing it',
} as const;
type Bug = keyof typeof BUGS;

/** The learner's tests pass on the finished parking.js and fail on each listed planted bug. */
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
  message: `Your test file should now run at least ${min} tests: the old one and one for each bug report so far.`,
});

/** The summary line after the last test says that none failed. */
const allPass = {
  type: "output" as const,
  mode: "matches" as const,
  expected: "^\\d+ passed, 0 failed$",
  flags: "m",
  message:
    "Every test should pass now, the new one included, so the last line in the console ends with 0 failed.",
};

/** Call an export of parking.js. */
const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  file: "parking.js",
  message,
});

/** Calling an export of parking.js throws a RangeError whose message includes `includes`. */
const refuses = (clock: string, message: string) => ({
  type: "call" as const,
  fn: "toMinutes",
  args: [clock],
  throws: { name: "RangeError", messageIncludes: JSON.stringify(clock) },
  file: "parking.js",
  message,
});

/** The report in the console shows this exact line. */
const reportShows = (line: string, message: string) => ({
  type: "output" as const,
  mode: "contains" as const,
  expected: line,
  message,
});

const ticket = (start: string, end: string, extra: Record<string, unknown> = {}) => ({
  plate: "CHECK 1",
  in: start,
  out: end,
  ...extra,
});

export default defineProject({
  slug: "car-park-bugs",
  track: "debugging-and-testing",
  title: "Car park bugs",
  pitch:
    "The Quayside car park's ticket machine works out what every driver pays, and six reports have arrived from drivers and staff: a free half hour that is not free, hours that round the wrong way, a till that stops on pay-by-phone tickets, NaN on a receipt, takings that come up short, and times that make no sense. You will work through them like a professional: reproduce each bug as a test that fails, read the stack trace or probe the values to find the line, fix it, and watch the test turn green. Every fix changes Monday's report, and every test stays behind so the bug can never quietly come back.",
  minutes: 150,
  access: "pro",
  concepts: [
    "debugging",
    "regression-tests",
    "stack-traces",
    "off-by-one",
    "optional-chaining",
    "nan",
    "guard-clauses",
    "test-driven-development",
  ],
  prerequisites: [
    "debugging-and-testing/debugging-method",
    "debugging-and-testing/stack-traces",
    "debugging-and-testing/first-tests",
    "debugging-and-testing/test-driven-development",
    "debugging-and-testing/validation-and-defensive-code",
    "modern-javascript/optional-chaining-and-nullish",
    "modern-javascript/regular-expressions",
    "modern-javascript/error-types",
    "modern-javascript/import-and-export",
    "arrays-and-objects/destructuring-and-spread",
  ],
  mode: "console",
  entry: "main.js",
  helpers: ["hoist/test"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: six bug reports for a car park's ticket machine.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Red then green, stack traces, probes, NaN, loops and guard clauses.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the fixed car park: a correct report and a green test file.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "console", entry: "main.js" },
    },
    {
      id: "from-report-to-test",
      title: "From report to test",
      summary: "Turn a bug report into a test that fails, before you change any code.",
      kind: "concept",
      body: mdx("steps/04-from-report-to-test.mdx"),
      example: { files: files("examples/from-report-to-test"), mode: "console" },
    },
    {
      id: "free-half-hour",
      title: "The free half hour",
      summary: "A stay of exactly 30 minutes is charged. Test it, then fix it.",
      kind: "practice",
      body: mdx("steps/05-free-half-hour.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "test-free-half-hour",
          text: "In `parking.test.js`, write a test that a stay of exactly 30 minutes is free: `fee(30)` should be 0. Run it and watch it fail.",
          checks: [
            testsRan(2),
            catches(
              ["free-boundary"],
              "Your new test should pass on a correct car park and fail on one that charges for exactly 30 minutes.",
            ),
          ],
          hints: [
            "Copy the shape of the old test: `test(name, () => { ... })` with one `expect` inside. Test `fee` directly; it takes a number of minutes.",
            "A test that reproduces a bug report is a [regression](/reference/regression) test: it stays in the file after the fix. Test right on the line where the rule changes, the [edge case](/reference/edge-case) of exactly 30. See the From report to test step.",
            'test("a stay of exactly 30 minutes is free", () => {\n  expect(___(30)).____(0);\n});',
          ],
        },
        {
          id: "fix-free-half-hour",
          text: "In `parking.js`, fix `fee` so a stay of up to 30 minutes, 30 included, costs nothing. Your new test turns green.",
          checks: [
            call("fee", [30], 0, "`fee(30)` should be 0: the first 30 minutes are free, 30 included."),
            call(
              "fee",
              [29],
              0,
              "`fee(29)` should still be 0: every stay under the limit is free too.",
            ),
            call(
              "fee",
              [31],
              2.5,
              "`fee(31)` should still be 2.5: the free time ends after 30 minutes.",
            ),
            reportShows(
              "KX19 RTA, 08:10 to 08:40: 30 min, $0.00",
              "Monday's report should show the 30-minute stay of KX19 RTA as free.",
            ),
            allPass,
          ],
          hints: [
            "Look at the `if` at the top of `fee`. Which minutes does it treat as free, and which should it?",
            "`<` leaves out the number on the line itself; `<=` takes it in. A comparison that is one step off is an [off-by-one error](/reference/off-by-one-error). See [Booleans and comparisons](/lessons/decisions-and-loops/booleans-and-comparisons).",
            "if (minutes __ FREE_MINUTES) {\n  return 0;\n}",
          ],
        },
      ],
      filesAfter: files("after/free-half-hour"),
    },
    {
      id: "rounding-up",
      title: "Rounding up",
      summary: "Math.round, Math.floor and Math.ceil, and which one a rule asks for.",
      kind: "concept",
      body: mdx("steps/06-rounding-up.mdx"),
      example: { files: files("examples/rounding-up"), mode: "console" },
    },
    {
      id: "started-hours",
      title: "Started hours",
      summary: "A stay of 70 minutes pays for one hour instead of two. Test it, then fix it.",
      kind: "practice",
      body: mdx("steps/07-started-hours.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "test-started-hours",
          text: "Write a test that a stay of 70 minutes pays for two started hours: `fee(70)` should be 5. Run it and watch it fail.",
          checks: [
            testsRan(3),
            catches(
              ["round-hours"],
              "Your new test should pass on a correct car park and fail on one that rounds to the nearest hour.",
            ),
          ],
          hints: [
            "One more test below the last one, again calling `fee` with a number of minutes.",
            "Choose minutes where rounding to the nearest hour and counting started hours give different answers: 70 minutes rounds to 1 hour, but it has started 2. See the Rounding up step.",
            'test("a stay of 70 minutes pays for two started hours", () => {\n  expect(fee(__)).toBe(_);\n});',
          ],
        },
        {
          id: "fix-started-hours",
          text: "Fix `fee` so it charges for every hour a stay has started. Keep the cap: no stay costs more than `DAY_CAP`.",
          checks: [
            call("fee", [70], 5, "`fee(70)` should be 5: 70 minutes start a second hour."),
            call("fee", [61], 5, "`fee(61)` should be 5: one minute into an hour starts it."),
            call("fee", [60], 2.5, "`fee(60)` should still be 2.5: a full hour is one hour."),
            call(
              "fee",
              [620],
              15,
              "`fee(620)` should be 15: a long stay still stops at the cap of `DAY_CAP`.",
            ),
            reportShows(
              "BD63 LMV, 08:45 to 09:55: 70 min, $5.00",
              "Monday's report should charge BD63 LMV for two started hours.",
            ),
            allPass,
          ],
          hints: [
            "The bug is on the line that works out `hours`. Which `Math` method always rounds up?",
            "`Math.round` goes to the nearest whole number, `Math.floor` always down and `Math.ceil` always up. Any part of an hour should count as a whole one. See the Rounding up step.",
            "const hours = Math.____(minutes / 60);",
          ],
        },
      ],
      filesAfter: files("after/started-hours"),
    },
    {
      id: "reading-the-trace",
      title: "Reading the trace",
      summary: "Follow a stack trace to the line that broke, and read missing data safely.",
      kind: "concept",
      body: mdx("steps/08-reading-the-trace.mdx"),
      example: { files: files("examples/reading-the-trace"), mode: "console" },
    },
    {
      id: "the-crash",
      title: "The crash",
      summary: "Pay-by-phone tickets crash the till. Reproduce the crash, then fix it.",
      kind: "practice",
      body: mdx("steps/09-the-crash.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "test-no-permit",
          text: 'Write a test that a ticket with no permit pays the full fee: `price(ticket("10:00", "11:00"))` should be 2.5. Run it and watch it fail with the same TypeError as the report.',
          checks: [
            testsRan(4),
            catches(
              ["permit-crash"],
              "Your new test should pass on a correct car park and fail on one that crashes on a ticket with no permit.",
            ),
          ],
          hints: [
            "The `ticket` helper at the top of the test file makes a ticket with no permit when you leave out its third argument, just like the phone app does.",
            "An error thrown inside a test makes that test fail, so a test can reproduce a crash as well as a wrong answer. Read the [stack trace](/reference/stack-trace) in the report to see which function to call. See the Reading the trace step.",
            'test("a ticket with no permit pays the full fee", () => {\n  const phoneTicket = ______("10:00", "11:00");\n\n  expect(_____(phoneTicket)).toBe(2.5);\n});',
          ],
        },
        {
          id: "fix-no-permit",
          text: "Fix `price` so a ticket with no `permit` field pays the full fee, while residents still pay half.",
          checks: [
            call(
              "price",
              [ticket("10:00", "11:00")],
              2.5,
              "`price` should give a ticket with no permit the full fee, without an error.",
            ),
            call(
              "price",
              [ticket("10:00", "12:00", { permit: { kind: "resident" } })],
              2.5,
              "`price` should still give a resident half the fee.",
            ),
            call(
              "price",
              [ticket("10:00", "12:00", { permit: { kind: "visitor" } })],
              5,
              "`price` should give a visitor permit the full fee.",
            ),
            {
              type: "output",
              mode: "matches",
              expected: "^LR15 OWD, 9:05 to 11:20: (?!failed)",
              flags: "m",
              message:
                "Monday's report should no longer fail on the pay-by-phone ticket of LR15 OWD.",
            },
            allPass,
          ],
          hints: [
            "The top frame of the trace names `price` in `parking.js`. Which part of `ticket.permit.kind` is `undefined` for a phone ticket?",
            "[Optional chaining](/reference/optional-chaining), `a?.b`, gives `undefined` instead of an error when `a` is `null` or `undefined`. `undefined === \"resident\"` is simply false. See the Reading the trace step.",
            'if (ticket.permit__kind === "resident") {\n  return full / 2;\n}',
          ],
        },
      ],
      filesAfter: files("after/the-crash"),
    },
    {
      id: "text-into-numbers",
      title: "Text into numbers",
      summary: "How NaN is born, how it spreads, and how a probe finds where.",
      kind: "concept",
      body: mdx("steps/10-text-into-numbers.mdx"),
      example: { files: files("examples/text-into-numbers"), mode: "console" },
    },
    {
      id: "short-hours",
      title: "One-digit hours",
      summary: "A time such as 9:05 turns into NaN. Test it, then fix it.",
      kind: "practice",
      body: mdx("steps/11-short-hours.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "test-short-hours",
          text: 'Write a test that `toMinutes("9:05")` is 545. Run it and watch it fail.',
          checks: [
            testsRan(5),
            catches(
              ["short-hours"],
              "Your new test should pass on a correct car park and fail on one that cannot read a one-digit hour.",
            ),
          ],
          hints: [
            "Test the smallest piece that goes wrong. The NaN on the receipt starts in `toMinutes`, so call it directly with the phone app's time.",
            "Nine hours and five minutes is 9 × 60 + 5 = 545 minutes after midnight. A [minimal reproduction](/reference/minimal-reproduction) is the smallest input that still shows the bug. See the Text into numbers step.",
            'test("a time with a one-digit hour is read correctly", () => {\n  expect(_________("9:05")).toBe(___);\n});',
          ],
        },
        {
          id: "fix-short-hours",
          text: 'Fix `toMinutes` so it reads the hours and minutes on either side of the `:`, whether the hour has one digit or two.',
          checks: [
            call("toMinutes", ["9:05"], 545, '`toMinutes("9:05")` should be 545.'),
            call(
              "toMinutes",
              ["09:05"],
              545,
              '`toMinutes("09:05")` should still be 545 with a leading zero.',
            ),
            call("toMinutes", ["17:50"], 1070, '`toMinutes("17:50")` should be 1070.'),
            call("toMinutes", ["0:00"], 0, '`toMinutes("0:00")` should be 0: midnight.'),
            reportShows(
              "LR15 OWD, 9:05 to 11:20: 135 min, $7.50",
              "Monday's report should show the phone ticket's stay in minutes and its price.",
            ),
            allPass,
          ],
          hints: [
            'Instead of cutting at fixed positions with `slice`, cut the text where the `:` is, wherever that is.',
            '`"9:05".split(":")` gives `["9", "05"]`, and `.map(Number)` turns each piece into a number. Array destructuring then names the two parts. See [Destructuring, spread and rest](/lessons/arrays-and-objects/destructuring-and-spread).',
            'const [hours, minutes] = clock._____(":").___(Number);\nreturn hours * 60 + minutes;',
          ],
        },
      ],
      filesAfter: files("after/short-hours"),
    },
    {
      id: "probing-a-loop",
      title: "Probing a loop",
      summary: "Print the loop's counter to see which items it really visits.",
      kind: "concept",
      body: mdx("steps/12-probing-a-loop.mdx"),
      example: { files: files("examples/probing-a-loop"), mode: "console" },
    },
    {
      id: "the-till",
      title: "The till",
      summary: "The takings come up one ticket short. Test it, then fix it.",
      kind: "practice",
      body: mdx("steps/13-the-till.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "test-takings",
          text: 'Write a test for `takings`: two tickets, `ticket("10:00", "11:00")` and `ticket("12:00", "14:00")`, should take 7.5 in all. Run it and watch it fail.',
          checks: [
            testsRan(6),
            catches(
              ["till-skips-last"],
              "Your new test should pass on a correct car park and fail on a till that leaves out the last ticket.",
            ),
          ],
          hints: [
            "Make an array of two tickets in the arrange part, call `takings` with it, and check the sum.",
            "One hour costs 2.5 and two hours cost 5, so both tickets together make 7.5. A list of two is the smallest list where leaving out the last item gives a wrong answer that is not 0. See the Probing a loop step.",
            'test("the takings include every ticket", () => {\n  const tickets = [ticket("10:00", "11:00"), ticket("_____", "_____")];\n\n  expect(_______(tickets)).toBe(___);\n});',
          ],
        },
        {
          id: "fix-takings",
          text: "Fix `takings` so it adds up the price of every ticket in the list, the last one included.",
          checks: [
            call(
              "takings",
              [[ticket("10:00", "11:00"), ticket("12:00", "14:00")]],
              7.5,
              "`takings` should add up the prices of both tickets in a list of two.",
            ),
            call(
              "takings",
              [[ticket("10:00", "12:00")]],
              5,
              "`takings` of a list with one ticket should be that ticket's price.",
            ),
            call("takings", [[]], 0, "`takings` of an empty list should be 0."),
            reportShows(
              "Takings: $30.00 from 6 tickets",
              "Monday's takings should be the sum of all six tickets in the report.",
            ),
            allPass,
          ],
          hints: [
            "Read the loop's condition. With 6 tickets, which values of `i` does it visit?",
            "Array indexes run from 0 to `length - 1`, so the condition that visits them all is `i < tickets.length`. A `for...of` loop visits every item with no counter to get wrong. See the Probing a loop step.",
            "for (let i = 0; i < tickets.______; i++) {\n  total += price(tickets[i]);\n}",
          ],
        },
      ],
      filesAfter: files("after/the-till"),
    },
    {
      id: "failing-fast",
      title: "Failing fast",
      summary: "Refuse bad input at once with a guard clause, and test it with toThrow.",
      kind: "concept",
      body: mdx("steps/14-failing-fast.mdx"),
      example: { files: files("examples/failing-fast"), mode: "console" },
    },
    {
      id: "bad-times",
      title: "Times that make no sense",
      summary: "Write the tests first, then make toMinutes refuse bad times.",
      kind: "practice",
      body: mdx("steps/15-bad-times.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "test-bad-times",
          text: 'Write two tests, one for each kind of bad time: `toMinutes("25:00")` (an hour that does not exist) and `toMinutes("noon")` (text that is not a time at all) should each throw a `RangeError`.',
          checks: [
            testsRan(8),
            catches(
              ["no-range-check", "no-format-check"],
              "Your new tests should pass on a car park that refuses both kinds of bad time, and fail when either check is missing.",
            ),
          ],
          hints: [
            "To test that a call throws, wrap it in an arrow function and pass the function to `expect`.",
            "`expect(() => toMinutes(\"25:00\")).toThrow(RangeError)` calls the arrow function for you and passes when it throws that kind of error. Without the arrow, the error would be thrown before `expect` even runs. See the Failing fast step.",
            'test("an hour past 23 is not a time", () => {\n  expect(() => toMinutes("_____")).toThrow(__________);\n});\n\ntest("text that is not a time is refused", () => {\n  expect(() => toMinutes("____")).toThrow(RangeError);\n});',
          ],
        },
        {
          id: "guard-bad-times",
          text: 'Add guard clauses to the top of `toMinutes`: throw a `RangeError` when the text is not one or two digits, a `:` and two digits, or when the hour is above 23 or the minutes above 59. The message must show the bad text in quotes, such as `"25:00" is not a clock time like "09:05".`',
          checks: [
            refuses('25:00', '`toMinutes("25:00")` should throw a RangeError whose message shows `"25:00"` in quotes.'),
            refuses("noon", '`toMinutes("noon")` should throw a RangeError whose message shows `"noon"` in quotes.'),
            refuses("12:60", '`toMinutes("12:60")` should throw a RangeError: minutes go up to 59.'),
            refuses("9.05", '`toMinutes("9.05")` should throw a RangeError: a time needs a `:`.'),
            call("toMinutes", ["9:05"], 545, '`toMinutes("9:05")` should still be 545.'),
            call("toMinutes", ["23:59"], 1439, '`toMinutes("23:59")` should still work: it is the last minute of the day.'),
            allPass,
          ],
          hints: [
            "Two `if` statements at the very top, each with `throw new RangeError(...)`: one tests the shape of the text with a regular expression, the other tests the numbers after the split.",
            '`/^\\d{1,2}:\\d{2}$/.test(clock)` is true only for one or two digits, a colon and two digits. A [guard clause](/reference/guard-clause) refuses bad input before the real work starts. `JSON.stringify("noon")` gives the text with its quotes. See the Failing fast step.',
            'if (!/^\\d{1,2}:\\d{2}$/.test(clock)) {\n  throw new __________(`${JSON.stringify(clock)} is not a clock time like "09:05".`);\n}\nconst [hours, minutes] = clock.split(":").map(Number);\nif (hours > __ || minutes > __) {\n  throw new RangeError(`${JSON.stringify(clock)} is not a clock time like "09:05".`);\n}',
          ],
        },
      ],
      filesAfter: files("after/bad-times"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "A method for bugs, and a test for every one you fix.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking the car park further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Add a guard to stayMinutes: a ticket whose `out` time is before its `in` time should throw a RangeError. Write the test first and watch it fail.",
    "Night stays: the car park now stays open after midnight, so a car in at 22:30 and out at 01:15 stayed 165 minutes. Write the failing test, then change stayMinutes to handle it.",
    "Plant your own bugs: copy parking.js, change one character at a time (a `<` for a `<=`, a `+` for a `-`), and check that at least one test fails for each change. Write a test for every change that slips through.",
  ],
});
