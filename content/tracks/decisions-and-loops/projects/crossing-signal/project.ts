import { defineProject, files, mdx } from "@/lib/content/define";

/** Every practice step keeps the title comments, the import and the grid size locked. */
const header = [{ file: "main.js", fromLine: 1, toLine: 6 }];

/** Lamp colours as letters for `gridHasPattern`. Unlit lamps are dim grey. */
const LEGEND = { D: "dimgray", R: "red", A: "orange", G: "limegreen", W: "white" };

/**
 * The grid as rows from the top: red lamp, amber lamp, green lamp, walk sign. One column per
 * tick. A shorter string only checks the first columns, so a task can check the ticks that
 * stay the same when the rest of its step is done.
 */
const HOUSING = ["D".repeat(16), "D".repeat(16), "D".repeat(16), "D".repeat(16)];
const ALWAYS_GREEN = ["D".repeat(16), "D".repeat(16), "G".repeat(16), "D".repeat(16)];
const GO_THEN_READY = ["DDDDDD", "DDDDAA", "GGGGDDDDDDDDDDDD", "DDDDDD"];
const STOP_FOR_GOOD = [
  "DDDDDDRRRRRRRRRR",
  "DDDDAADDDDDDDDDD",
  "GGGGDDDDDDDDDDDD",
  "DDDDDDWWWWWWWWWW",
];
const UP_TO_FLASHING = ["DDDDDDRRRRDDDD", "DDDDAADDDDADAD", "GGGGDDDDDDDDDD", "DDDDDDWWWWDDDD"];
const FULL_CYCLE = ["DDDDDDRRRRDDDDDD", "DDDDAADDDDADADDD", "GGGGDDDDDDDDDDGG", "DDDDDDWWWWDDDDDD"];

/** The console after the last step: the state and the walk sign at every tick. */
const LABELS = [
  ...[0, 1, 2, 3].map((t) => `Tick ${t}: go, WAIT`),
  ...[4, 5].map((t) => `Tick ${t}: ready, WAIT`),
  ...[6, 7, 8, 9].map((t) => `Tick ${t}: stop, WALK`),
  ...[10, 11, 12, 13].map((t) => `Tick ${t}: flashing, WAIT`),
  ...[14, 15].map((t) => `Tick ${t}: go, WAIT`),
].join("\n");

/** A helperCalls check: the lamps over time look like `rows`. */
const lampsShow = (rows: string[], message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/grid" as const,
  predicate: "gridHasPattern",
  args: [rows, LEGEND],
  message,
});

