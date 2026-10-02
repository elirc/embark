// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  CHECK_TYPES,
  CheckSchema,
  ExerciseSchema,
  LessonSchema,
  ProjectSchema,
  QuestionSchema,
  type CheckInput,
  type LessonInput,
  type ProjectInput,
} from "@/lib/content/schemas";

const hints: [string, string, string] = ["nudge", "concept", "near-solution"];

function validLesson(): LessonInput {
  return {
    slug: "printing",
    track: "first-steps",
    title: "Printing with console.log",
    summary: "Show values in the console.",
    minutes: 20,
    access: "free",
    concepts: ["console-log"],
    glossary: ["console"],
    sections: [
      {
        kind: "explain",
        body: "Use `console.log` to print.",
        example: { files: { "main.js": "console.log(1);" }, mode: "console" },
      },
      {
        kind: "exercise",
        exercise: {
          id: "print-name",
          type: "code",
          prompt: "Print your name.",
          mode: "console",
          starter: { "main.js": "" },
          solution: { "main.js": 'console.log("Ada");' },
          checks: [{ type: "output", mode: "contains", expected: "Ada", message: "Print Ada." }],
          hints,
        },
      },
    ],
    quiz: [
      {
        id: "q1",
        prompt: "What prints?",
        options: [
          { id: "a", text: "console.log", explanation: "Yes" },
          { id: "b", text: "print", explanation: "No" },
        ],
        correct: ["a"],
      },
    ],
  };
}

/** One valid example of each of the ten check types. */
const EXAMPLE_CHECKS: CheckInput[] = [
  { type: "output", mode: "equals", expected: "Hi", ignoreWhitespace: true, message: "m" },
  { type: "value", name: "total", expected: 42, message: "m" },
  { type: "call", fn: "add", args: [1, 2], expected: 3, message: "m" },
  { type: "helperCalls", helper: "hoist/pen", countOf: "move", min: 4, message: "m" },
  {
    type: "dom",
    selector: "#count",
    text: "1",
    events: [{ type: "click", selector: "button" }],
    message: "m",
  },
  { type: "structure", rule: "contains", construct: { is: "loop", kind: "for" }, message: "m" },
  { type: "noHardcode", name: "total", mustDeriveFrom: ["price", "qty"], message: "m" },
  {
    type: "tests",
    implementation: { "cart.js": "export const total = () => 0;" },
    broken: [{ "cart.js": "export const total = () => 1;" }],
    message: "m",
  },
  { type: "custom", name: "closedShape", args: [], message: "m" },
  { type: "storage", key: "todos", contains: "milk", message: "m" },
];

describe("LessonSchema", () => {
  it("parses a valid lesson and fills defaults", () => {
    const lesson = LessonSchema.parse(validLesson());
    expect(lesson.slug).toBe("printing");
    expect(lesson.quiz[0]!.multi).toBe(false);
  });

  it("rejects a lesson whose check has an unknown type", () => {
    const input = validLesson();
    const section = input.sections[1]!;
    if (section.kind !== "exercise" || section.exercise.type !== "code") throw new Error("fixture");
    (section.exercise.checks as unknown[])[0] = { type: "sameAsSolution", message: "nope" };
    const result = LessonSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["sections", 1, "exercise", "checks", 0, "type"]);
  });

  it("rejects non-kebab slugs and duplicate exercise ids", () => {
    expect(LessonSchema.safeParse({ ...validLesson(), slug: "Printing Lesson" }).success).toBe(
      false,
    );
    const input = validLesson();
    input.sections.push(input.sections[1]!);
    const result = LessonSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(result.error?.issues.some((i) => i.message.includes("duplicate exercise id"))).toBe(
      true,
    );
  });
});

describe("CheckSchema", () => {
  it("covers exactly the ten check types", () => {
    expect([...CHECK_TYPES].sort()).toEqual(EXAMPLE_CHECKS.map((c) => c.type).sort());
  });

  it.each(EXAMPLE_CHECKS.map((c) => [c.type, c] as const))(
    "accepts a valid %s check",
    (_, check) => {
      expect(CheckSchema.safeParse(check).success).toBe(true);
    },
  );

  it("requires a failure message on every check", () => {
    for (const check of EXAMPLE_CHECKS) {
      const withoutMessage: Record<string, unknown> = { ...check };
      delete withoutMessage.message;
      expect(CheckSchema.safeParse(withoutMessage).success, check.type).toBe(false);
    }
  });

  it("requires exactly one helperCalls form", () => {
    expect(
      CheckSchema.safeParse({ type: "helperCalls", helper: "hoist/pen", message: "m" }).success,
    ).toBe(false);
    expect(
      CheckSchema.safeParse({
        type: "helperCalls",
        helper: "hoist/pen",
        countOf: "move",
        predicate: "closedShape",
        min: 1,
        message: "m",
      }).success,
    ).toBe(false);
    expect(
      CheckSchema.safeParse({
        type: "helperCalls",
        helper: "hoist/pen",
        sequence: [{ fn: "move", args: [10] }, { fn: "turn" }],
        message: "m",
      }).success,
    ).toBe(true);
  });

  it("rejects a call check with both expected and throws", () => {
    const result = CheckSchema.safeParse({
      type: "call",
      fn: "f",
      expected: 1,
      throws: { name: "TypeError" },
      message: "m",
    });
    expect(result.success).toBe(false);
  });
});

