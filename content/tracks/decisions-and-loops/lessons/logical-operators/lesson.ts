import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "logical-operators",
  track: "decisions-and-loops",
  title: "Logical operators",
  summary:
    "Combine conditions with && (and), || (or) and ! (not), test ranges, avoid the two classic mistakes, and guard risky code with short-circuit evaluation.",
  minutes: 25,
  access: "pro",
  concepts: ["logical-operators", "booleans", "conditionals", "operator-precedence"],
  glossary: ["logical-operator", "short-circuit-evaluation", "operator-precedence"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-and-or-not.mdx"),
      example: {
        files: {
          "main.js":
            "const hasTicket = true;\nconst doorsOpen = false;\nconsole.log(hasTicket && doorsOpen);\nconsole.log(hasTicket || doorsOpen);\nconsole.log(!doorsOpen);\n\nconst height = 135;\nconst tallEnough = height >= 120;\nconst notTooTall = height <= 200;\nconsole.log(tallEnough && notTooTall);\nconsole.log(height >= 120 && height <= 200);\n",
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "ride-height",
        type: "code",
        prompt:
          "A ride is open to anyone from 120 to 200 centimetres tall, both included. Declare a `const` called `canRide` that is `true` when `height` is in that range, and `false` otherwise. Then print it after a label, so the console shows `Can ride: true`.",
        mode: "console",
        starter: {
          "main.js":
            "const height = 135;\n// Declare canRide below, then print it after the label.\n",
        },
        solution: {
          "main.js":
            'const height = 135;\n// Declare canRide below, then print it after the label.\nconst canRide = height >= 120 && height <= 200;\nconsole.log("Can ride:", canRide);\n',
        },
        wrongExample: {
          "main.js":
            'const height = 135;\nconst canRide = height >= 120 || height <= 200;\nconsole.log("Can ride:", canRide);\n',
        },
        checks: [
          {
            type: "value",
            name: "canRide",
            expected: true,
            message: "canRide should be true for a height inside the range.",
          },
          {
            type: "noHardcode",
            name: "canRide",
            mustDeriveFrom: ["height"],
            message:
              "Work canRide out from height and check both ends of the range, so it changes when height leaves the range.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Can ride: true",
            message: "The console should show the label and then the value of canRide.",
          },
        ],
        hints: [
          "There are two tests: tall enough, and not too tall. Both must pass.",
          "`&&` gives `true` only when both sides are true, and each side can be a comparison. See the section on and, or and not and [logical operator](/reference/logical-operator).",
          'const canRide = height __ 120 && height __ 200;\nconsole.log("Can ride:", canRide);',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-combining-conditions.mdx"),
      example: {
        files: {
          "main.js":
            'const day = "Saturday";\nconst raining = false;\nif ((day === "Saturday" || day === "Sunday") && !raining) {\n  console.log("The market is outside today.");\n} else {\n  console.log("The market is in the hall today.");\n}\n\nconst x = 140;\nconsole.log(20 <= x <= 100);\nconsole.log(x >= 20 && x <= 100);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "lamp-logic",
        type: "predict",
        prompt:
          "Read the program and type the four lines it prints, in order. Then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            "const isDark = true;\nconst someoneHome = false;\nconst switchOn = true;\nconsole.log(isDark && someoneHome);\nconsole.log(isDark || someoneHome);\nconsole.log(!switchOn || isDark);\nconsole.log(isDark && !someoneHome && switchOn);\n",
        },
        solution: {
          "main.js":
            "const isDark = true;\nconst someoneHome = false;\nconst switchOn = true;\nconsole.log(isDark && someoneHome);\nconsole.log(isDark || someoneHome);\nconsole.log(!switchOn || isDark);\nconsole.log(isDark && !someoneHome && switchOn);\n",
        },
        answer: "false\ntrue\ntrue\ntrue",
        wrongAnswer: "false\ntrue\nfalse\ntrue",
        hints: [
          "Work out each line on its own. Replace every name with its value first.",
          "`&&` needs both sides true, `||` needs one, and `!` flips the value right after it before `&&` or `||` are worked out. See the section on and, or and not and [logical operator](/reference/logical-operator).",
          "false\ntrue\n____\ntrue",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "water-level",
        type: "fix",
        prompt:
          "A tank is safe when it holds from 20 to 100 litres. With 12 litres, this program says the level is fine. Fix the range test so the console shows `Water level ok: false`, changing as little as you can.",
        mode: "console",
        starter: {
          "main.js":
            "const water = 12;\nconst inRange = 20 <= water <= 100;\nconsole.log(`Water level ok: ${inRange}`);\n",
        },
        solution: {
          "main.js":
            "const water = 12;\nconst inRange = 20 <= water && water <= 100;\nconsole.log(`Water level ok: ${inRange}`);\n",
        },
        checks: [
          {
            type: "value",
            name: "inRange",
            expected: false,
            message: "With 12 litres, inRange should be false.",
          },
          {
            type: "noHardcode",
            name: "inRange",
            mustDeriveFrom: ["water"],
            message: "inRange should change when the amount of water moves into the range.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Water level ok: false",
            message: "The console should show the label and then the value of inRange.",
          },
        ],
        hints: [
          "Work out `20 <= water` first. What is left to compare with 100?",
          "JavaScript cannot chain comparisons. Write each end of the range as its own comparison and join them with `&&`. See the section on combining conditions and [logical operator](/reference/logical-operator).",
          "const inRange = 20 <= water __ _____ <= 100;",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "weekend-rate",
        type: "code",
        prompt:
          'Bike hire costs 10 coins a day, or 15 at the weekend. Below the comment, add an if statement that sets `rate` to `15` when `day` is `"Saturday"` or `"Sunday"`. The console should then show `Rate: 15`.',
        mode: "console",
        starter: {
          "main.js":
            'const day = "Sunday";\nlet rate = 10;\n// Change rate for the weekend here.\n\nconsole.log(`Rate: ${rate}`);\n',
        },
        solution: {
          "main.js":
            'const day = "Sunday";\nlet rate = 10;\n// Change rate for the weekend here.\nif (day === "Saturday" || day === "Sunday") {\n  rate = 15;\n}\nconsole.log(`Rate: ${rate}`);\n',
        },
        wrongExample: {
          "main.js":
            'const day = "Sunday";\nlet rate = 10;\nif (day === "Saturday" || "Sunday") {\n  rate = 15;\n}\nconsole.log(`Rate: ${rate}`);\n',
        },
        checks: [
          {
            type: "value",
            name: "rate",
            expected: 15,
            message: "On a Sunday, rate should be 15.",
          },
          {
            type: "noHardcode",
            name: "rate",
            mustDeriveFrom: ["day"],
            message:
              "On any other day, rate should stay 10, so compare day with each weekend day in full.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Rate: 15",
            message: "The console should show the weekend rate after the label.",
          },
        ],
        hints: [
          "The condition needs two comparisons, one for each weekend day.",
          'Each side of `||` must be a full comparison: in `day === "Saturday" || "Sunday"` the right side is only a string. See the section on combining conditions and [logical operator](/reference/logical-operator).',
          'if (day === "________" || day === "______") {\n  rate = __;\n}',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-short-circuit.mdx"),
      example: {
        files: {
          "main.js":
            'const nickname = undefined;\nconst longName = nickname !== undefined && nickname.length > 8;\nconsole.log(longName);\n\nconst city = "Valparaiso";\nconsole.log(city !== undefined && city.length > 8);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "alarm-rule",
        type: "blanks",
        prompt:
          "The house alarm should ring when the door is open, the alarm is set, and the owner is not at home. Fill in the two blanks so that `ring` follows that rule.",
        mode: "console",
        starter: {
          "main.js":
            'const doorOpen = true;\nconst alarmSet = true;\nconst ownerHome = false;\nconst ring = doorOpen {{and}} alarmSet && {{not}}ownerHome;\nconsole.log("Ring the alarm:", ring);\n',
        },
        solution: {
          "main.js":
            'const doorOpen = true;\nconst alarmSet = true;\nconst ownerHome = false;\nconst ring = doorOpen && alarmSet && !ownerHome;\nconsole.log("Ring the alarm:", ring);\n',
        },
        blanks: [
          { id: "and", answer: "&&" },
          { id: "not", answer: "!" },
        ],
        wrongExample: {
          "main.js":
            'const doorOpen = true;\nconst alarmSet = true;\nconst ownerHome = false;\nconst ring = doorOpen && alarmSet && ownerHome;\nconsole.log("Ring the alarm:", ring);\n',
        },
        checks: [
          {
            type: "value",
            name: "ring",
            expected: true,
            message: "With the door open, the alarm set and nobody at home, ring should be true.",
          },
          {
            type: "noHardcode",
            name: "ring",
            mustDeriveFrom: ["doorOpen", "alarmSet", "ownerHome"],
            message: "Work ring out from the three facts, so it changes when they change.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Ring the alarm: true",
            message: "The console should show the label and then the value of ring.",
          },
        ],
        hints: [
          "All three facts must hold at once. Which fact must be false for the alarm to ring?",
          "`&&` joins facts that must all be true, and `!` in front of a boolean flips it. See the section on and, or and not and [logical operator](/reference/logical-operator).",
          "const ring = doorOpen __ alarmSet && _ownerHome;",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "true-and-false",
      prompt: "What does `true && false` give?",
      options: [
        {
          id: "a",
          text: "`false`",
          explanation: "Right. `&&` is only true when both sides are true.",
        },
        {
          id: "b",
          text: "`true`",
          explanation: "No. That would be `true || false`: `||` needs only one true side.",
        },
        {
          id: "c",
          text: "`undefined`",
          explanation: "No. With a boolean on each side, `&&` gives back a boolean.",
        },
        {
          id: "d",
          text: "An error",
          explanation: "No. Combining two booleans with `&&` is always allowed.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "teen-range",
      prompt: "Which condition is true only when `age` is from 13 to 19, both included?",
      options: [
        {
          id: "a",
          text: "`age >= 13 && age <= 19`",
          explanation: "Right. Both ends must hold, so they are joined with `&&`.",
        },
        {
          id: "b",
          text: "`age >= 13 || age <= 19`",
          explanation:
            "No. Every number is either at least 13 or at most 19, so this is always true.",
        },
        {
          id: "c",
          text: "`13 <= age <= 19`",
          explanation:
            "No. JavaScript compares `13 <= age` first, then compares that boolean with 19, which is always true.",
        },
        {
          id: "d",
          text: "`age > 13 && age < 19`",
          explanation: "No. This leaves out 13 and 19 themselves.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "or-string",
      prompt:
        'Why is `if (day === "Saturday" || "Sunday")` a bug when you want to test for the weekend?',
      options: [
        {
          id: "a",
          text: 'The right side is just the string `"Sunday"`, not a comparison with `day`',
          explanation:
            "Right. A non-empty string counts as a yes, so the condition passes on every day. Write `day ===` on both sides.",
        },
        {
          id: "b",
          text: "`||` cannot be used with strings",
          explanation: "No. `||` works with any values; the problem is what is on its right side.",
        },
        {
          id: "c",
          text: "It should use `&&` instead of `||`",
          explanation:
            "No. A day cannot be Saturday and Sunday at once, so `&&` would never be true.",
        },
        {
          id: "d",
          text: "There is no bug",
          explanation: "No. Try it with `day` set to a weekday: the block still runs.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "and-before-or",
      prompt: "In `a || b && c`, which part is worked out first?",
      options: [
        {
          id: "a",
          text: "`b && c`",
          explanation:
            "Right. `&&` comes before `||`, just as `*` comes before `+`. Add brackets to make it clear.",
        },
        {
          id: "b",
          text: "`a || b`",
          explanation:
            "No. Left to right only applies to operators at the same level; `&&` is a level above `||`.",
        },
        {
          id: "c",
          text: "Whichever is written first",
          explanation: "No. Operator precedence decides, not position.",
        },
        {
          id: "d",
          text: "None; JavaScript stops with an error without brackets",
          explanation: "No. The expression is valid, but brackets would make it easier to read.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "guard",
      prompt:
        "With `const name = undefined;`, what does `name !== undefined && name.length > 3` give?",
      options: [
        {
          id: "a",
          text: "`false`, and `name.length` is never read",
          explanation:
            "Right. The left side is false, so short-circuit evaluation skips the right side.",
        },
        {
          id: "b",
          text: "A TypeError, because undefined has no length",
          explanation:
            "No. That would happen if the sides were swapped. Here the right side never runs.",
        },
        {
          id: "c",
          text: "`true`",
          explanation: "No. `name !== undefined` is false, so the whole `&&` is false.",
        },
        {
          id: "d",
          text: "`undefined`",
          explanation: "No. `&&` gives back the side it stopped at, which is the boolean `false`.",
        },
      ],
      correct: ["a"],
    },
  ],
});
