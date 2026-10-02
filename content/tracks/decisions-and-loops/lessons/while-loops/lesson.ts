import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "while-loops",
  track: "decisions-and-loops",
  title: "while loops",
  summary:
    "Repeat a block of code while a condition is true: count with a counter, loop until a value changes enough, and spot loops that never end.",
  minutes: 25,
  access: "pro",
  concepts: ["loops", "while-loops", "counters", "increment", "infinite-loops"],
  glossary: ["loop", "while-loop", "iteration", "increment", "decrement", "infinite-loop"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-repeating.mdx"),
      example: {
        files: {
          "main.js":
            'let count = 3;\nwhile (count > 0) {\n  console.log(count);\n  count--;\n}\nconsole.log("Lift off!");\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "even-numbers",
        type: "code",
        prompt:
          "Use a while loop to print the even numbers from 2 up to and including 10, one per line. Start a counter at 2 and move it on by 2 in every iteration.",
        mode: "console",
        starter: { "main.js": "// Print 2, 4, 6, 8 and 10 with a while loop.\n" },
        solution: {
          "main.js":
            "// Print 2, 4, 6, 8 and 10 with a while loop.\nlet n = 2;\nwhile (n <= 10) {\n  console.log(n);\n  n += 2;\n}\n",
        },
        wrongExample: {
          "main.js": "let n = 2;\nwhile (n < 10) {\n  console.log(n);\n  n += 2;\n}\n",
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "2\n4\n6\n8\n10",
            message:
              "The console should show the even numbers from 2 up to and including 10, one per line.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "loop", kind: "while" },
            message: "Let a while loop do the repeating.",
          },
        ],
        hints: [
          "Which value should the counter start at, and how far should it move each time?",
          "A while loop repeats its block while the condition is true, and `<=` includes the end value. Move the counter with `+= 2`. See the section on repeating with while and [while loop](/reference/while-loop).",
          "let n = _;\nwhile (n __ 10) {\n  console.log(_);\n  n += _;\n}",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-changing-conditions.mdx"),
      example: {
        files: {
          "main.js":
            "let height = 2;\nlet weeks = 0;\nwhile (height < 50) {\n  height *= 2;\n  weeks++;\n}\nconsole.log(`After ${weeks} weeks the vine is ${height} cm tall.`);\n",
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "tripling",
        type: "predict",
        prompt:
          "Read the program and type every line it prints, in order. Look closely at where the `console.log` sits: before or after the change? Then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            'let n = 1;\nwhile (n < 20) {\n  n = n * 3;\n  console.log(n);\n}\nconsole.log("end", n);\n',
        },
        solution: {
          "main.js":
            'let n = 1;\nwhile (n < 20) {\n  n = n * 3;\n  console.log(n);\n}\nconsole.log("end", n);\n',
        },
        answer: "3\n9\n27\nend 27",
        wrongAnswer: "3\n9\nend 9",
        hints: [
          "Follow n: write down its value every time the condition is checked.",
          "The condition is only checked at the top. When n is 9 the condition is still true, so the block runs once more, all the way through. See the section on conditions that change and [iteration](/reference/iteration).",
          "3\n9\n__\nend __",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "stuck-loop",
        type: "fix",
        prompt:
          "This program should find out how many times 7 fits into 50 by taking 7 away until less than 7 is left. It should print `7 fits 7 times, 1 left over.` Instead it runs until Hoist stops it. Find the bug and fix it.",
        mode: "console",
        starter: {
          "main.js":
            "let left = 50;\nlet times = 0;\nwhile (left >= 7) {\n  times++;\n}\nconsole.log(`7 fits ${times} times, ${left} left over.`);\n",
        },
        solution: {
          "main.js":
            "let left = 50;\nlet times = 0;\nwhile (left >= 7) {\n  times++;\n  left -= 7;\n}\nconsole.log(`7 fits ${times} times, ${left} left over.`);\n",
        },
        wrongExample: {
          "main.js":
            "let left = 50;\nlet times = 0;\nwhile (left >= 7) {\n  times++;\n  left--;\n}\nconsole.log(`7 fits ${times} times, ${left} left over.`);\n",
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "7 fits 7 times, 1 left over.",
            message:
              "The console should show how many times 7 fits into 50 and how much is left over.",
          },
        ],
        hints: [
          "Read the error: which loop never ends? Which variable does its condition check?",
          "The condition watches `left`, but nothing in the block changes `left`, so the loop never ends. Each iteration should take one 7 away. See the section on loops that never end and [infinite loop](/reference/infinite-loop).",
          "while (left >= 7) {\n  times++;\n  left __ _;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "doubling-jar",
        type: "blanks",
        prompt:
          "A savings jar starts with 1 coin, and the number of coins doubles every day. Fill in the blanks so the loop keeps going while there are fewer than 100 coins, and in each iteration doubles the coins and adds 1 to the day count. The program should print `7 days, 128 coins`.",
        mode: "console",
        starter: {
          "main.js":
            "let coins = 1;\nlet days = 0;\nwhile (coins {{test}} 100) {\n  coins {{grow}} 2;\n  days{{step}};\n}\nconsole.log(`${days} days, ${coins} coins`);\n",
        },
        solution: {
          "main.js":
            "let coins = 1;\nlet days = 0;\nwhile (coins < 100) {\n  coins *= 2;\n  days++;\n}\nconsole.log(`${days} days, ${coins} coins`);\n",
        },
        blanks: [
          { id: "test", answer: "<" },
          { id: "grow", answer: "*=" },
          { id: "step", answer: "++", accept: [" += 1"] },
        ],
        wrongExample: {
          "main.js":
            "let coins = 1;\nlet days = 0;\nwhile (coins < 100) {\n  coins += 2;\n  days++;\n}\nconsole.log(`${days} days, ${coins} coins`);\n",
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "7 days, 128 coins",
            message:
              "The console should show how many days it took and how many coins the jar ended with.",
          },
        ],
        hints: [
          "The first blank decides when to keep going. The other two change coins and days.",
          "`*=` multiplies a variable and stores the result; `++` adds 1. See the section on repeating with while and [increment](/reference/increment).",
          "while (coins _ 100) {\n  coins _= 2;\n  days__;\n}",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "bus-boarding",
        type: "code",
        prompt:
          "A bus has 40 free seats, and groups of 6 people board one group at a time. A group can only board while at least 6 seats are free. Write a while loop that, for every group that boards, takes 6 away from `seats` and adds 1 to `groups`. The last line already prints the result: for 40 seats it is `6 groups boarded, 4 seats left.` Let the loop work it out; do not type the numbers yourself.",
        mode: "console",
        starter: {
          "main.js":
            "let seats = 40;\nlet groups = 0;\n// Board the groups here.\n\nconsole.log(`${groups} groups boarded, ${seats} seats left.`);\n",
        },
        solution: {
          "main.js":
            "let seats = 40;\nlet groups = 0;\n// Board the groups here.\nwhile (seats >= 6) {\n  seats -= 6;\n  groups++;\n}\n\nconsole.log(`${groups} groups boarded, ${seats} seats left.`);\n",
        },
        wrongExample: {
          "main.js":
            "let seats = 40;\nlet groups = 0;\nwhile (seats > 0) {\n  seats -= 6;\n  groups++;\n}\n\nconsole.log(`${groups} groups boarded, ${seats} seats left.`);\n",
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "loop", kind: "while" },
            message: "Board the groups with a while loop.",
          },
          {
            type: "value",
            name: "groups",
            expected: 6,
            message: "groups should count only the groups that found 6 free seats.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "6 groups boarded, 4 seats left.",
            message: "The console should show the number of groups and the seats still free.",
          },
          {
            type: "noHardcode",
            name: "groups",
            mustDeriveFrom: ["seats"],
            message: "Count groups with the loop, so it changes when the number of seats changes.",
          },
        ],
        hints: [
          "Keep boarding while there is room for a whole group. What should the condition compare?",
          "The condition must stay true while at least 6 seats are free. Inside the block, change both seats and groups, or the loop never ends. See the section on conditions that change and [while loop](/reference/while-loop).",
          "while (seats __ 6) {\n  seats -= _;\n  groups__;\n}",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "when-condition-checked",
      prompt: "When does a while loop check its condition?",
      options: [
        {
          id: "a",
          text: "Before every iteration, including the first",
          explanation:
            "Right. The condition is checked at the top each time, so a false condition can even skip the block completely.",
        },
        {
          id: "b",
          text: "Only once, before the first iteration",
          explanation:
            "No. If it were checked only once, a loop whose condition starts true could never stop.",
        },
        {
          id: "c",
          text: "After every line inside the block",
          explanation:
            "No. The block always runs to its closing bracket; only then does the loop go back and check.",
        },
        {
          id: "d",
          text: "Only after the last iteration",
          explanation:
            "No. The loop cannot know which iteration is the last without checking the condition each time.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "zero-iterations",
      prompt:
        "How many numbers does this print? `let n = 10; while (n < 5) { console.log(n); n++; }`",
      options: [
        {
          id: "a",
          text: "None",
          explanation:
            "Right. `10 < 5` is false the first time it is checked, so the block never runs.",
        },
        {
          id: "b",
          text: "One",
          explanation:
            "No. A while loop checks before running the block, not after, so it does not run once first.",
        },
        {
          id: "c",
          text: "Five",
          explanation: "No. The loop would need n to start below 5 for that.",
        },
        {
          id: "d",
          text: "It never stops printing",
          explanation:
            "No. The condition is false from the start, so nothing is printed and the loop ends at once.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "what-plus-plus-does",
      prompt: "What does `score++;` do?",
      options: [
        {
          id: "a",
          text: "Adds 1 to score and stores the result in score",
          explanation: "Right. It is the short form of `score = score + 1`, an increment.",
        },
        {
          id: "b",
          text: "Adds 2 to score",
          explanation: "No. Two plus signs still add only 1.",
        },
        {
          id: "c",
          text: "Works out score + 1 without changing score",
          explanation:
            "No. `++` changes the variable, which is why it only works on a variable declared with `let`.",
        },
        {
          id: "d",
          text: "Prints score in the console",
          explanation: "No. Only console.log prints.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "which-never-ends",
      prompt: "Which of these loops never ends?",
      options: [
        {
          id: "a",
          text: "`let i = 0; while (i < 3) { i++; }`",
          explanation: "No. i grows by 1 each time, so after three iterations `i < 3` is false.",
        },
        {
          id: "b",
          text: "`let i = 0; while (i < 3) { console.log(i); }`",
          explanation:
            "Right. Nothing in the block changes i, so `i < 3` stays true forever: an infinite loop.",
        },
        {
          id: "c",
          text: "`let i = 5; while (i > 0) { i--; }`",
          explanation: "No. i counts down to 0, and then `i > 0` is false.",
        },
        {
          id: "d",
          text: "`let i = 0; while (i > 3) { i++; }`",
          explanation:
            "No. `0 > 3` is false at the start, so this loop makes no iterations at all.",
        },
      ],
      correct: ["b"],
    },
    {
      id: "when-to-use-while",
      prompt: "When is a while loop the natural choice?",
      options: [
        {
          id: "a",
          text: "When you repeat until something happens and do not know in advance how many iterations it takes",
          explanation:
            "Right. Like the vine that doubles until it reaches 50 cm: the loop finds the number of weeks for you.",
        },
        {
          id: "b",
          text: "Only when a counter goes up by exactly 1",
          explanation:
            "No. The condition can watch any value, and a counter can move by any step, up or down.",
        },
        {
          id: "c",
          text: "When a block must run exactly once",
          explanation: "No. Code that runs once needs no loop at all.",
        },
        {
          id: "d",
          text: "When the block must run at least once even if the condition is false",
          explanation: "No. A while loop checks first, so a false condition means zero iterations.",
        },
      ],
      correct: ["a"],
    },
  ],
});