describe("ExerciseSchema", () => {
  const base = { id: "ex", prompt: "Do it.", hints };

  it("requires matching {{id}} markers for blanks", () => {
    const ok = ExerciseSchema.safeParse({
      ...base,
      type: "blanks",
      mode: "console",
      starter: { "main.js": "const x = {{value}};" },
      solution: { "main.js": "const x = 1;" },
      blanks: [{ id: "value", answer: "1" }],
      checks: [{ type: "value", name: "x", expected: 1, message: "m" }],
    });
    expect(ok.success).toBe(true);
    const missing = ExerciseSchema.safeParse({
      ...base,
      type: "blanks",
      mode: "console",
      starter: { "main.js": "const x = 1;" },
      solution: { "main.js": "const x = 1;" },
      blanks: [{ id: "value", answer: "1" }],
      checks: [{ type: "value", name: "x", expected: 1, message: "m" }],
    });
    expect(missing.success).toBe(false);
  });

  it("validates order arrangements against the lines", () => {
    const parse = (accepted: number[][]) =>
      ExerciseSchema.safeParse({ ...base, type: "order", lines: ["a", "b"], accepted }).success;
    expect(parse([[0, 1]])).toBe(true);
    expect(parse([[0, 2]])).toBe(false);
    expect(parse([[0, 0]])).toBe(false);
  });

  it("requires options that include the answer for choose-mode predictions", () => {
    const predict = {
      ...base,
      type: "predict",
      mode: "console",
      starter: { "main.js": "console.log(1 + 1)" },
      solution: { "main.js": "console.log(1 + 1)" },
      answer: "2",
      answerMode: "choose",
    };
    expect(ExerciseSchema.safeParse({ ...predict, options: ["2", "11"] }).success).toBe(true);
    expect(ExerciseSchema.safeParse({ ...predict, options: ["3", "11"] }).success).toBe(false);
    expect(ExerciseSchema.safeParse(predict).success).toBe(false);
  });

  it("rejects an unknown exercise type", () => {
    expect(ExerciseSchema.safeParse({ ...base, type: "essay" }).success).toBe(false);
  });
});

describe("QuestionSchema", () => {
  const q = {
    id: "q",
    prompt: "Pick",
    options: [
      { id: "a", text: "A", explanation: "x" },
      { id: "b", text: "B", explanation: "y" },
    ],
  };
  it("needs exactly one answer unless multi", () => {
    expect(QuestionSchema.safeParse({ ...q, correct: ["a", "b"] }).success).toBe(false);
    expect(QuestionSchema.safeParse({ ...q, correct: ["a", "b"], multi: true }).success).toBe(true);
    expect(QuestionSchema.safeParse({ ...q, correct: ["c"] }).success).toBe(false);
  });
});

describe("ProjectSchema", () => {
  const project = (): ProjectInput => ({
    slug: "star-trail",
    track: "first-steps",
    title: "Star trail",
    pitch: "Draw stars.",
    minutes: 120,
    access: "free",
    concepts: [],
    prerequisites: ["first-steps/printing"],
    mode: "canvas",
    helpers: ["hoist/pen"],
    initialFiles: { "main.js": "// start\n" },
    solutionFiles: { "main.js": "move(10);\n" },
    steps: [
      { id: "welcome", title: "Welcome", summary: "s", kind: "intro", body: "Hi" },
      {
        id: "draw",
        title: "Draw",
        summary: "s",
        kind: "practice",
        body: "Draw",
        tasks: [
          {
            id: "move",
            text: "Move",
            checks: [
              { type: "helperCalls", helper: "hoist/pen", countOf: "move", min: 1, message: "m" },
            ],
            hints,
          },
        ],
        filesAfter: { "main.js": "move(10);\n" },
      },
      { id: "recap", title: "Recap", summary: "s", kind: "recap", body: "Done" },
    ],
    extensions: ["a", "b", "c"],
  });

  it("fills filesAfter forward from initialFiles and earlier steps", () => {
    const parsed = ProjectSchema.parse(project());
    expect(parsed.steps.map((s) => s.filesAfter["main.js"])).toEqual([
      "// start\n",
      "move(10);\n",
      "move(10);\n",
    ]);
    expect(parsed.kind).toBe("guided");
  });

  it("rejects tasks on non-practice steps and practice steps without filesAfter", () => {
    const withTask = project();
    withTask.steps[0] = { ...withTask.steps[0]!, tasks: withTask.steps[1]!.tasks };
    expect(ProjectSchema.safeParse(withTask).success).toBe(false);
    const noAfter = project();
    delete noAfter.steps[1]!.filesAfter;
    expect(ProjectSchema.safeParse(noAfter).success).toBe(false);
  });

  it("requires qualified lesson references in prerequisites", () => {
    expect(ProjectSchema.safeParse({ ...project(), prerequisites: ["printing"] }).success).toBe(
      false,
    );
  });
});
