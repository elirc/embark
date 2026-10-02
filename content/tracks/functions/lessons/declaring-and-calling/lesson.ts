import { defineLesson, mdx } from "@/lib/content/define";

export default defineLesson({
  slug: "declaring-and-calling",
  track: "functions",
  title: "Declaring and calling",
  summary:
    "Write your own functions with a function declaration, call them as often as you like, and follow the program as it jumps into a function body and back.",
  minutes: 25,
  access: "pro",
  concepts: ["functions", "function-declarations", "function-calls"],
  glossary: ["function-declaration", "function-body", "function", "function-call"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-your-own-functions.mdx"),
      example: {
        files: {
          "main.js":
            'function printDivider() {\n  console.log("----------");\n}\n\nconsole.log("Morning tasks");\nprintDivider();\nconsole.log("Evening tasks");\nprintDivider();\n',
        },
        mode: "console",
        visualize: true,
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "say-welcome",
        type: "code",
        prompt:
          "Declare a function called `welcome` whose body prints two lines: `Welcome aboard!` and then `Find a seat anywhere.` Below the declaration, call `welcome` once.",
        mode: "console",
        starter: { "main.js": "// Declare welcome here, then call it once.\n" },
        solution: {
          "main.js":
            '// Declare welcome here, then call it once.\nfunction welcome() {\n  console.log("Welcome aboard!");\n  console.log("Find a seat anywhere.");\n}\n\nwelcome();\n',
        },
        wrongExample: {
          "main.js":
            'function welcome() {\n  console.log("Welcome aboard!");\n  console.log("Find a seat anywhere.");\n}\n',
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "welcome", kind: "function" },
            message: "Declare a function called welcome with the function keyword.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "Welcome aboard!\nFind a seat anywhere.",
            message: "The console should show both welcome lines, in order, once each.",
          },
        ],
        hints: [
          "Write the declaration first: the keyword, the name, round brackets and curly braces. Then add a line below it that runs the function.",
          "A declaration only stores the steps. A call, the name followed by `()`, runs them. See the section on your own functions and [function declaration](/reference/function-declaration).",
          'function _______() {\n  console.log("Welcome aboard!");\n  console.log("Find a seat anywhere.");\n}\n\n_______();',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "announce-the-stop",
        type: "order",
        prompt:
          "Put the lines in order so the program declares `announceStop` and calls it once, printing `Next stop` and then `Please hold on`. One line is not needed.",
        mode: "console",
        lines: [
          "function announceStop() {",
          '  console.log("Next stop");',
          '  console.log("Please hold on");',
          "}",
          "announceStop();",
          "announceStop;",
        ],
        accepted: [
          [0, 1, 2, 3, 4],
          [4, 0, 1, 2, 3],
        ],
        wrongOrder: [0, 1, 2, 3, 5],
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "Next stop\nPlease hold on",
            message: "The program should print the two announcement lines, in order.",
          },
        ],
        hints: [
          "Start with the line that begins the declaration, and end the body with the closing brace.",
          "The body's lines run top to bottom, and only a name followed by `()` runs the function. See the section on your own functions and [function call](/reference/function-call).",
          'function announceStop() {\n  console.log("N___ ____");\n  console.log("P_____ ____ __");\n}\nannounceStop__;',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "jump-and-return",
        type: "predict",
        prompt:
          "Follow the program as it runs: every call jumps into a body and comes back to the line after the call. Type the lines it prints, in order, then run it to check.",
        mode: "console",
        starter: {
          "main.js":
            'function tick() {\n  console.log("tick");\n}\n\nfunction tickTwice() {\n  tick();\n  tick();\n  console.log("done");\n}\n\nconsole.log("start");\ntickTwice();\nconsole.log("end");\n',
        },
        solution: {
          "main.js":
            'function tick() {\n  console.log("tick");\n}\n\nfunction tickTwice() {\n  tick();\n  tick();\n  console.log("done");\n}\n\nconsole.log("start");\ntickTwice();\nconsole.log("end");\n',
        },
        answer: "start\ntick\ntick\ndone\nend",
        wrongAnswer: "tick\nstart\ntick\ntick\ndone\nend",
        hints: [
          "The two declarations at the top print nothing by themselves. Which line is the first to print?",
          "A call runs the whole body, then the program carries on after the call. `tickTwice` calls `tick` twice before it prints its own line. See the section on your own functions and [function call](/reference/function-call).",
          "s____\nt___\nt___\nd___\ne__",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/05-functions-that-draw.mdx"),
      example: {
        files: {
          "main.js":
            'import { move, turn, penUp, penDown, goto, color } from "hoist/pen";\n\nfunction drawSquare() {\n  for (let side = 0; side < 4; side++) {\n    move(40);\n    turn(90);\n  }\n}\n\ncolor("teal");\ndrawSquare();\npenUp();\ngoto(-120, 0);\npenDown();\ndrawSquare();\n',
        },
        mode: "canvas",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "two-triangles",
        type: "code",
        prompt:
          "Declare a function `drawTriangle` that draws a triangle with sides of 60: three times, move 60 and turn 120. Then call it where the comments say, so the canvas shows two triangles in two places.",
        mode: "canvas",
        starter: {
          "main.js":
            'import { move, turn, penUp, penDown, goto } from "hoist/pen";\n\n// 1. Declare drawTriangle here.\n\n// 2. Draw the first triangle here.\n\npenUp();\ngoto(-120, -60);\npenDown();\n\n// 3. Draw the second triangle here.\n',
        },
        solution: {
          "main.js":
            'import { move, turn, penUp, penDown, goto } from "hoist/pen";\n\n// 1. Declare drawTriangle here.\nfunction drawTriangle() {\n  for (let side = 0; side < 3; side++) {\n    move(60);\n    turn(120);\n  }\n}\n\n// 2. Draw the first triangle here.\ndrawTriangle();\n\npenUp();\ngoto(-120, -60);\npenDown();\n\n// 3. Draw the second triangle here.\ndrawTriangle();\n',
        },
        wrongExample: {
          "main.js":
            'import { move, turn, penUp, penDown, goto } from "hoist/pen";\n\nfunction drawTriangle() {\n  for (let side = 0; side < 3; side++) {\n    move(60);\n    turn(120);\n  }\n}\n\ndrawTriangle();\n\npenUp();\ngoto(-120, -60);\npenDown();\n\ndrawTriangle;\n',
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "drawTriangle", kind: "function" },
            message: "Declare a function called drawTriangle.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            countOf: "move",
            exactly: 6,
            message: "The pen should draw two triangles: six lines in all.",
          },
          {
            type: "helperCalls",
            helper: "hoist/pen",
            predicate: "drawsClosedShape",
            args: [3],
            message: "Each set of three lines should join up into a closed triangle.",
          },
        ],
        hints: [
          "Write the three moves and turns inside the function body once. A loop that runs three times keeps it short.",
          "One call draws one triangle where the pen is. Call the function before the pen moves and again after. See the section on functions that draw and [function body](/reference/function-body).",
          "function drawTriangle() {\n  for (let side = 0; side < _; side++) {\n    move(__);\n    turn(___);\n  }\n}\n\ndrawTriangle__;",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "row-of-hashes",
        type: "code",
        prompt:
          "Declare a function `printRow` that uses a `for` loop to build a string of five `#` characters and then prints it as one line. Call it three times, so the console shows a block of three rows.",
        mode: "console",
        starter: { "main.js": "// Declare printRow here, then call it three times.\n" },
        solution: {
          "main.js":
            '// Declare printRow here, then call it three times.\nfunction printRow() {\n  let row = "";\n  for (let i = 0; i < 5; i++) {\n    row = row + "#";\n  }\n  console.log(row);\n}\n\nprintRow();\nprintRow();\nprintRow();\n',
        },
        wrongExample: {
          "main.js":
            'function printRow() {\n  for (let i = 0; i < 5; i++) {\n    console.log("#");\n  }\n}\n\nprintRow();\nprintRow();\nprintRow();\n',
        },
        checks: [
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "printRow", kind: "function" },
            message: "Declare a function called printRow.",
          },
          {
            type: "output",
            mode: "equals",
            expected: "#####\n#####\n#####",
            message:
              "The console should show three rows, each made of five # characters on one line.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "loop", kind: "for" },
            within: "printRow",
            message: "Build the row with a for loop inside printRow.",
          },
        ],
        hints: [
          "Start with an empty string inside the function. Add one `#` to it on each pass of the loop, and print it once, after the loop.",
          'A variable can grow inside a loop: `row = row + "#"`. The body runs once per call, so three calls print three rows. See the section on functions that draw and [function body](/reference/function-body).',
          'function printRow() {\n  let row = "";\n  for (let i = 0; i < _; i++) {\n    row = row + "_";\n  }\n  console.log(___);\n}\n\nprintRow();\nprintRow();\nprintRow();',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "menu-twice",
        type: "fix",
        prompt:
          "This program should print the menu, then the line `-- after the game --`, then the menu again. It prints the menu only once, and no error appears. Find the line that never runs the function and fix it.",
        mode: "console",
        starter: {
          "main.js":
            'function showMenu() {\n  console.log("1. Start game");\n  console.log("2. Settings");\n  console.log("3. Quit");\n}\n\nshowMenu;\nconsole.log("-- after the game --");\nshowMenu();\n',
        },
        solution: {
          "main.js":
            'function showMenu() {\n  console.log("1. Start game");\n  console.log("2. Settings");\n  console.log("3. Quit");\n}\n\nshowMenu();\nconsole.log("-- after the game --");\nshowMenu();\n',
        },
        checks: [
          {
            type: "output",
            mode: "equals",
            expected:
              "1. Start game\n2. Settings\n3. Quit\n-- after the game --\n1. Start game\n2. Settings\n3. Quit",
            message: "The console should show the menu, the middle line, then the menu again.",
          },
        ],
        hints: [
          "Compare the two lines that mention showMenu. What does one have that the other lacks?",
          "A function name on its own only names the function. Brackets after the name call it. See the section on functions that draw and [function call](/reference/function-call).",
          "showMenu__;",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "what-declaring-does",
      prompt: "What happens when the program reaches a function declaration?",
      options: [
        {
          id: "a",
          text: "The steps are stored under the function's name, ready to be called",
          explanation:
            "Right. A declaration creates the function. The body runs only when something calls it.",
        },
        {
          id: "b",
          text: "The body runs once straight away",
          explanation: "No. Declaring never runs the body. You need a call such as `greet();`.",
        },
        {
          id: "c",
          text: "The body runs once for every line in it",
          explanation: "No. Nothing runs at the declaration. Each call runs the whole body once.",
        },
        {
          id: "d",
          text: "The function's name is printed in the console",
          explanation: "No. A declaration prints nothing; only `console.log` calls print.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "name-without-brackets",
      prompt:
        "A program declares `function beep() { ... }` and later has the line `beep;`. What does that line do?",
      options: [
        {
          id: "a",
          text: "Nothing visible: it names the function but does not call it",
          explanation:
            "Right. Without round brackets the function never runs, and JavaScript shows no error.",
        },
        {
          id: "b",
          text: "It calls beep once",
          explanation: "No. Only `beep()`, with brackets, calls the function.",
        },
        {
          id: "c",
          text: "It stops the program with a ReferenceError",
          explanation: "No. The name exists, so there is no error. It is simply never called.",
        },
        {
          id: "d",
          text: "It declares a second function called beep",
          explanation: "No. Declarations start with the keyword `function`.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "how-many-runs",
      prompt:
        "A function's body prints one line. The program declares it once and calls it three times. How many lines does the console show?",
      options: [
        {
          id: "a",
          text: "3",
          explanation: "Right. Each call runs the whole body once.",
        },
        {
          id: "b",
          text: "4",
          explanation: "No. The declaration itself prints nothing.",
        },
        {
          id: "c",
          text: "1",
          explanation:
            "No. A function can be called as often as you like; every call runs it again.",
        },
        {
          id: "d",
          text: "0",
          explanation:
            "No. The declaration stores the steps and each of the three calls runs them.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "valid-declaration",
      prompt: "Which line starts a valid function declaration?",
      options: [
        {
          id: "a",
          text: "`function showScore() {`",
          explanation: "Right: the keyword, the name, round brackets, then the opening brace.",
        },
        {
          id: "b",
          text: "`function showScore {`",
          explanation: "No. The round brackets after the name are required, even when empty.",
        },
        {
          id: "c",
          text: "`showScore() function {`",
          explanation: "No. The keyword `function` comes first, then the name.",
        },
        {
          id: "d",
          text: "`function = showScore() {`",
          explanation: "No. A declaration has no `=` sign.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "after-the-call",
      prompt: "When a function call's body has finished running, where does the program carry on?",
      options: [
        {
          id: "a",
          text: "At the line after the call",
          explanation:
            "Right. The program jumps into the body and comes back to where it left off.",
        },
        {
          id: "b",
          text: "At the line after the function's declaration",
          explanation:
            "No. The program returns to the call, wherever it was, not to the declaration.",
        },
        {
          id: "c",
          text: "At the top of the file",
          explanation: "No. A call does not restart the program.",
        },
        {
          id: "d",
          text: "Nowhere: the program ends after a call",
          explanation: "No. The rest of the program still runs after the call.",
        },
      ],
      correct: ["a"],
    },
  ],
});
