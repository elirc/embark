import { defineProject } from "@/lib/content/define";

const pen = 'import { move, turn } from "hoist/pen";\n';

export default defineProject({
  slug: "two-lines",
  track: "broken",
  title: "Two lines",
  pitch: "Two planted problems in the step files.",
  minutes: 10,
  access: "free",
  concepts: [],
  prerequisites: [],
  mode: "canvas",
  helpers: ["hoist/pen"],
  initialFiles: { "main.js": "// start\n" },
  solutionFiles: { "main.js": `${pen}move(50);\nturn(90);\nmove(50);\n` },
  steps: [
    { id: "intro", title: "Intro", summary: "s", kind: "intro", body: "Welcome." },
    {
      id: "first-line",
      title: "First line",
      summary: "s",
      kind: "practice",
      body: "Draw a line of 50.",
      tasks: [
        {
          id: "move-fifty",
          text: "Call move(50).",
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/pen",
              sequence: [{ fn: "move", args: [50] }],
              message: "The pen should move 50 steps.",
            },
          ],
          hints: ["a", "b", "c"],
        },
      ],
      // Planted bug 1: this step's files move 40, so its own task fails.
      filesAfter: { "main.js": `${pen}move(40);\n` },
    },
    {
      id: "second-line",
      title: "Second line",
      summary: "s",
      kind: "practice",
      body: "Turn and draw again.",
      tasks: [
        {
          id: "turn-and-move",
          text: "Turn 90 and move 50.",
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/pen",
              sequence: [
                { fn: "turn", args: [90] },
                { fn: "move", args: [50] },
              ],
              message: "The pen should turn 90 and then move 50.",
            },
          ],
          hints: ["a", "b", "c"],
        },
      ],
      // Planted bug 2: differs from solutionFiles (move(40) instead of move(50) first).
      filesAfter: { "main.js": `${pen}move(40);\nturn(90);\nmove(50);\n` },
    },
    { id: "recap", title: "Recap", summary: "s", kind: "recap", body: "Done." },
  ],
  extensions: ["a", "b", "c"],
});
