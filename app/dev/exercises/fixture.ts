/**
 * A small practice lesson for the `/dev/exercises` harness: the exercise types that the real
 * sample lesson (first-steps/printing) does not use yet (order, choice), so end-to-end tests can
 * prove they work by mouse and by keyboard. Parsed with the real schema, so defaults apply.
 */
import { LessonSchema, type LessonInput } from "@/lib/content/schemas";

const input: LessonInput = {
  slug: "practice-types",
  track: "dev",
  title: "Practice: ordering and multiple choice",
  summary: "A development lesson that exercises the code-ordering and multiple-choice components.",
  minutes: 5,
  access: "free",
  concepts: ["statements"],
  glossary: [],
  sections: [
    {
      kind: "exercise",
      exercise: {
        id: "order-the-check",
        type: "order",
        prompt: "Put the lines in an order that prints `big`. One line is not needed.",
        lines: ["const n = 5;", "if (n > 3) {", '  console.log("big");', "}", "console.log(m);"],
        accepted: [[0, 1, 2, 3]],
        checkIndent: true,
        wrongOrder: [1, 0, 2, 3],
        mode: "console",
        checks: [
          {
            type: "output",
            mode: "equals",
            expected: "big",
            message: "The program should print big.",
          },
        ],
        hints: [
          "A value must exist before you test it.",
          "The if line opens a block, and the closing brace ends it.",
          "const …; if (…) { …; }",
        ],
      },
    },
    {
      kind: "exercise",
      exercise: {
        id: "which-print",
        type: "choice",
        prompt: "Pick every line that prints something in the console.",
        question: {
          id: "which-print",
          prompt: "Which lines print in the console?",
          multi: true,
          options: [
            {
              id: "a",
              text: '`console.log("Hi");`',
              explanation: "Right: console.log writes a line.",
            },
            {
              id: "b",
              text: '`console.warn("Careful");`',
              explanation: "Right: warnings print too.",
            },
            {
              id: "c",
              text: '`// console.log("Hi");`',
              explanation: "No: this line is a comment.",
            },
          ],
          correct: ["a", "b"],
        },
        hints: ["Comments never run.", "Both log and warn write to the console.", "Two answers."],
      },
    },
  ],
  quiz: [
    {
      id: "comment-runs",
      prompt: "Does a comment run?",
      options: [
        { id: "a", text: "No", explanation: "Right. Comments are notes for people." },
        { id: "b", text: "Yes", explanation: "No. JavaScript skips comments." },
      ],
      correct: ["a"],
    },
  ],
};

export const practiceLesson = LessonSchema.parse(input);
