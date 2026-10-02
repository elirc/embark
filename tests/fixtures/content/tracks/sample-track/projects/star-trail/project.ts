import { defineProject, files, mdx } from "@/lib/content/define";

export default defineProject({
  slug: "star-trail",
  track: "sample-track",
  title: "Star trail",
  pitch: "Draw a star with the pen, one line at a time.",
  minutes: 30,
  access: "free",
  concepts: ["function-calls"],
  prerequisites: ["sample-track/greetings"],
  mode: "canvas",
  helpers: ["hoist/pen"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "What you will build.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "the-pen",
      title: "The pen",
      summary: "How move and turn work.",
      kind: "concept",
      body: mdx("steps/02-the-pen.mdx"),
      example: {
        files: { "main.js": 'import { move } from "hoist/pen";\nmove(40);\n' },
        mode: "canvas",
      },
    },
    {
      id: "first-star",
      title: "First star",
      summary: "Draw the first line.",
      kind: "practice",
      body: mdx("steps/03-first-star.mdx"),
      tasks: [
        {
          id: "move-once",
          text: "Move the pen forward 50 steps, then turn 144 degrees.",
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/pen",
              sequence: [
                { fn: "move", args: [50] },
                { fn: "turn", args: [144] },
              ],
              message: "The pen should move 50 and then turn 144.",
            },
          ],
          hints: [
            "Import move and turn.",
            "move(distance), turn(degrees).",
            "move(__); turn(___);",
          ],
        },
      ],
      filesAfter: files("after/03-first-star"),
    },
    {
      id: "recap",
      title: "What you learned",
      summary: "Recap and next steps.",
      kind: "recap",
      body: mdx("steps/04-recap.mdx"),
    },
  ],
  extensions: ["Draw five stars.", "Colour each star.", "Make the star size a parameter."],
});
