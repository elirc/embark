import { defineProject, files, mdx } from "@/lib/content/define";

/**
 * The page (index.html) is given whole, and main.js's first 34 lines connect the learner's
 * functions to it (DOM code belongs to track 5). Learners only write pure functions below.
 */
const scaffold = [
  { file: "index.html", fromLine: 1, toLine: 40 },
  { file: "main.js", fromLine: 1, toLine: 34 },
];

/** A call check: calling `fn` with `args` returns `expected`. */
const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  message,
});

/** A dom check: after typing `value` into the password box, `selector` passes the assertion. */
const afterTyping = (
  value: string,
  selector: string,
  assertion: { text: string } | { class: string },
  message: string,
) => ({
  type: "dom" as const,
  selector,
  ...assertion,
  events: [{ type: "input" as const, selector: "#password", value }],
  message,
});

export default defineProject({
  slug: "password-strength",
  track: "functions",
  title: "Password strength meter",
  pitch:
    "Build the meter that rates a password while you type. The page and its wiring are ready; your job is the logic. You will write small functions that each answer one yes-or-no question about a password, loop over its characters with early returns, turn three copied loops into one reusable helper, and combine the answers into a score, a label and a helpful tip. Every function you write makes another part of the page come alive.",
  minutes: 150,
  access: "pro",
  concepts: [
    "functions",
    "booleans",
    "return-values",
    "early-return",
    "for-loops",
    "string-indexes",
    "pure-functions",
  ],
  prerequisites: [
    "functions/declaring-and-calling",
    "functions/parameters-and-return",
    "functions/pure-functions",
    "decisions-and-loops/booleans-and-comparisons",
    "decisions-and-loops/if-else",
    "decisions-and-loops/logical-operators",
    "decisions-and-loops/for-loops",
    "first-steps/strings",
  ],
  mode: "dom",
  helpers: [],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a meter that rates a password as you type.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Boolean functions, loops over characters, early return and combining results.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished meter and type a few passwords into it.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom" },
    },
    {
      id: "yes-or-no-functions",
      title: "Yes-or-no functions",
      summary: "Functions that return true or false, and how your file is laid out.",
      kind: "concept",
      body: mdx("steps/04-yes-or-no-functions.mdx"),
      example: {
        files: {
          "main.js":
            'function isTeen(age) {\n  return age >= 13 && age <= 19;\n}\n\nconsole.log(isTeen(15));\nconsole.log(isTeen(21));\n\nif (isTeen(16)) {\n  console.log("Teen ticket");\n}\n',
        },
        mode: "console",
      },
    },
    {
      id: "the-length-rule",
      title: "The length rule",
      summary: "Return true when a password is long enough.",
      kind: "practice",
      body: mdx("steps/05-the-length-rule.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "min-length",
          text: "Make `hasMinLength(password)` return `true` when the password has at least `MIN_LENGTH` characters, and `false` otherwise.",
          checks: [
            call(
              "hasMinLength",
              ["abcdefgh"],
              true,
              "A password of exactly 8 characters should pass the length rule.",
            ),
            call(
              "hasMinLength",
              ["abcdefg"],
              false,
              "A password of 7 characters should fail the length rule.",
            ),
            call(
              "hasMinLength",
              ["sunflower seeds"],
              true,
              "A long password should pass the length rule.",
            ),
            afterTyping(
              "blue kettle",
              "#rule-length",
              { class: "met" },
              "Typing a long password should tick the length rule on the page.",
            ),
          ],
          hints: [
            "Compare the password's length with `MIN_LENGTH`. The comparison itself is already `true` or `false`.",
            "Every string has a [length](/reference/length). A comparison such as `a >= b` gives a [boolean](/reference/boolean), which you can return directly. See the Yes-or-no functions step.",
            "function hasMinLength(password) {\n  return ________.______ >= __________;\n}",
          ],
        },
      ],
      filesAfter: files("after/the-length-rule"),
    },
    {
      id: "looping-over-characters",
      title: "Looping over characters",
      summary: "Visit each character with a for loop, and return as soon as you know.",
      kind: "concept",
      body: mdx("steps/06-looping-over-characters.mdx"),
      example: {
        files: {
          "main.js":
            'const word = "moon";\nfor (let i = 0; i < word.length; i++) {\n  console.log(i, word[i]);\n}\n\nfunction hasVowel(word) {\n  for (let i = 0; i < word.length; i++) {\n    if ("aeiou".includes(word[i])) {\n      return true;\n    }\n  }\n  return false;\n}\n\nconsole.log(hasVowel("sky"));\nconsole.log(hasVowel("rhythm and blues"));\n',
        },
        mode: "console",
      },
    },
    {
      id: "the-digit-rule",
      title: "The digit rule",
      summary: "Loop over the password and return true at the first digit.",
      kind: "practice",
      body: mdx("steps/07-the-digit-rule.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "has-digit",
          text: "Make `hasDigit(password)` loop over the characters and return `true` at the first one that is in `DIGITS`, or `false` when there is none.",
          checks: [
            call(
              "hasDigit",
              ["room101"],
              true,
              "A password with digits should pass the digit rule.",
            ),
            call(
              "hasDigit",
              ["abc9"],
              true,
              "A digit in the very last place should count too, so the loop must reach the end.",
            ),
            call(
              "hasDigit",
              ["7"],
              true,
              "A password that is a single digit should pass the digit rule.",
            ),
            call(
              "hasDigit",
              ["seven"],
              false,
              "A password with no digits should fail the digit rule.",
            ),
            call("hasDigit", [""], false, "An empty password has no digits, so it should fail."),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "loop", kind: "any" },
              within: "hasDigit",
              message: "Look at the characters one by one with a loop inside `hasDigit`.",
            },
            afterTyping(
              "abc4",
              "#rule-digit",
              { class: "met" },
              "Typing a password with a digit should tick the digit rule on the page.",
            ),
          ],
          hints: [
            "Return `true` from inside the loop as soon as you find a digit. Return `false` only after the loop.",
            "`password[i]` is the character at [index](/reference/index) `i`, and `DIGITS.includes(character)` tells you whether it is a digit. A [for loop](/reference/for-loop) from 0 while `i < password.length` visits every character. See the Looping over characters step.",
            "function hasDigit(password) {\n  for (let i = 0; i < ________.______; i++) {\n    if (DIGITS.________(password[_])) {\n      return ____;\n    }\n  }\n  return _____;\n}",
          ],
        },
      ],
      filesAfter: files("after/the-digit-rule"),
    },
    {
      id: "one-helper-many-rules",
      title: "One helper, many rules",
      summary: "Write the loop once and pass the part that changes as an argument.",
      kind: "concept",
      body: mdx("steps/08-one-helper-many-rules.mdx"),
      example: {
        files: {
          "main.js":
            'function containsAny(text, characters) {\n  for (let i = 0; i < text.length; i++) {\n    if (characters.includes(text[i])) {\n      return true;\n    }\n  }\n  return false;\n}\n\nfunction hasVowel(word) {\n  return containsAny(word, "aeiou");\n}\n\nfunction hasSpace(text) {\n  return containsAny(text, " ");\n}\n\nconsole.log(hasVowel("sky"), hasVowel("sea"));\nconsole.log(hasSpace("hot dog"), hasSpace("hotdog"));\n',
        },
        mode: "console",
      },
    },
    {
      id: "capitals-and-symbols",
      title: "Capitals and symbols",
      summary: "Write containsAny once, then use it for the capital and symbol rules.",
      kind: "practice",
      body: mdx("steps/09-capitals-and-symbols.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "contains-any",
          text: "Write `containsAny(password, characters)`, then make `hasUpper(password)` return `containsAny` called with `CAPITALS`.",
          checks: [
            call(
              "containsAny",
              ["hello", "ol"],
              true,
              "`containsAny` should return true when a character of the first string is in the second.",
            ),
            call(
              "containsAny",
              ["hello", "xyz"],
              false,
              "`containsAny` should return false when no character of the first string is in the second.",
            ),
            call(
              "containsAny",
              ["", "abc"],
              false,
              "`containsAny` should return false for an empty first string.",
            ),
            call(
              "hasUpper",
              ["helLo"],
              true,
              "A password with a capital should pass the capital rule.",
            ),
            call(
              "hasUpper",
              ["hello"],
              false,
              "A password with no capitals should fail the capital rule.",
            ),
            afterTyping(
              "Abc",
              "#rule-upper",
              { class: "met" },
              "Typing a password with a capital should tick the capital rule on the page.",
            ),
          ],
          hints: [
            "`containsAny` is your `hasDigit` loop with `characters` in place of `DIGITS`.",
            "A [parameter](/reference/parameter) can hold the part of the job that changes between calls. `hasUpper` then only needs one line: return what `containsAny` returns. See the One helper, many rules step.",
            "function containsAny(password, characters) {\n  for (let i = 0; i < password.length; i++) {\n    if (__________.includes(password[i])) {\n      return true;\n    }\n  }\n  return false;\n}\n\nfunction hasUpper(password) {\n  return ___________(password, ________);\n}",
          ],
        },
        {
          id: "has-symbol",
          text: "Make `hasSymbol(password)` return `containsAny` called with `SYMBOLS`.",
          checks: [
            call(
              "hasSymbol",
              ["abc!"],
              true,
              "A password with a symbol should pass the symbol rule.",
            ),
            call("hasSymbol", ["#1"], true, "A symbol at the start should count too."),
            call(
              "hasSymbol",
              ["a b c"],
              false,
              "Letters and spaces are not symbols, so this password should fail the symbol rule.",
            ),
            afterTyping(
              "wow!",
              "#rule-symbol",
              { class: "met" },
              "Typing a password with a symbol should tick the symbol rule on the page.",
            ),
          ],
          hints: [
            "It is the same one line as `hasUpper`, with a different constant.",
            "Reuse your [function](/reference/function) instead of writing another loop: the only difference is the string of characters you pass.",
            "function hasSymbol(password) {\n  return containsAny(password, _______);\n}",
          ],
        },
      ],
      filesAfter: files("after/capitals-and-symbols"),
    },
    {
      id: "combining-results",
      title: "Combining results",
      summary: "Count how many boolean checks pass with a counter.",
      kind: "concept",
      body: mdx("steps/10-combining-results.mdx"),
      example: {
        files: {
          "main.js":
            'function isLong(word) {\n  return word.length >= 6;\n}\n\nfunction hasDoubleLetter(word) {\n  for (let i = 1; i < word.length; i++) {\n    if (word[i] === word[i - 1]) {\n      return true;\n    }\n  }\n  return false;\n}\n\nfunction wordScore(word) {\n  let points = 0;\n  if (isLong(word)) {\n    points++;\n  }\n  if (hasDoubleLetter(word)) {\n    points++;\n  }\n  return points;\n}\n\nconsole.log(wordScore("cat"));\nconsole.log(wordScore("kitten"));\nconsole.log(wordScore("tree"));\n',
        },
        mode: "console",
      },
    },
    {
      id: "the-score",
      title: "The score",
      summary: "Count the rules a password meets and fill the meter.",
      kind: "practice",
      body: mdx("steps/11-the-score.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "count-the-rules",
          text: "Make `score(password)` return how many of the four rules the password meets, by calling your four rule functions.",
          checks: [
            call("score", ["abcdefgh"], 1, "A long password with nothing else should score 1."),
            call(
              "score",
              ["Abcdefg1"],
              3,
              "A long password with a capital and a digit should score 3.",
            ),
            call("score", ["Abcdefg1!"], 4, "A password that meets every rule should score 4."),
            call(
              "score",
              ["A1!"],
              3,
              "A short password with a capital, a digit and a symbol should score 3: every rule counts separately.",
            ),
            afterTyping(
              "Abcdefg1",
              "#points",
              { text: "Score: 3 out of 4" },
              "Typing a password should update the score line on the page.",
            ),
          ],
          hints: [
            "Start a counter at 0, add 1 for each rule function that returns true, then return the counter.",
            "Use a `let` variable as an [accumulator](/reference/accumulator), and a separate `if` for each rule, not `else if`, so every rule is checked. `points++` adds 1. See the Combining results step.",
            "function score(password) {\n  let points = _;\n  if (hasMinLength(password)) {\n    points++;\n  }\n  if (________(password)) {\n    points++;\n  }\n  // ... the same for hasUpper and hasSymbol\n  return ______;\n}",
          ],
        },
      ],
      filesAfter: files("after/the-score"),
    },
    {
      id: "choosing-with-early-returns",
      title: "Choosing with early returns",
      summary: "Pick one answer with a chain of returns, and handle special cases first.",
      kind: "concept",
      body: mdx("steps/12-choosing-with-early-returns.mdx"),
      example: {
        files: {
          "main.js":
            'function sizeName(cm) {\n  if (cm <= 0) {\n    return "Unknown";\n  }\n  if (cm < 150) {\n    return "Small";\n  }\n  if (cm < 175) {\n    return "Medium";\n  }\n  return "Large";\n}\n\nconsole.log(sizeName(120));\nconsole.log(sizeName(160));\nconsole.log(sizeName(190));\nconsole.log(sizeName(0));\n',
        },
        mode: "console",
      },
    },
    {
      id: "label-and-guard",
      title: "A label and a guard",
      summary: "Name each score, and give passwords with a banned word a score of 0.",
      kind: "practice",
      body: mdx("steps/13-label-and-guard.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "label-the-score",
          text: "Make `label(points)` return `Weak` for 0 or 1, `Fair` for 2, `Good` for 3 and `Strong` for 4.",
          checks: [
            call("label", [0], "Weak", "A score of 0 should be labelled as in the step's table."),
            call("label", [1], "Weak", "A score of 1 should be labelled as in the step's table."),
            call("label", [2], "Fair", "A score of 2 should be labelled as in the step's table."),
            call("label", [3], "Good", "A score of 3 should be labelled as in the step's table."),
            call("label", [4], "Strong", "A score of 4 should be labelled as in the step's table."),
            afterTyping(
              "abc",
              "#verdict",
              { text: "Weak" },
              "Typing a short, simple password should show its label on the page.",
            ),
          ],
          hints: [
            "Check the lowest scores first and return as soon as one matches. The last line catches the score that is left.",
            "Each `return` ends the function at once, an [early return](/reference/early-return), so a chain of `if` statements that each return needs no `else`. See the Choosing with early returns step.",
            'function label(points) {\n  if (points <= _) {\n    return "____";\n  }\n  if (points === _) {\n    return "____";\n  }\n  if (points === _) {\n    return "____";\n  }\n  return "______";\n}',
          ],
        },
        {
          id: "banned-word-guard",
          text: "Write `hasBannedWord(password)`, true when the password contains `password` in any capitals, and add a guard clause to `score` that returns 0 for it.",
          checks: [
            call(
              "hasBannedWord",
              ["myPassWord"],
              true,
              "The banned word should be found whatever capitals it is written in.",
            ),
            call(
              "hasBannedWord",
              ["pass word"],
              false,
              "A password without the whole banned word should not count as banned.",
            ),
            call(
              "score",
              ["Password1!"],
              0,
              "A password that contains the banned word should score 0, even if it meets every rule.",
            ),
            call(
              "score",
              ["Abcdefg1!"],
              4,
              "Passwords without the banned word should still be scored by the four rules.",
            ),
            afterTyping(
              "Password1!",
              "#verdict",
              { text: "Weak" },
              "Typing a password with the banned word should show the lowest label on the page.",
            ),
          ],
          hints: [
            "Make the password lower case first, then look for the word. In `score`, the guard goes before the counting.",
            "`toLowerCase()` and `includes()` are [methods](/reference/method) of every string. A guard clause is an `if` at the top of a function that returns early. See the Choosing with early returns step.",
            'function hasBannedWord(password) {\n  return password.___________().________("password");\n}\n\nfunction score(password) {\n  if (_____________(password)) {\n    return _;\n  }\n  let points = 0;\n  // ...',
          ],
        },
      ],
      filesAfter: files("after/label-and-guard"),
    },
    {
      id: "the-first-missing-thing",
      title: "The first missing thing",
      summary: "Ask the opposite question with !, and let the order of checks decide.",
      kind: "concept",
      body: mdx("steps/14-the-first-missing-thing.mdx"),
      example: {
        files: {
          "main.js":
            'function hasTicket(bag) {\n  return bag.includes("ticket");\n}\n\nfunction hasKeys(bag) {\n  return bag.includes("keys");\n}\n\nfunction nextItem(bag) {\n  if (!hasTicket(bag)) {\n    return "Pack your ticket.";\n  }\n  if (!hasKeys(bag)) {\n    return "Pack your keys.";\n  }\n  return "Ready to go.";\n}\n\nconsole.log(nextItem("phone"));\nconsole.log(nextItem("phone ticket"));\nconsole.log(nextItem("keys ticket"));\n',
        },
        mode: "console",
      },
    },
    {
      id: "the-next-tip",
      title: "The next tip",
      summary: "Return a tip for the first rule the password breaks.",
      kind: "practice",
      body: mdx("steps/15-the-next-tip.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "next-tip",
          text: "Make `nextTip(password)` return the tip for the first problem in the step's table, or `All four rules are met.` when there is none.",
          checks: [
            call(
              "nextTip",
              ["abc"],
              "Use at least 8 characters.",
              "A short password should get the length tip, worded as in the table.",
            ),
            call(
              "nextTip",
              ["abcdefgh"],
              "Add a digit.",
              "A long password with no digit should get the digit tip, worded as in the table.",
            ),
            call(
              "nextTip",
              ["abcdefg1"],
              "Add a capital letter.",
              "A password with no capital should get the capital tip, worded as in the table.",
            ),
            call(
              "nextTip",
              ["Abcdefg1"],
              "Add a symbol, such as # or %.",
              "A password with no symbol should get the symbol tip, worded as in the table.",
            ),
            call(
              "nextTip",
              ["Abcdefg1!"],
              "All four rules are met.",
              "A password that meets every rule should get the last line of the table.",
            ),
            call(
              "nextTip",
              ["Password1!"],
              "Leave out the word password.",
              "The banned word should be the first problem `nextTip` checks for.",
            ),
            afterTyping(
              "sunflower",
              "#tip",
              { text: "Add a digit." },
              "Typing a password should show its tip on the page.",
            ),
          ],
          hints: [
            "Use one `if` per row of the table, in the same order, each returning its tip. Ask each rule the opposite question with `!`.",
            "`!` turns a [boolean](/reference/boolean) round, so `!hasDigit(password)` is true when the digit is missing. The first `return` that runs wins. See the step called The first missing thing.",
            'function nextTip(password) {\n  if (_____________(password)) {\n    return "Leave out the word password.";\n  }\n  if (!____________(password)) {\n    return "Use at least 8 characters.";\n  }\n  // ... digit, capital and symbol, each with !\n  return "All four rules are met.";\n}',
          ],
        },
      ],
      filesAfter: files("after/the-next-tip"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Boolean functions, loops with early returns, helpers and combined results.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your meter further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Rewrite hasDigit as one line that calls containsAny, and check that the page behaves the same.",
    "Give passwords of 14 characters or more a bonus point, and update label and the meter for a score of 5.",
    "Write hasRepeats(password) for three identical characters in a row, and use it as a second guard in score.",
  ],
});
