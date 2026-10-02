import { defineLesson, mdx } from "@/lib/content/define";

const ticketEnd =
  '\nconsole.log(isTicketCode("QX-2048"));\nconsole.log(isTicketCode("Seat QX-2048"));\n';

const logTop = 'import { render } from "hoist/card";\n\n// Write parseLogLine(line) below.\n';
const logEnd =
  '\nconst entry = parseLogLine("[12:04:33] WARN Disk almost full");\nrender({ title: entry.level, time: entry.time, message: entry.message });\n';

const predictProgram =
  'const text = "red, green, red";\nconsole.log(text.replace("red", "blue"));\nconsole.log(text.replace(/red/g, "blue"));\nconsole.log(text.match(/re/g).length);\nconsole.log(/^green/.test(text));\nconsole.log("Room 12, Room 7".match(/\\d+/)[0]);\n';

const dayFirstStarter =
  'const text = "Due 2026-10-02, paid 2026-09-28";\nconst dayFirst = text.replace(/(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})/{{flag}}, "{{replacement}}");\nconsole.log(dayFirst);\n';

const priceProgram = (pattern: string) =>
  `function isPrice(text) {\n  return ${pattern}.test(text);\n}\n\nconsole.log(isPrice("4.50"));\nconsole.log(isPrice("12.99"));\nconsole.log(isPrice("4x50"));\nconsole.log(isPrice("4500"));\n`;

