import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "numbers",
  track: "first-steps",
  title: "Numbers and arithmetic",
  summary:
    "Calculate with arithmetic operators, control the order with brackets, use the remainder operator, update numbers with += and round decimals.",
  minutes: 25,
  access: "free",
  concepts: ["numbers", "arithmetic", "operator-precedence", "remainder", "rounding", "variables"],
  glossary: [
    "operator",
    "arithmetic-operator",
    "expression",
    "operator-precedence",
    "remainder",
    "compound-assignment",
    "math",
    "nan",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-arithmetic.mdx"),
      example: {
        files: {
          "main.js":
            'console.log(7 + 2, 7 - 2, 7 * 2, 7 / 2, 7 ** 2);\n\nconst length = 6;\nconst width = 4;\nconst area = length * width;\nconsole.log("Area:", area);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "rug-area",
        type: "code",
        prompt:
          "The starter declares the `length` and `width` of a rug in metres. Declare a `const` called `area` that multiplies them, then print `Area: 24` using the variable. Work the area out from the two variables; do not type `24` yourself.",
        mode: "console",
        starter: {
          "main.js":
            "const length = 6;\nconst width = 4;\n// Work out the area below, then print it.\n",
        },
        solution: {
          "main.js":
            'const length = 6;\nconst width = 4;\n// Work out the area below, then print it.\nconst area = length * width;\nconsole.log("Area:", area);\n',
        },
        wrongExample: {
          "main.js":
            'const length = 6;\nconst width = 4;\nconst area = 24;\nconsole.log("Area:", area);\n',
        },
        checks: [
          {
            type: "value",
            name: "area",
            expected: 24,
            message:
              "There should be a variable called area that holds the length times the width.",
          },
          {
            type: "noHardcode",
            name: "area",
            mustDeriveFrom: ["length", "width"],
            message: "Work area out from length and width, so it stays right when they change.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Area: 24",
            message: "The console should show the label and the area.",
          },
        ],
        hints: [
          "Which operator multiplies two numbers?",
          "A calculation can use variable names instead of numbers, and its result can be stored in a new variable. See the section on arithmetic and [arithmetic operator](/reference/arithmetic-operator).",
          'const area = ______ * _____;\nconsole.log("Area:", ____);',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-order-and-remainder.mdx"),
      example: {
        files: {
          "main.js":
            "console.log(2 + 3 * 4);\nconsole.log((2 + 3) * 4);\nconsole.log(17 % 5);\nconsole.log(12 % 4);\nconsole.log(7 % 2);\n",
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "order-of-operations",
        type: "predict",
        prompt:
          "Work out each line in your head, following operator precedence. Type the four numbers the program prints, one per line, then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            "console.log(2 + 3 * 4);\nconsole.log((2 + 3) * 4);\nconsole.log(10 - 4 - 3);\nconsole.log(17 % 5);\n",
        },
        solution: {
          "main.js":
            "console.log(2 + 3 * 4);\nconsole.log((2 + 3) * 4);\nconsole.log(10 - 4 - 3);\nconsole.log(17 % 5);\n",
        },
        answer: "14\n20\n3\n2",
        wrongAnswer: "20\n20\n9\n3",
        hints: [
          "Two of the lines are not worked out from left to right.",
          "`*`, `/` and `%` go before `+` and `-`; brackets go first of all; operators at the same level go left to right. See [operator precedence](/reference/operator-precedence) and [remainder](/reference/remainder).",
          "1_\n2_\n_\n_",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "minutes-and-seconds",
        type: "code",
        prompt:
          "A song lasts `totalSeconds` seconds. Work out how many whole minutes and leftover seconds that is. Store them in variables called `minutes` and `seconds`, then print them as `3 min 20 s`. Calculate both from `totalSeconds`; do not type 3 or 20 yourself.",
        mode: "console",
        starter: {
          "main.js":
            "const totalSeconds = 200;\n// Work out minutes and seconds, then print them.\n",
        },
        solution: {
          "main.js":
            'const totalSeconds = 200;\n// Work out minutes and seconds, then print them.\nconst seconds = totalSeconds % 60;\nconst minutes = (totalSeconds - seconds) / 60;\nconsole.log(minutes, "min", seconds, "s");\n',
        },
        wrongExample: {
          "main.js":
            'const totalSeconds = 200;\nconst seconds = totalSeconds % 60;\nconst minutes = totalSeconds / 60;\nconsole.log(minutes, "min", seconds, "s");\n',
        },
        checks: [
          {
            type: "value",
            name: "seconds",
            expected: 20,
            message: "seconds should hold the seconds left over after the whole minutes.",
          },
          {
            type: "value",
            name: "minutes",
            expected: 3,
            message: "minutes should hold the number of whole minutes, with no fraction left.",
          },
          {
            type: "noHardcode",
            name: "minutes",
            mustDeriveFrom: ["totalSeconds"],
            message:
              "Work minutes out from totalSeconds, so it changes when the song length changes.",
          },
          {
            type: "noHardcode",
            name: "seconds",
            mustDeriveFrom: ["totalSeconds"],
            message:
              "Work seconds out from totalSeconds, so it changes when the song length changes.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "3 min 20 s",
            message: "The console should show the minutes and seconds in the format from the task.",
          },
        ],
        hints: [
          "Start with the seconds. Which operator gives what is left over after dividing by 60?",
          "`totalSeconds % 60` is the leftover seconds. Take those away from the total and what remains divides exactly by 60. Use brackets so the subtraction happens first. See the section on order and remainder.",
          'const seconds = totalSeconds % __;\nconst minutes = (____________ - _______) / 60;\nconsole.log(minutes, "min", seconds, "s");',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-updating-and-rounding.mdx"),
      example: {
        files: {
          "main.js":
            'let score = 100;\nscore += 10;\nscore -= 5;\nscore *= 2;\nscore /= 3;\nconsole.log(score);\n\nconsole.log(0.1 + 0.2);\nconsole.log(Math.round(2.6), Math.floor(2.6), Math.ceil(2.1));\nconsole.log("apple" * 2, 10 / 0);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "average-score",
        type: "fix",
        prompt:
          "This program should print the average of three scores: add them up, then divide by 3. The scores average `8`, but the program prints `18`. Fix the calculation, changing as little as you can.",
        mode: "console",
        starter: {
          "main.js":
            'const first = 6;\nconst second = 9;\nconst third = 9;\nconst average = first + second + third / 3;\nconsole.log("Average:", average);\n',
        },
        solution: {
          "main.js":
            'const first = 6;\nconst second = 9;\nconst third = 9;\nconst average = (first + second + third) / 3;\nconsole.log("Average:", average);\n',
        },
        wrongExample: {
          "main.js":
            'const first = 6;\nconst second = 9;\nconst third = 9;\nconst average = first + (second + third) / 3;\nconsole.log("Average:", average);\n',
        },
        checks: [
          {
            type: "value",
            name: "average",
            expected: 8,
            message: "average should be the sum of all three scores, divided by 3.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Average: 8",
            message: "The console should show the label and the average.",
          },
        ],
        hints: [
          "Which operation happens first in `first + second + third / 3`?",
          "Division goes before addition, so only `third` is divided. Brackets make the addition happen first. See the section on order and remainder.",
          "const average = (_____ + ______ + _____) / 3;",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "savings-jar",
        type: "blanks",
        prompt:
          "Fill in the two operators. First put 20 more into the jar, then double what is in it. When it works, the program prints `Savings: 140`.",
        mode: "console",
        starter: {
          "main.js":
            'let savings = 50;\nsavings {{add}} 20; // put in 20 more\nsavings {{double}} 2; // then double it\nconsole.log("Savings:", savings);\n',
        },
        solution: {
          "main.js":
            'let savings = 50;\nsavings += 20; // put in 20 more\nsavings *= 2; // then double it\nconsole.log("Savings:", savings);\n',
        },
        blanks: [
          { id: "add", answer: "+=" },
          { id: "double", answer: "*=" },
        ],
        wrongExample: {
          "main.js":
            'let savings = 50;\nsavings = 20; // put in 20 more\nsavings *= 2; // then double it\nconsole.log("Savings:", savings);\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Savings: 140",
            message: "The console should show the savings after both changes.",
          },
          {
            type: "value",
            name: "savings",
            expected: 140,
            message: "savings should hold the amount after adding 20 and then doubling.",
          },
        ],
        hints: [
          "A plain `=` would throw away the 50 that is already in the jar.",
          "Compound assignment combines an operator with `=`: `+=` adds to the variable and `*=` multiplies it. See [compound assignment](/reference/compound-assignment).",
          "savings _= 20;\nsavings _= 2;",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "remainder-of-ten",
      prompt: "What is `10 % 3`?",
      options: [
        {
          id: "a",
          text: "`1`",
          explanation: "Right. 3 goes into 10 three times (9), with 1 left over.",
        },
        {
          id: "b",
          text: "`3`",
          explanation: "No. 3 is how many times 3 fits into 10. % gives what is left over.",
        },
        {
          id: "c",
          text: "`3.3333333333333335`",
          explanation: "No. That is 10 / 3. The % operator gives the remainder.",
        },
        {
          id: "d",
          text: "`0`",
          explanation: "No. 0 would mean 3 divides 10 exactly, and it does not.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "precedence-result",
      prompt: "What does `2 + 3 * 2` give?",
      options: [
        {
          id: "a",
          text: "`8`",
          explanation: "Right. Multiplication goes first: 3 * 2 is 6, then 2 + 6 is 8.",
        },
        {
          id: "b",
          text: "`10`",
          explanation: "No. That works from left to right, but * goes before +.",
        },
        {
          id: "c",
          text: "`12`",
          explanation: "No. Check which operation goes first: only the 3 is multiplied by 2.",
        },
        {
          id: "d",
          text: "`7`",
          explanation: "No. Multiplication goes first, giving 2 + 6.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "plus-equals",
      prompt: "After `let points = 4;` and then `points += 3;`, what does `points` hold?",
      options: [
        {
          id: "a",
          text: "`7`",
          explanation: "Right. `+=` adds 3 to the current value, 4.",
        },
        {
          id: "b",
          text: "`3`",
          explanation: "No. That is what `points = 3` would do. `+=` adds to the old value.",
        },
        {
          id: "c",
          text: "`43`",
          explanation: "No. Both values are numbers, so they are added, not joined.",
        },
        {
          id: "d",
          text: "`4`",
          explanation: "No. The second line changes points.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "what-nan-means",
      prompt: "Your program prints `NaN`. What does that usually mean?",
      options: [
        {
          id: "a",
          text: "Maths was done on a value that is not a number, such as text or undefined",
          explanation:
            "Right. NaN means 'not a number', the result of maths with no numeric answer.",
        },
        {
          id: "b",
          text: "The result was too big to print",
          explanation: "No. A huge result prints as a big number or Infinity, not NaN.",
        },
        {
          id: "c",
          text: "The variable is null",
          explanation: "No. null prints as null. NaN is a special number value.",
        },
        {
          id: "d",
          text: "The program stopped with an error",
          explanation:
            "No. NaN is a value, so the program keeps running. That is why it is easy to miss.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "rounding-down",
      prompt: "What does `Math.floor(7.9)` give?",
      options: [
        {
          id: "a",
          text: "`7`",
          explanation: "Right. Math.floor always rounds down to the whole number below.",
        },
        {
          id: "b",
          text: "`8`",
          explanation: "No. That is what Math.round or Math.ceil would give.",
        },
        {
          id: "c",
          text: "`7.9`",
          explanation: "No. Math.floor removes the decimal part by rounding down.",
        },
        {
          id: "d",
          text: '`"7"`',
          explanation: "No. The result is a number, not text.",
        },
      ],
      correct: ["a"],
    },
  ],
});