export default defineProject({
  slug: "crossing-signal",
  track: "decisions-and-loops",
  title: "Crossing signal",
  pitch:
    "Program the lights of a road crossing. A while loop plays the role of the clock, one tick at a time, and a switch decides what the signal shows in each of its states: green for go, amber for ready, red with a walk sign for stop, and a flashing amber before the cycle starts again. The grid draws one column per tick, so you can read the whole timetable at a glance, and every change you make shows up as a new pattern of lamps.",
  minutes: 150,
  access: "pro",
  concepts: ["while-loops", "switch", "state", "comparisons", "remainder", "conditional-operator"],
  prerequisites: [
    "first-steps/strings",
    "decisions-and-loops/booleans-and-comparisons",
    "decisions-and-loops/if-else",
    "decisions-and-loops/switch-and-conditional",
    "decisions-and-loops/while-loops",
  ],
  mode: "canvas",
  helpers: ["hoist/grid"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a crossing signal that your code drives through its states.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "while loops as a clock, switch with break, and the conditional operator.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished signal and learn to read its timetable.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "canvas" },
    },
    {
      id: "ticks-of-the-clock",
      title: "Ticks of the clock",
      summary: "A while loop with a counter plays the part of a clock.",
      kind: "concept",
      body: mdx("steps/04-ticks-of-the-clock.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(6, 2);\nlet second = 0;\n\nwhile (second < 6) {\n  setCell(second, 0, "skyblue");\n  console.log(`Second ${second}`);\n  second++;\n}\n\nconsole.log(`The loop stopped with second at ${second}`);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "count-the-ticks",
      title: "Count the ticks",
      summary: "Run the clock for 16 ticks and draw an unlit signal at each one.",
      kind: "practice",
      body: mdx("steps/05-count-the-ticks.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "draw-the-housing",
          text: 'Declare `let tick = 0;`, then write a `while` loop that runs while `tick` is less than `ticks`. Inside, colour the four cells of column `tick` `"dimgray"`, then add one to `tick`.',
          checks: [
            lampsShow(
              HOUSING,
              "Every cell of all four rows, from the first tick to the last, should be dim grey.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "loop", kind: "while" },
              message: "Drive the clock with a while loop.",
            },
          ],
          hints: [
            "Four setCell lines and one line that moves the clock on, all inside the loop.",
            "A [while loop](/reference/while-loop) repeats its block for as long as its condition is true. Something inside the block must change the counter, or the loop never stops. The rows are numbered 0 to 3. See the Ticks of the clock step.",
            'let tick = _;\n\nwhile (tick < _____) {\n  setCell(tick, 0, "dimgray");\n  // ... rows 1, 2 and 3\n  tick__;\n}',
          ],
        },
        {
          id: "print-each-tick",
          text: "Inside the loop, before `tick` goes up, print `Tick ` followed by the tick number.",
          checks: [
            {
              type: "output",
              mode: "equals",
              expected: Array.from({ length: 16 }, (_, t) => `Tick ${t}`).join("\n"),
              message:
                "The console should show one line per tick, from Tick 0 to the last tick, in order.",
            },
          ],
          hints: [
            "One console.log line, placed inside the loop.",
            "A [template literal](/reference/template-literal) places a value inside text with ${...}. If you print after tick goes up, every number is one too high, so put the line before tick++.",
            "console.log(`Tick ${____}`);",
          ],
        },
      ],
      filesAfter: files("after/count-the-ticks"),
    },
    {
      id: "choosing-with-switch",
      title: "Choosing with switch",
      summary: "Compare one value with a list of cases, and end each case with break.",
      kind: "concept",
      body: mdx("steps/06-choosing-with-switch.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(3, 3);\nconst weather = "rain";\n\nswitch (weather) {\n  case "sun":\n    setCell(1, 1, "gold");\n    break;\n  case "rain":\n    setCell(1, 1, "steelblue");\n    setCell(1, 2, "steelblue");\n    break;\n  default:\n    setCell(1, 1, "lightgray");\n}\n\nconsole.log(`The forecast is ${weather}`);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "first-light",
      title: "The first light",
      summary: "Store the signal's state and light the green lamp with a switch.",
      kind: "practice",
      body: mdx("steps/07-first-light.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "light-the-green",
          text: 'Before the loop, declare `let state = "go";`. Inside the loop, after the grey cells, add a `switch` on `state` with a `case "go":` that colours the green lamp (row 2) `"limegreen"` and ends with `break`.',
          checks: [
            lampsShow(
              ALWAYS_GREEN,
              "The green lamp should be lit at every tick, with the other lamps and the walk sign still grey.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "keyword", name: "switch" },
              message: "Choose what the signal shows with a switch on `state`.",
            },
            {
              type: "structure",
              rule: "contains",
              construct: { is: "keyword", name: "break" },
              message: "End the case with break, so the switch stops there.",
            },
          ],
          hints: [
            "The new setCell must run after the grey ones, or the grey would paint over it.",
            "switch (value) compares the value with each case label using ===, and runs the lines under the first match until it reaches [break](/reference/break). See the Choosing with switch step.",
            'switch (_____) {\n  case "__":\n    setCell(tick, _, "limegreen");\n    _____;\n}',
          ],
        },
      ],
      filesAfter: files("after/first-light"),
    },
    {
      id: "states-that-change",
      title: "States that change",
      summary: "Count how long the signal has been in a state, and move on when time is up.",
      kind: "concept",
      body: mdx("steps/08-states-that-change.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(8, 1);\nlet minute = 0;\nlet kettle = "cold";\nlet minutesInState = 0;\n\nwhile (minute < 8) {\n  minutesInState++;\n  console.log(`Minute ${minute}: ${kettle}`);\n\n  switch (kettle) {\n    case "cold":\n      setCell(minute, 0, "lightblue");\n      if (minutesInState === 2) {\n        kettle = "warming";\n        minutesInState = 0;\n      }\n      break;\n    case "warming":\n      setCell(minute, 0, "orange");\n      if (minutesInState === 3) {\n        kettle = "boiling";\n        minutesInState = 0;\n      }\n      break;\n    case "boiling":\n      setCell(minute, 0, "crimson");\n      break;\n  }\n\n  minute++;\n}\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "changing-lights",
      title: "Changing lights",
      summary: "Go to ready after 4 ticks, then ready to stop after 2, with the walk sign on.",
      kind: "practice",
      body: mdx("steps/09-changing-lights.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "go-then-ready",
          text: 'Add `let ticksInState = 0;` before the loop and add one to it at the start of every tick. In the `"go"` case, when it reaches `4`, set `state` to `"ready"` and `ticksInState` back to `0`. Add a `case "ready":` that colours the amber lamp (row 1) `"orange"`.',
          checks: [
            lampsShow(
              GO_THEN_READY,
              "Green should be lit for the first 4 ticks only, and amber should take over straight after.",
            ),
          ],
          hints: [
            "You need one new counter: how many ticks the signal has spent in its current state. It goes back to 0 whenever the state changes.",
            "An if inside a case can change the [state](/reference/state). The new value is used from the next tick, when the switch runs again. Remember to reset the counter, and to end the new case with break. See the States that change step.",
            'case "go":\n  setCell(tick, 2, "limegreen");\n  if (ticksInState === _) {\n    state = "_____";\n    ticksInState = _;\n  }\n  break;\ncase "_____":\n  setCell(tick, _, "orange");\n  break;',
          ],
        },
        {
          id: "ready-then-stop",
          text: 'In the `"ready"` case, move on to `"stop"` after `2` ticks. Add a `case "stop":` that colours the red lamp (row 0) `"red"` and the walk sign (row 3) `"white"`.',
          checks: [
            lampsShow(
              STOP_FOR_GOOD,
              "After 4 ticks of green and 2 of amber, the red lamp and the walk sign should be lit together from then on.",
            ),
          ],
          hints: [
            "It is the same pattern as the go case, with a different time and a different next state.",
            "Each case lights its own lamps and decides when to hand over. The stop case lights two cells: one lamp and the walk sign. Do not forget break at the end of every case, or the code [falls through](/reference/fall-through) into the next one.",
            'if (ticksInState === _) {\n  state = "____";\n  ticksInState = 0;\n}\n// ...\ncase "stop":\n  setCell(tick, _, "red");\n  setCell(tick, _, "white");\n  break;',
          ],
        },
      ],
      filesAfter: files("after/changing-lights"),
    },
    {
      id: "every-other-tick",
      title: "Every other tick",
      summary: "Make a lamp blink with % inside a case, and send the cycle back to the start.",
      kind: "concept",
      body: mdx("steps/10-every-other-tick.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nsize(10, 1);\nlet step = 0;\n\nwhile (step < 10) {\n  setCell(step, 0, "lavender");\n  if (step % 2 === 0) {\n    setCell(step, 0, "mediumpurple");\n  }\n  console.log(`${step} % 2 is ${step % 2}`);\n  step++;\n}\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "flashing-amber",
      title: "Flashing amber",
      summary: "Add the flashing state, then loop the cycle back to go.",
      kind: "practice",
      body: mdx("steps/11-flashing-amber.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "stop-then-flashing",
          text: 'In the `"stop"` case, move on to `"flashing"` after `4` ticks. Add a `case "flashing":` that colours the amber lamp `"orange"` only when `tick` is even.',
          checks: [
            lampsShow(
              UP_TO_FLASHING,
              "After 4 ticks of red, the walk sign should go dark and the amber lamp should blink: lit on even ticks, dark on odd ones.",
            ),
          ],
          hints: [
            "The flashing case needs an if around its setCell.",
            "The [remainder](/reference/remainder) tick % 2 is 0 on even ticks. Inside a case you can use any statement, including an if. See the Every other tick step.",
            'case "flashing":\n  if (tick % _ === _) {\n    setCell(tick, _, "orange");\n  }\n  break;',
          ],
        },
        {
          id: "back-to-go",
          text: 'In the `"flashing"` case, after `4` ticks, set `state` back to `"go"` so the cycle starts again.',
          checks: [
            lampsShow(
              FULL_CYCLE,
              "After 4 ticks of flashing amber, the green lamp should come back on for the last ticks.",
            ),
          ],
          hints: [
            "The same if you used in the other cases, after the blinking if.",
            "The [state](/reference/state) you hand over to does not have to be a new one. Going back to the first state turns the list of states into a cycle that repeats for as long as the clock runs.",
            'if (ticksInState === _) {\n  state = "__";\n  ticksInState = 0;\n}',
          ],
        },
      ],
      filesAfter: files("after/flashing-amber"),
    },
    {
      id: "the-conditional-operator",
      title: "The conditional operator",
      summary: "Pick one of two values in a single expression with ? and :.",
      kind: "concept",
      body: mdx("steps/12-the-conditional-operator.mdx"),
      example: {
        files: {
          "main.js":
            'let hour = 6;\n\nwhile (hour < 22) {\n  const light = hour < 18 ? "daylight" : "lamps on";\n  console.log(`${hour}:00 ${light}`);\n  hour = hour + 5;\n}\n',
        },
        mode: "console",
      },
    },
    {
      id: "walk-or-wait",
      title: "Walk or wait",
      summary: "Print the state and a walk sign label at every tick.",
      kind: "practice",
      body: mdx("steps/13-walk-or-wait.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "label-each-tick",
          text: 'Before the `switch`, use the conditional operator to set `const walkSign` to `"WALK"` when `state` is `"stop"` and `"WAIT"` otherwise. Change the log line so it reads like `Tick 6: stop, WALK`.',
          checks: [
            {
              type: "output",
              mode: "equals",
              expected: LABELS,
              message:
                "Every tick should print its number, the state for that tick and the walk sign, in the format the task shows.",
            },
            {
              type: "structure",
              rule: "contains",
              construct: { is: "keyword", name: "?:" },
              message: "Choose the walk sign text with the conditional operator, `? :`.",
            },
            lampsShow(FULL_CYCLE, "The lamps should still show the same full cycle as before."),
          ],
          hints: [
            "The label must be worked out before the switch, while state still holds the state for this tick.",
            "The [conditional operator](/reference/conditional-operator), condition ? a : b, gives a when the condition is true and b when it is false. Keep the result in a const, then place it and state in the template literal. See The conditional operator step.",
            'const walkSign = state === "____" ? "____" : "____";\nconsole.log(`Tick ${tick}: ${_____}, ${________}`);',
          ],
        },
      ],
      filesAfter: files("after/walk-or-wait"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "A clock, a state and a switch: the parts of every state machine.",
      kind: "recap",
      body: mdx("steps/14-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your signal further.",
      kind: "recap",
      body: mdx("steps/15-next-steps.mdx"),
    },
  ],
  extensions: [
    "Make the walk sign blink on odd ticks during the flashing state, so people know the crossing is about to close.",
    "Store each state's length in a const at the top, such as `goTicks`, and use those names instead of 4 and 2.",
    "Add a `default` case that lights every lamp red, then set `state` to a misspelt name to see the signal fail safely.",
  ],
});
