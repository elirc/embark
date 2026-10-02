import { defineLesson, files, mdx } from "@/lib/content/define";

const TASK_LINES = "[x] Water the plants\n[ ] Call the library";

export default defineLesson({
  slug: "structuring-programs",
  track: "modern-javascript",
  title: "Structuring a multi-file program",
  summary:
    "Organise a program into state, logic, render and main modules, keep imports pointing one way, give a folder a barrel file, and put each new function in the file where it belongs.",
  minutes: 30,
  access: "pro",
  concepts: ["modules", "imports", "exports", "program-structure", "state", "rendering"],
  glossary: ["separation-of-concerns", "live-binding", "barrel-file"],
  sections: [
    {
      kind: "explain",
      body: mdx("sections/01-layers.mdx"),
      example: { files: files("code/reading-log"), mode: "console" },
    },
    {
      kind: "exercise",
      exercise: {
        id: "what-goes-in-render",
        type: "choice",
        prompt:
          "The reading log needs a few more pieces. Decide which of them belong in `render.js`. Choose every one that does.",
        question: {
          id: "what-goes-in-render",
          prompt: "Which of these belong in `render.js`?",
          multi: true,
          options: [
            {
              id: "a",
              text: "A function that turns one book into a line such as `[ ] Small Engines (180 pages)`",
              explanation:
                "Right. It reads a book and returns text for people to see: render code.",
            },
            {
              id: "b",
              text: "The array that holds every book",
              explanation: "No. The data lives in state.js, next to the functions that change it.",
            },
            {
              id: "c",
              text: "A function that adds up the pages of the books that are read",
              explanation:
                "No. That is a pure calculation, so it belongs in logic.js. Render code only shows the result.",
            },
            {
              id: "d",
              text: "A function that turns a number of pages into the line `Pages read: 420`",
              explanation: "Right. It decides how a value looks, which is render's job.",
            },
            {
              id: "e",
              text: "A function that marks a book as read",
              explanation: "No. It changes the data, and only state.js may do that.",
            },
            {
              id: "f",
              text: "The line that adds the first books and prints the log",
              explanation:
                "No. Wiring the modules together and starting the program is main.js's job.",
            },
          ],
          correct: ["a", "d"],
        },
        hints: [
          "For each piece, ask: does it change data, work something out, show something, or start the program?",
          "Render code turns data into text or elements and never changes the data. See the section on layers and [separation of concerns](/reference/separation-of-concerns).",
          "Two of the six pieces produce text for people to read.",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "split-task-list",
        type: "code",
        prompt:
          "`main.js` holds a whole task list in one file. Split it up without changing what it prints. Move `tasks`, `addTask` and `completeTask` into `state.js`, and `formatTask` and `formatTasks` into `render.js`. Export only what `main.js` needs, and import those names in `main.js`. Keep `report` in `main.js`. Click the file names above the editor to switch files.",
        mode: "console",
        starter: files("code/split-task-list/starter"),
        solution: files("code/split-task-list/solution"),
        wrongExample: files("code/split-task-list/wrong"),
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: TASK_LINES,
            message: "The program should still print the two tasks, the first one ticked.",
          },
          {
            type: "value",
            name: "report",
            expected: TASK_LINES,
            message: "`report` in main.js should still hold the formatted task list.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "addTask" },
            file: "state.js",
            message: "addTask changes the tasks, so it should be declared in state.js.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "completeTask" },
            file: "state.js",
            message: "completeTask changes the tasks, so it should be declared in state.js.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "formatTasks" },
            file: "render.js",
            message: "formatTasks turns tasks into text, so it should be declared in render.js.",
          },
          {
            type: "structure",
            rule: "lacks",
            construct: { is: "declaration", name: "formatTasks" },
            file: "main.js",
            message: "main.js should import formatTasks instead of keeping its own copy.",
          },
          {
            type: "structure",
            rule: "lacks",
            construct: { is: "declaration", name: "addTask" },
            file: "main.js",
            message: "main.js should import addTask instead of keeping its own copy.",
          },
        ],
        hints: [
          "Move the code first, then add `export` in front of what other files need, then write the import lines at the top of `main.js`.",
          "`formatTask` is only used inside `render.js`, so it can stay unexported. `main.js` needs `tasks`, `addTask`, `completeTask` and `formatTasks`. See the section on layers and [export](/reference/export).",
          'import { tasks, _______, ____________ } from "./state.js";\nimport { ___________ } from "./render.js";',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "shared-score",
        type: "predict",
        prompt:
          "`main.js` imports `score` and `addPoints` from `state.js`. Read both files and type every line the console shows, including the error line if the program stops with an error.",
        mode: "console",
        starter: files("code/shared-score/starter"),
        solution: files("code/shared-score/starter"),
        answer: "0\n8\nTypeError: Assignment to constant variable.",
        wrongAnswer: "0\n0\n100",
        hints: [
          "`addPoints` changes `score` inside `state.js`. Does `main.js` see the change? And may `main.js` change `score` itself?",
          "An import is a live view of the exporting module's variable, so it shows every change. But it is read-only in the importing file: assigning to it throws. See the section on layers and [live binding](/reference/live-binding).",
          "0\n_\nTypeError: __________ to constant variable.",
        ],
      },
    },
    {
      kind: "explain",
      body: mdx("sections/05-barrel-files.mdx"),
      example: {
        files: {
          ...files("code/task-barrel/solution"),
        },
        mode: "console",
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "task-barrel",
        type: "blanks",
        prompt:
          "`main.js` imports everything from `tasks/index.js`, the barrel of the `tasks` folder. Fill in the blanks in `tasks/index.js` so it passes on `tasks` and `addTask` from `state.js` and every named export of `render.js`. The program then prints the two tasks and `2 tasks`.",
        mode: "console",
        starter: files("code/task-barrel/starter"),
        solution: files("code/task-barrel/solution"),
        blanks: [
          { id: "from", answer: "from" },
          { id: "all", answer: "*" },
        ],
        wrongExample: files("code/task-barrel/wrong"),
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "[ ] Pack the tent\n[ ] Check the map\n2 tasks",
            message: "The program should start and print both tasks and the count.",
          },
        ],
        hints: [
          "Both lines re-export: they start with `export` and name the file the exports come from.",
          '`export { a, b } from "./file.js"` passes on the names you list; `export * from "./file.js"` passes on all of them. See the section on barrel files and [barrel file](/reference/barrel-file).',
          'export { tasks, addTask } ____ "./state.js";\nexport _ from "./render.js";',
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "render-reads-only",
        type: "fix",
        prompt:
          "`formatByTitle` in `render.js` should show the tasks from A to Z without touching the state. But the last line of the program reports the wrong first task: rendering has reordered the tasks in `state.js`. Fix `render.js` so the program prints the sorted list and then `First added: Water the plants`.",
        mode: "console",
        starter: files("code/render-reads-only/starter"),
        solution: files("code/render-reads-only/solution"),
        checks: [
          {
            type: "output",
            mode: "contains",
            expected: "- Buy stamps\n- Call the library\n- Water the plants",
            message: "The rendered list should still show the tasks from A to Z.",
          },
          {
            type: "output",
            mode: "contains",
            expected: "First added: Water the plants",
            message:
              "After rendering, the tasks in state.js should still be in the order they were added.",
          },
        ],
        hints: [
          "`list` in `render.js` and `tasks` in `state.js` are the same array. What does `sort` do to the array you call it on?",
          "`sort` reorders the array in place. Sort a copy instead, made with spread, so render code only reads the state. See the section on layers and [separation of concerns](/reference/separation-of-concerns).",
          "const sorted = [..._____].sort((a, b) => a.title.localeCompare(b.title));",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "tasks-left",
        type: "code",
        prompt:
          "Add a line that says how many tasks are left, putting each piece in the right file. In `logic.js`, export `countLeft(list)`, which returns how many tasks are not done. In `render.js`, export `formatLeft(count)`, which returns text such as `2 tasks left`. In `main.js`, import both, create `leftLine` from them and print it below the list.",
        mode: "console",
        starter: files("code/tasks-left/starter"),
        solution: files("code/tasks-left/solution"),
        wrongExample: files("code/tasks-left/wrong"),
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "[ ] Pack the tent\n[x] Check the map\n[ ] Fill the bottles\n2 tasks left",
            message: "The console should show the list, then how many tasks are left.",
          },
          {
            type: "value",
            name: "leftLine",
            expected: "2 tasks left",
            message: "`leftLine` in main.js should hold the line about the tasks left.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "countLeft" },
            file: "logic.js",
            message: "countLeft is a calculation, so it should be declared in logic.js.",
          },
          {
            type: "structure",
            rule: "contains",
            construct: { is: "declaration", name: "formatLeft" },
            file: "render.js",
            message:
              "formatLeft decides how the count looks, so it should be declared in render.js.",
          },
        ],
        hints: [
          "Write the two functions in their files first, each with `export`. Then import them in `main.js`.",
          "Counting is logic: `filter` the tasks that are not done and take the `length`. Wording is render. See the section on layers and [separation of concerns](/reference/separation-of-concerns).",
          "// logic.js\nexport function countLeft(list) {\n  return list.filter((task) => !task.____).______;\n}\n// render.js\nexport function formatLeft(count) {\n  return `${_____} tasks left`;\n}\n// main.js\nconst leftLine = formatLeft(countLeft(_____));",
        ],
      },
    },
  ],
  quiz: [
    {
      id: "structure-who-changes-state",
      prompt: "In the state, logic, render and main layout, which file may change the tasks array?",
      options: [
        {
          id: "a",
          text: "`state.js`, through the functions it exports",
          explanation: "Right. One owner for the data means one place to look when it goes wrong.",
        },
        {
          id: "b",
          text: "`render.js`, when it shows the tasks",
          explanation: "No. Render code reads the data and never changes it.",
        },
        {
          id: "c",
          text: "Any file that imports it",
          explanation:
            "No. Other files call state's functions instead of changing the data themselves.",
        },
        {
          id: "d",
          text: "`logic.js`",
          explanation: "No. Logic functions are pure: they return new values and change nothing.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "structure-import-main",
      prompt: "Why should no module import `main.js`?",
      options: [
        {
          id: "a",
          text: "`main.js` imports the other modules, so importing it back would close a circle",
          explanation:
            "Right. Imports should point one way, from main down to the modules it uses.",
        },
        {
          id: "b",
          text: "`main.js` cannot have exports",
          explanation:
            "No. It can export, but nothing should need to import from the top of the program.",
        },
        {
          id: "c",
          text: "Hoist only allows one import per file",
          explanation: "No. A file can have as many import lines as it needs.",
        },
        {
          id: "d",
          text: "It would make the program run twice",
          explanation: "No. A module runs only once. The problem is the circle.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "structure-export-star",
      prompt: 'What does `export * from "./render.js";` do in `tasks/index.js`?',
      options: [
        {
          id: "a",
          text: "Passes on every named export of `render.js` to files that import the barrel",
          explanation:
            "Right. It is a re-export: the names go through index.js without being used there.",
        },
        {
          id: "b",
          text: "Lets code inside `index.js` use every function from `render.js`",
          explanation:
            "No. A re-export does not create names inside index.js; that needs an import.",
        },
        {
          id: "c",
          text: "Copies the code of `render.js` into `index.js`",
          explanation: "No. The code stays in render.js; only the names are passed on.",
        },
        {
          id: "d",
          text: "Exports only the default export of `render.js`",
          explanation: "No. export * passes on the named exports and leaves the default out.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "structure-sort-in-render",
      prompt:
        "`render.js` shows the tasks sorted with `list.sort(...)` on the array it was given. Why is that a problem?",
      options: [
        {
          id: "a",
          text: "`sort` reorders that array in place, so rendering changes the state",
          explanation: "Right. Sort a copy, such as [...list], so render code only reads.",
        },
        {
          id: "b",
          text: "`sort` cannot be used inside a module",
          explanation: "No. Every array method works in a module.",
        },
        {
          id: "c",
          text: "It is not a problem, because `list` is a copy",
          explanation: "No. Passing an array passes a reference to the same array, not a copy.",
        },
        {
          id: "d",
          text: "`sort` returns a string",
          explanation: "No. It returns the same array, now reordered.",
        },
      ],
      correct: ["a"],
    },
    {
      id: "structure-live-binding",
      prompt:
        "`main.js` imports `score` from `state.js`. Later, a function in `state.js` changes `score`. What does `main.js` see when it reads `score` afterwards?",
      options: [
        {
          id: "a",
          text: "The new value",
          explanation: "Right. An import is a live view of the exporting module's variable.",
        },
        {
          id: "b",
          text: "The value it had when the import ran",
          explanation: "No. Imports are not copies; they follow the variable in state.js.",
        },
        {
          id: "c",
          text: "A TypeError",
          explanation: "No. Reading is fine. Only assigning to an import from main.js throws.",
        },
        {
          id: "d",
          text: "`undefined`",
          explanation: "No. The import stays connected to the exported variable.",
        },
      ],
      correct: ["a"],
    },
  ],
});
