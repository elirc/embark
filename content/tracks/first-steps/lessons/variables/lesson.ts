import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "variables",
  track: "first-steps",
  title: "Variables with let and const",
  summary:
    "Give values names with const and let, change a let variable by reassigning it, and learn the rules that keep variables working.",
  minutes: 25,
  access: "free",
  concepts: ["variables", "const", "let", "assignment"],
  glossary: [
    "variable",
    "declaration",
    "keyword",
    "const",
    "let",
    "assignment",
    "reassignment",
    "camel-case",
  ],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-naming-values.mdx"),
      example: {
        files: {
          "main.js":
            'const planet = "Mars";\nconsole.log(planet);\nconsole.log("Next stop:", planet);\nconsole.log("planet");\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "name-the-pet",
        type: "code",
        prompt:
          "Create a variable called `petName` with `const`, holding the string `Biscuit`. Then print the pet's name by using the variable, not by typing the text a second time.",
        mode: "console",
        starter: { "main.js": "// Declare petName on the next line, then print it.\n" },
        solution: {
          "main.js":
            '// Declare petName on the next line, then print it.\nconst petName = "Biscuit";\nconsole.log(petName);\n',
        },
        wrongExample: {
          "main.js": 'const petName = "Biscuit";\nconsole.log("petName");\n',
        },
        checks: [
          {
            type: "value",
            name: "petName",
            expected: "Biscuit",
            message: "There should be a variable called petName that holds the pet's name.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Biscuit",
            message: "The console should show the value stored in petName.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "petName", kind: "const" },
            message: "Declare petName with const, because the name never changes.",
          },
        ],
        hints: [
          "You need two lines: one that creates the variable and one that prints it.",
          "A declaration is `const`, the name, `=`, then the value. To print a variable, write its name without quotes. See the first section and [variable](/reference/variable).",
          'const _______ = "_______";\nconsole.log(_______);',
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/02-let-and-reassignment.mdx"),
      example: {
        files: {
          "main.js":
            'let score = 0;\nconsole.log("Score:", score);\nscore = 10;\nconsole.log("Score:", score);\nscore = score + 5;\nconsole.log("Score:", score);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "lives-left",
        type: "predict",
        prompt:
          "Read the program line by line, keeping track of the value in `lives`. Type the three lines it prints, then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            'let lives = 3;\nconsole.log(lives);\nlives = lives - 1;\nconsole.log(lives);\nlives = 5;\nconsole.log("Lives:", lives);\n',
        },
        solution: {
          "main.js":
            'let lives = 3;\nconsole.log(lives);\nlives = lives - 1;\nconsole.log(lives);\nlives = 5;\nconsole.log("Lives:", lives);\n',
        },
        answer: "3\n2\nLives: 5",
        wrongAnswer: "3\n3\nLives: 5",
        hints: [
          "Write the value of `lives` next to each line as you read down.",
          "Each `console.log` prints the value `lives` holds at that moment. A reassignment replaces the old value. See [reassignment](/reference/reassignment).",
          "3\n_\nLives: _",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "const-or-let",
        type: "blanks",
        prompt:
          "Fill in each blank with `const` or `let`. The speed limit never changes, but the speed does. When it works, the program prints `90 of 120`.",
        mode: "console",
        starter: {
          "main.js":
            '{{first}} speedLimit = 120;\n{{second}} speed = 40;\nspeed = 90;\nconsole.log(speed, "of", speedLimit);\n',
        },
        solution: {
          "main.js":
            'const speedLimit = 120;\nlet speed = 40;\nspeed = 90;\nconsole.log(speed, "of", speedLimit);\n',
        },
        blanks: [
          { id: "first", answer: "const" },
          { id: "second", answer: "let" },
        ],
        wrongExample: {
          "main.js":
            'const speedLimit = 120;\nconst speed = 40;\nspeed = 90;\nconsole.log(speed, "of", speedLimit);\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "90 of 120",
            message: "The console should show the new speed and then the limit.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "speedLimit", kind: "const" },
            message: "speedLimit never changes, so declare it with const.",
          },
        ],
        hints: [
          "Which of the two variables is reassigned further down?",
          "A variable that gets a new value later needs `let`. Everything else should use `const`. See the section on let and reassignment, and [const](/reference/const).",
          "c____ speedLimit = 120;\nl__ speed = 40;",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/03-rules-of-the-road.mdx"),
      example: {
        files: {
          "main.js":
            'const pricePerTicket = 12;\nconst tickets = 3;\nconsole.log("Total:", pricePerTicket * tickets);\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "step-counter",
        type: "fix",
        prompt:
          "This step counter should print the steps before and after a walk: `Steps: 0`, then `Steps: 250`. It prints the first line, then stops with an error. Fix the bug, changing as little as you can.",
        mode: "console",
        starter: {
          "main.js":
            'const steps = 0;\nconsole.log("Steps:", steps);\nsteps = 250;\nconsole.log("Steps:", steps);\n',
        },
        solution: {
          "main.js":
            'let steps = 0;\nconsole.log("Steps:", steps);\nsteps = 250;\nconsole.log("Steps:", steps);\n',
        },
        wrongExample: {
          "main.js":
            'let steps = 0;\nconsole.log("Steps:", steps);\nlet steps = 250;\nconsole.log("Steps:", steps);\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Steps: 0\nSteps: 250",
            message: "The program should print the step count before and after the walk.",
          },
        ],
        hints: [
          "Read the error message. Which line tries to change a value?",
          "A variable that is reassigned must be declared with `let`, not `const`. Do not declare it a second time. See the section on let and reassignment, and [let](/reference/let).",
          '___ steps = 0;\nconsole.log("Steps:", steps);\nsteps = 250;',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "running-total",
        type: "code",
        prompt:
          "Write a program that keeps a running total. Declare `total` with `let`, starting at `0`. Then reassign it twice: first add `4` for a notebook, then add `2` for a pen. Finally print `Total: 6`, using the variable for the number.",
        mode: "console",
        starter: { "main.js": "// Declare total, add the two prices, then print it.\n" },
        solution: {
          "main.js":
            '// Declare total, add the two prices, then print it.\nlet total = 0;\ntotal = total + 4;\ntotal = total + 2;\nconsole.log("Total:", total);\n',
        },
        wrongExample: {
          "main.js":
            'const total = 0;\ntotal = total + 4;\ntotal = total + 2;\nconsole.log("Total:", total);\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Total: 6",
            message: "The console should show the label and the total of both prices.",
          },
          {
            type: "value",
            name: "total",
            expected: 6,
            message: "The variable total should hold the sum of both prices at the end.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "total", kind: "let" },
            message: "Declare total with let, because its value changes.",
          },
        ],
        hints: [
          "Four lines: declare, add the notebook, add the pen, print.",
          "To add to a variable, reassign it using its own value on the right of `=`. See the section on let and reassignment, and [assignment](/reference/assignment).",
          'let total = _;\ntotal = total + _;\ntotal = _____ + 2;\nconsole.log("Total:", _____);',
        ],
      },
    },
  ],
  quiz: [
    {
      id: "keyword-for-changing-values",
      prompt:
        "You need a variable for a score that goes up during a game. Which keyword should declare it?",
      options: [
        {
          id: "a",
          text: "`let`",
          explanation: "Right. The score is reassigned as the game goes on, so it needs let.",
        },
        {
          id: "b",
          text: "`const`",
          explanation: "No. A const can never be reassigned, so the score could not go up.",
        },
        {
          id: "c",
          text: "`typeof`",
          explanation: "No. typeof tells you a value's type; it does not create variables.",
        },
        {
          id: "d",
          text: "`score`",
          explanation:
            "No. score is a good name for the variable, but you still need a keyword before it.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "what-equals-does",
      prompt: "What does `=` do in `let speed = 40;`?",
      options: [
        {
          id: "a",
          text: "It stores the value on the right in the variable on the left",
          explanation: "Right. That is assignment. Read it as 'speed becomes 40'.",
        },
        {
          id: "b",
          text: "It checks whether speed is equal to 40",
          explanation: "No. A single `=` stores a value. Comparing values comes in track 2.",
        },
        {
          id: "c",
          text: "It prints 40",
          explanation: "No. Nothing is printed until you call console.log.",
        },
        {
          id: "d",
          text: "It makes speed and 40 the same type",
          explanation: "No. It stores the value 40 in speed; the type comes with the value.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "quotes-or-name",
      prompt: 'After `const city = "Lima";`, what does `console.log("city");` print?',
      options: [
        {
          id: "a",
          text: "`city`",
          explanation: "Right. With quotes it is just a string, so the word itself is printed.",
        },
        {
          id: "b",
          text: "`Lima`",
          explanation: "No. That would need the name without quotes: console.log(city).",
        },
        {
          id: "c",
          text: "An error",
          explanation: "No. Printing a string is always fine.",
        },
        {
          id: "d",
          text: '`"Lima"`',
          explanation:
            "No. The variable is not used here, and strings print without quotes anyway.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "valid-camel-case-name",
      prompt: "Which of these is a valid variable name written in camel case?",
      options: [
        {
          id: "a",
          text: "`moonCount`",
          explanation:
            "Right. It starts with a small letter and each new word starts with a capital.",
        },
        {
          id: "b",
          text: "`2moons`",
          explanation: "No. A name cannot start with a digit.",
        },
        {
          id: "c",
          text: "`moon count`",
          explanation: "No. A name cannot contain spaces.",
        },
        {
          id: "d",
          text: "`moon-count`",
          explanation: "No. JavaScript would read the dash as a minus sign.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "reassigning-const",
      prompt: "What happens when a program runs `const total = 5;` and then `total = 6;`?",
      options: [
        {
          id: "a",
          text: "It stops with a TypeError",
          explanation: "Right. A const can never be reassigned, so JavaScript reports an error.",
        },
        {
          id: "b",
          text: "total becomes 6",
          explanation: "No. That would only work if total had been declared with let.",
        },
        {
          id: "c",
          text: "total quietly stays 5",
          explanation: "No. JavaScript does not ignore it; it stops with an error.",
        },
        {
          id: "d",
          text: "A second variable called total is created",
          explanation: "No. The line has no keyword, so it tries to change the existing variable.",
        },
      ],
      correct: ["a"],
    },
  ],
});