export default defineLesson({
  slug: "regular-expressions",
  track: "modern-javascript",
  title: "Regular expressions",
  summary:
    "Describe text patterns with regular expressions: character classes, quantifiers and anchors; test, match and matchAll with named groups; replace with flags g, i and m.",
  minutes: 30,
  access: "pro",
  concepts: ["regular-expressions", "pattern-matching", "capture-groups", "string-methods"],
  glossary: [
    "regular-expression",
    "character-class",
    "quantifier",
    "regex-anchor",
    "regex-flag",
    "capture-group",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-patterns.mdx"),
      example: {
        files: {
          "main.js":
            'const code = /^[A-Z]{2}-\\d{4}$/;\nconsole.log(code.test("AB-1234"));\nconsole.log(code.test("ab-1234"));\nconsole.log(code.test("AB-12345"));\n\nconsole.log(/cat/i.test("Concatenate"));\nconsole.log(/colou?r/.test("color"), /colou?r/.test("colour"));\n\nconst shade = "grey";\nconsole.log(new RegExp(shade).test("a grey sky"));\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "ticket-code",
        type: "code",
        prompt:
          "Ticket codes are two capital letters, a dash and four digits, like `QX-2048`, and nothing else. Write a function `isTicketCode(text)` that returns `true` for a valid code and `false` for anything else, using a regular expression and `test`. `Seat QX-2048` is not a valid code, because it has extra text.",
        mode: "console",
        starter: { "main.js": "// Write isTicketCode(text) below.\n" + ticketEnd },
        solution: {
          "main.js":
            "// Write isTicketCode(text) below.\nfunction isTicketCode(text) {\n  return /^[A-Z]{2}-\\d{4}$/.test(text);\n}\n" +
            ticketEnd,
        },
        wrongExample: {
          "main.js":
            "function isTicketCode(text) {\n  return /[A-Z]{2}-\\d{4}/.test(text);\n}\n" +
            ticketEnd,
        },
        checks: [
          {
            type: "call",
            fn: "isTicketCode",
            args: ["QX-2048"],
            expected: true,
            message: "A code with two capitals, a dash and four digits should be valid.",
          },
          {
            type: "call",
            fn: "isTicketCode",
            args: ["qx-2048"],
            expected: false,
            message: "Small letters should not count as capitals.",
          },
          {
            type: "call",
            fn: "isTicketCode",
            args: ["QX-204"],
            expected: false,
            message: "A code with only three digits should be rejected.",
          },
          {
            type: "call",
            fn: "isTicketCode",
            args: ["Seat QX-2048"],
            expected: false,
            message: "Extra text before the code should make it invalid.",
          },
          {
            type: "call",
            fn: "isTicketCode",
            args: ["QX-20481"],
            expected: false,
            message: "Extra digits after the code should make it invalid.",
          },
        ],
        hints: [
          "Describe the code piece by piece: which characters, and how many of each?",
          "`[A-Z]` is one capital, `\\d` one digit, `{n}` repeats exactly n times, and `^` and `$` pin the pattern to both ends. See the section on patterns and [regex anchor](/reference/regex-anchor).",
          "function isTicketCode(text) {\n  return /_[A-Z]{_}-\\d{_}_/.test(text);\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-matching.mdx"),
      example: {
        files: {
          "main.js":
            'const line = "2026-10-02 WARN Disk 91% full";\nconst match = line.match(/^(?<date>\\S+) (?<level>[A-Z]+) (?<message>.+)$/);\nconsole.log(match[0]);\nconsole.log(match.groups.level);\nconsole.log(match.groups.message);\n\nconsole.log("Rooms 12, 7 and 30".match(/\\d+/g));\nconsole.log("no digits here".match(/\\d+/g));\n\nfor (const found of "a=1, b=22".matchAll(/(?<key>\\w+)=(?<value>\\d+)/g)) {\n  console.log(found.groups.key, found.groups.value);\n}\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "parse-log-line",
        type: "code",
        prompt:
          "Log lines look like `[12:04:33] WARN Disk almost full`: a time in square brackets, a space, a level in capitals, a space, then the message. Write `parseLogLine(line)` that returns an object `{ time, level, message }` using a regular expression with named groups. For a line in any other format it returns `null`. The card then shows the parsed line.",
        mode: "canvas",
        starter: { "main.js": logTop + logEnd },
        solution: {
          "main.js":
            logTop +
            "function parseLogLine(line) {\n  const match = line.match(/^\\[(?<time>\\d\\d:\\d\\d:\\d\\d)\\] (?<level>[A-Z]+) (?<message>.+)$/);\n  if (match === null) {\n    return null;\n  }\n  const { time, level, message } = match.groups;\n  return { time, level, message };\n}\n" +
            logEnd,
        },
        wrongExample: {
          "main.js":
            logTop +
            "function parseLogLine(line) {\n  const match = line.match(/^\\[(?<time>\\d\\d:\\d\\d:\\d\\d)\\] (?<level>[A-Z]+) (?<message>.+)$/);\n  const { time, level, message } = match.groups;\n  return { time, level, message };\n}\n" +
            logEnd,
        },
        checks: [
          {
            type: "call",
            fn: "parseLogLine",
            args: ["[12:04:33] WARN Disk almost full"],
            expected: { time: "12:04:33", level: "WARN", message: "Disk almost full" },
            message: "A log line should be split into its time, level and message.",
          },
          {
            type: "call",
            fn: "parseLogLine",
            args: ["[09:00:00] INFO Backup done"],
            expected: { time: "09:00:00", level: "INFO", message: "Backup done" },
            message: "Any time, level and message in the same format should work.",
          },
          {
            type: "call",
            fn: "parseLogLine",
            args: ["Disk almost full"],
            expected: null,
            message: "A line that is not in the log format should give null, without an error.",
          },
          {
            type: "helperCalls",
            helper: "hoist/card",
            predicate: "cardShows",
            args: [{ title: "WARN", time: "12:04:33", message: "Disk almost full" }],
            message: "The card should show the level, time and message of the sample line.",
          },
        ],
        hints: [
          "Write the pattern from left to right: an escaped `[`, the time, an escaped `]`, a space, the level, a space, the rest.",
          "`(?<name>...)` names a group, and `match.groups.name` reads it. `match` gives `null` when the line does not fit. See the section on matching and [capture group](/reference/capture-group).",
          "const match = line.match(/^\\[(?<____>\\d\\d:\\d\\d:\\d\\d)\\] (?<_____>[A-Z]+) (?<_______>.+)$/);\nif (match === ____) {\n  return null;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "replace-and-match",
        type: "predict",
        prompt:
          "Read the program and type the five lines it prints. Watch which calls have the `g` flag and which patterns are anchored.",
        mode: "console",
        starter: { "main.js": predictProgram },
        solution: { "main.js": predictProgram },
        answer: "blue, green, red\nblue, green, blue\n3\nfalse\n12",
        wrongAnswer: "blue, green, blue\nblue, green, blue\n2\ntrue\n12",
        hints: [
          "A plain string pattern and a regex without `g` both stop after the first match.",
          "`match` with `g` gives every match as an array; `^` means the very start of the text. See the section on replacing and [regex flag](/reference/regex-flag).",
          "blue, green, ___\nblue, green, ____\n_\n_____\n__",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-replace-and-flags.mdx"),
      example: {
        files: {
          "main.js":
            'const dates = "Due 2026-10-02, paid 2026-09-28";\nconsole.log(dates.replace(/(\\d{4})-(\\d{2})-(\\d{2})/, "$3/$2/$1"));\nconsole.log(dates.replace(/(?<y>\\d{4})-(?<m>\\d{2})-(?<d>\\d{2})/g, "$<d>/$<m>/$<y>"));\n\nconst list = "- milk\\n- eggs\\nnote: buy soon\\n- bread";\nconsole.log(list.match(/^- \\w+$/gm));\nconsole.log(list.match(/^- \\w+$/g));\n\nconsole.log("Tea, TEA or tea?".replace(/tea/gi, "cocoa"));\n',
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "day-first",
        type: "blanks",
        prompt:
          "Fill in the blanks so that every date in `text` is rewritten from year-month-day to day.month.year, using the named groups. The program should print `Due 02.10.2026, paid 28.09.2026`.",
        mode: "console",
        starter: { "main.js": dayFirstStarter },
        solution: {
          "main.js": dayFirstStarter
            .replace("{{flag}}", "g")
            .replace("{{replacement}}", () => "$<day>.$<month>.$<year>"),
        },
        blanks: [
          { id: "flag", answer: "g" },
          { id: "replacement", answer: "$<day>.$<month>.$<year>", accept: ["$3.$2.$1"] },
        ],
        wrongExample: {
          "main.js": dayFirstStarter
            .replace("{{flag}}", "")
            .replace("{{replacement}}", () => "$<day>.$<month>.$<year>"),
        },
        checks: [
          {
            type: "value",
            name: "dayFirst",
            expected: "Due 02.10.2026, paid 28.09.2026",
            message: "dayFirst should have both dates rewritten with the day first.",
          },
        ],
        hints: [
          "One blank decides how many dates are replaced; the other says what each date becomes.",
          "The `g` flag replaces every match. In the replacement, `$<name>` puts back the text of a named group. See the section on replacing and [regex flag](/reference/regex-flag).",
          'text.replace(/(?<year>\\d{4})-(?<month>\\d{2})-(?<day>\\d{2})/_, "$<___>.$<_____>.$<____>")',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "price-dot",
        type: "fix",
        prompt:
          "`isPrice(text)` should accept one or more digits, a full stop and exactly two digits, such as `4.50`. It accepts `4x50` and `4500` too. Fix the pattern so the program prints `true`, `true`, `false` and `false`.",
        mode: "console",
        starter: { "main.js": priceProgram("/^\\d+.\\d{2}$/") },
        solution: { "main.js": priceProgram("/^\\d+\\.\\d{2}$/") },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "true\ntrue\nfalse\nfalse",
            message: "Only the two real prices should be accepted.",
          },
          {
            type: "call",
            fn: "isPrice",
            args: ["10,99"],
            expected: false,
            message: "A comma in place of the full stop should be rejected.",
          },
        ],
        hints: [
          "Which piece of the pattern matches the `x` in `4x50`?",
          "In a regex, `.` matches any character. A backslash in front makes it match a real full stop. See the section on patterns and [character class](/reference/character-class).",
          "return /^\\d+_.\\d{2}$/.test(text);",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "anchored-digits",
      prompt: 'What is `/^\\d{3}$/.test("1234")`?',
      options: [
        {
          id: "a",
          text: "`false`",
          explanation:
            "Right. The anchors demand exactly three digits from start to end, and there are four.",
        },
        {
          id: "b",
          text: "`true`",
          explanation: "No. Without ^ and $ it would be true, because 123 appears inside.",
        },
        {
          id: "c",
          text: '`"123"`',
          explanation: "No. test only answers true or false. match gives the text.",
        },
        {
          id: "d",
          text: "A SyntaxError",
          explanation: "No. The pattern is valid.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "replace-all-flag",
      prompt: "Which flag makes `replace` change every match instead of only the first?",
      options: [
        {
          id: "a",
          text: "`g`",
          explanation: "Right. g stands for global: every match in the text.",
        },
        {
          id: "b",
          text: "`i`",
          explanation: "No. i ignores the difference between capitals and small letters.",
        },
        {
          id: "c",
          text: "`m`",
          explanation: "No. m makes ^ and $ work at the start and end of every line.",
        },
        {
          id: "d",
          text: "None: replace always changes every match",
          explanation: "No. Without g, replace stops after the first match.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "match-global",
      prompt: 'What does `"a1b22".match(/\\d+/g)` give?',
      options: [
        {
          id: "a",
          text: '`["1", "22"]`',
          explanation: "Right. + takes as many digits as it can, and g collects every match.",
        },
        {
          id: "b",
          text: '`["1", "2", "2"]`',
          explanation:
            "No. That is what `/\\d/g` gives. The `+` joins neighbouring digits into one match.",
        },
        {
          id: "c",
          text: "`[1, 22]`",
          explanation: "No. Matches are always strings. Use Number to turn them into numbers.",
        },
        {
          id: "d",
          text: '`"1"`',
          explanation: "No. With g, match gives an array of all matches.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "read-named-group",
      prompt:
        '`const m = "Ada 36".match(/(?<name>\\w+) (?<age>\\d+)/);` Which expression gives `"36"`?',
      options: [
        {
          id: "a",
          text: "`m.groups.age`",
          explanation: "Right. Named groups live in the groups object of the match.",
        },
        {
          id: "b",
          text: "`m.age`",
          explanation: "No. The match array itself has no age property; look inside groups.",
        },
        {
          id: "c",
          text: "`m[0]`",
          explanation: "No. Item 0 is the whole match, Ada 36.",
        },
        {
          id: "d",
          text: "`m.groups.name`",
          explanation: "No. That gives Ada.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "what-dot-matches",
      prompt: "In a regular expression, what does `.` match?",
      options: [
        {
          id: "a",
          text: "Any one character except a line break",
          explanation: "Right. Write `\\.` to match a real full stop.",
        },
        {
          id: "b",
          text: "A full stop only",
          explanation: "No. Only an escaped `\\.` means a full stop.",
        },
        {
          id: "c",
          text: "Any number of characters",
          explanation: "No. It matches exactly one; add a quantifier such as + for more.",
        },
        {
          id: "d",
          text: "The end of the text",
          explanation: "No. That is the job of the $ anchor.",
        },
      ],
      correct: ["a"],
    },
  ],
});
