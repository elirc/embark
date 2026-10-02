// @vitest-environment node
/** The six exercise passing rules and challenges, run end to end in the Node test sandbox. */
import { describe, expect, it } from "vitest";
import {
  assembleOrder,
  exampleRequest,
  fillBlanks,
  inferHelpers,
  predictedOutputOf,
  run,
  runChallenge,
  runExercise,
  toSubmission,
} from "@/lib/checker";
import { createCheckContext } from "@/lib/checker/context";
import {
  ChallengeSchema,
  ExerciseSchema,
  type ExerciseInput,
  type ExerciseOf,
} from "@/lib/content/schemas";
import { FakeSandbox, log, runResult, sv } from "../fixtures/sandbox/fake-sandbox";
import { createVmSandbox } from "../fixtures/sandbox/vm-sandbox";

const ex = <T extends ExerciseInput>(input: T) => ExerciseSchema.parse(input);
const box = () => createVmSandbox("console");

describe("code, fix and blanks", () => {
  const code = ex({
    id: "say-hi",
    type: "code",
    prompt: "Print Hi.",
    mode: "console",
    starter: { "main.js": "" },
    solution: { "main.js": 'console.log("Hi");\n' },
    checks: [{ type: "output", mode: "equals", expected: "Hi", message: "Print exactly Hi." }],
    hints: ["a", "b", "c"],
  });

  it("passes when every check passes", async () => {
    expect((await runExercise(box(), code, { "main.js": 'console.log("Hi");' })).pass).toBe(true);
    const wrong = await runExercise(box(), code, {
      kind: "files",
      files: { "main.js": 'console.log("hi");' },
    });
    expect(wrong.firstFailure?.message).toBe(
      'Print exactly Hi. Found: "hi" (the letters match but some capitals differ).',
    );
  });

  it("fills blanks from values", async () => {
    const blanks = ex({
      id: "fill",
      type: "blanks",
      prompt: "Fill it.",
      mode: "console",
      starter: { "main.js": 'const name = "{{who}}";\nconsole.log(name);\n' },
      solution: { "main.js": 'const name = "Ada";\nconsole.log(name);\n' },
      blanks: [{ id: "who", answer: "Ada" }],
      checks: [{ type: "value", name: "name", expected: "Ada", message: "name should be Ada." }],
      hints: ["a", "b", "c"],
    });
    expect(
      (await runExercise(box(), blanks, { kind: "blanks", values: { who: "Ada" } })).pass,
    ).toBe(true);
    expect((await runExercise(box(), blanks, { kind: "blanks", values: { who: "Bo" } })).pass).toBe(
      false,
    );
    expect(fillBlanks({ a: "{{x}} {{y}}" }, { x: "1" })).toEqual({ a: "1 {{y}}" });
    await expect(runExercise(box(), code, { kind: "predict", answer: "x" })).rejects.toThrow(
      /takes files/,
    );
  });

  it("refuses a sandbox of the wrong mode", async () => {
    await expect(runExercise(createVmSandbox("canvas"), code, { "main.js": "" })).rejects.toThrow(
      /console mode/,
    );
    await expect(runExercise(null, code, { "main.js": "" })).rejects.toThrow(
      /needs a console sandbox/,
    );
  });
});

describe("predict", () => {
  const predict = ex({
    id: "guess",
    type: "predict",
    prompt: "What prints?",
    mode: "console",
    starter: { "main.js": 'console.log(2 + 3);\nconsole.log("Done");\n' },
    solution: { "main.js": 'console.log(2 + 3);\nconsole.log("Done");\n' },
    answer: "5\nDone",
    hints: ["a", "b", "c"],
  });

  it("compares the answer with the real output, forgiving whitespace", async () => {
    expect(
      (await runExercise(box(), predict, { kind: "predict", answer: " 5 \n\nDone\n" })).pass,
    ).toBe(true);
    const wrong = await runExercise(box(), predict, { kind: "predict", answer: "23\nDone" });
    expect(wrong.firstFailure?.message).toBe(
      'Your prediction does not match what the code prints. Found: the code printed 2 lines: "5", "Done".',
    );
    const caps = await runExercise(box(), predict, { kind: "predict", answer: "5\ndone" });
    expect(caps.firstFailure?.message).toContain("only the capitals differ");
    await expect(runExercise(box(), predict, { "main.js": "" })).rejects.toThrow(/takes an answer/);
  });

  it("includes uncaught errors in the real output", () => {
    const r = runResult({
      console: [log("a")],
      errors: [{ kind: "runtime", name: "TypeError", message: "x is not a function" }],
    });
    expect(predictedOutputOf(r)).toBe("a\nTypeError: x is not a function");
  });
});

describe("order", () => {
  const order = ex({
    id: "arrange",
    type: "order",
    prompt: "Order the lines.",
    lines: ["const n = 2;", "if (n > 1) {", '  console.log("big");', "}", "console.log(n);"],
    accepted: [
      [0, 1, 2, 3],
      [0, 4],
    ],
    checkIndent: true,
    hints: ["a", "b", "c"],
  }) as ExerciseOf<"order">;

  it("accepts any listed arrangement with the right indentation", async () => {
    expect(
      (
        await runExercise(null, order, {
          kind: "order",
          order: [0, 1, 2, 3],
          indents: [0, 0, 2, 0],
        })
      ).pass,
    ).toBe(true);
    expect(
      (await runExercise(null, order, { kind: "order", order: [0, 4], indents: [0, 0] })).pass,
    ).toBe(true);
  });

  it("explains wrong order, distractors, missing lines and indentation", async () => {
    const msg = async (o: number[], indents?: number[]) =>
      (
        await runExercise(
          null,
          { ...order, accepted: [[0, 1, 2, 3]] },
          { kind: "order", order: o, indents },
        )
      ).firstFailure?.message;
    expect(await msg([1, 0, 2, 3])).toBe(
      "The lines are not in a working order yet. Found: the very first line is not one the program can start with.",
    );
    expect(await msg([0, 2, 1, 3])).toContain(
      "the first 1 line is in a working order, but line 2 is not",
    );
    expect(await msg([0, 4])).toContain('a line the program does not need: "console.log(n);"');
    expect(await msg([0, 1])).toContain("2 lines placed so far, and the program needs more");
    expect(await msg([0, 1, 2, 3], [0, 0, 0, 0])).toBe(
      "The order is right, but the indentation is not. Found: line 3 is indented 0 spaces, so it sits outside the block it belongs to.",
    );
    expect(await msg([0, 1, 2, 3], [0, 0, 4, 0])).toContain("deeper inside");
    expect(await msg([0, 1, 2, 3])).toContain("indented 0 spaces");
  });

  it("runs the assembled program's checks when there are any", async () => {
    const code = ex({
      id: "x",
      type: "code",
      prompt: "p",
      mode: "console",
      starter: {},
      solution: {},
      hints: ["a", "b", "c"],
      checks: [
        { type: "output", mode: "equals", expected: "big", message: "It should print big." },
      ],
    }) as ExerciseOf<"code">;
    const withChecks = { ...order, checks: code.checks } as ExerciseOf<"order">;
    expect(assembleOrder(withChecks, [0, 1, 2, 3])).toBe(
      'const n = 2;\nif (n > 1) {\n  console.log("big");\n}\n',
    );
    expect(
      (
        await runExercise(box(), withChecks, {
          kind: "order",
          order: [0, 1, 2, 3],
          indents: [0, 0, 2, 0],
        })
      ).pass,
    ).toBe(true);
    expect(
      (await runExercise(box(), withChecks, { kind: "order", order: [0, 4], indents: [0, 0] }))
        .firstFailure?.message,
    ).toContain('"2"');
  });
});

describe("choice", () => {
  const choice = ex({
    id: "pick",
    type: "choice",
    prompt: "Pick.",
    question: {
      id: "q",
      prompt: "Which print?",
      multi: true,
      options: [
        { id: "a", text: "console.log", explanation: "It prints a line." },
        { id: "b", text: "console.error", explanation: "It prints too, as an error." },
        { id: "c", text: "print", explanation: "There is no print function in JavaScript." },
      ],
      correct: ["a", "b"],
    },
    hints: ["a", "b", "c"],
  });

  it("needs the exact set and explains the first wrong pick", async () => {
    expect((await runExercise(null, choice, { kind: "choice", selected: ["b", "a"] })).pass).toBe(
      true,
    );
    expect(
      (await runExercise(null, choice, { kind: "choice", selected: ["a", "c"] })).firstFailure
        ?.message,
    ).toBe(
      'Not quite: one of your picks is not right. Found: you picked "print": There is no print function in JavaScript.',
    );
    expect(
      (await runExercise(null, choice, { kind: "choice", selected: ["a"] })).firstFailure?.message,
    ).toContain("1 of the 2 correct answers");
    expect(
      (await runExercise(null, choice, { kind: "choice", selected: [] })).firstFailure?.message,
    ).toBe("Pick an answer first.");
    expect(
      (await runExercise(null, choice, { kind: "choice", selected: ["z"] })).firstFailure?.message,
    ).toContain('unknown option "z"');
  });
});

describe("submissions and requests", () => {
  it("treats a plain Files object as files", () => {
    expect(toSubmission({ "main.js": "x" })).toEqual({ kind: "files", files: { "main.js": "x" } });
    expect(toSubmission({ kind: "predict", answer: "5" })).toEqual({
      kind: "predict",
      answer: "5",
    });
    expect(toSubmission({ kind: "files" } as never)).toEqual({
      kind: "files",
      files: { kind: "files" },
    });
  });

  it("infers helpers from imports", () => {
    expect(
      inferHelpers({
        "main.js": 'import { move } from "hoist/pen";\nimport("hoist/api");\n"hoist/nope"',
      }),
    ).toEqual(["hoist/api", "hoist/pen"]);
    const r = exampleRequest({ files: { "index.html": "<p></p>" }, mode: "dom" });
    expect(r.entry).toBe("index.html");
    expect(r.helpers).toEqual([]);
  });
});

describe("challenges", () => {
  const challenge = ChallengeSchema.parse({
    id: "add-two",
    track: "t",
    title: "Add",
    difficulty: "easy",
    access: "free",
    concepts: [],
    statement: "Add.",
    functionName: "add",
    starter: "function add(a, b) {}\n",
    visibleTests: [{ args: [1, 2], expected: 3 }],
    hiddenTests: [
      { args: [0.1, 0.2], expected: 0.3, label: "decimals" },
      { args: [[1], 2], expected: [1, 2] },
    ],
    solution: "function add(a, b) { return Array.isArray(a) ? [...a, b] : a + b; }\n",
    explanation: "x",
    alternative: {
      code: "const add = (a, b) => (Array.isArray(a) ? a.concat(b) : a + b);\n",
      note: "n",
    },
  });

  it("runs visible and hidden tests and reports each case", async () => {
    const r = await runChallenge(box(), challenge, challenge.solution);
    expect(r.pass).toBe(true);
    expect(r.cases.map((c) => [c.label, c.hidden, c.pass])).toEqual([
      ["add(1, 2)", false, true],
      ["decimals", true, true],
      ["add([1], 2)", true, true],
    ]);
    expect((await runChallenge(box(), challenge, challenge.alternative.code)).pass).toBe(true);
  });

  it("explains wrong returns, throws and syntax errors", async () => {
    const wrong = await runChallenge(
      box(),
      challenge,
      "function add(a, b) { return String(a) + b; }",
    );
    expect(wrong.pass).toBe(false);
    expect(wrong.cases[0]!.message).toBe('add(1, 2) returned "12" (text, not a number).');
    const threw = await runChallenge(
      box(),
      challenge,
      "function add() { throw new RangeError('no'); }",
    );
    expect(threw.cases[0]!.message).toBe("add(1, 2) threw RangeError: no.");
    const broken = await runChallenge(box(), challenge, "function add( {");
    expect(broken.error?.kind).toBe("syntax");
    expect(
      broken.cases.every((c) => !c.pass && c.message.startsWith("Not run: the code could not run")),
    ).toBe(true);
    const starter = await runChallenge(box(), challenge, challenge.starter);
    expect(starter.cases[0]!.message).toBe(
      "add(1, 2) returned undefined (undefined, not a number).",
    );
  });
});

describe("check context", () => {
  it("re-runs the base files after a separate run so calls still work", async () => {
    const sandbox = new FakeSandbox(
      "console",
      () => ({ console: [log("x")] }),
      () => ({ op: "call", outcome: { ok: true, value: sv(1) }, console: [], helperCalls: [] }),
    );
    const request = {
      id: "base",
      mode: "console" as const,
      files: { "main.js": "x" },
      entry: "main.js",
      helpers: [],
    };
    const result = await run(sandbox, request);
    const ctx = createCheckContext(sandbox, request, result);
    expect(ctx.ast?.type).toBe("Program");
    expect(ctx.parse("nope.js")).toBeUndefined();
    await ctx.run({ "main.js": "y" });
    const out = await ctx.callFn("f", []);
    expect(out.ok).toBe(true);
    expect(sandbox.runs.map((r) => r.id)).toEqual(["base", "base~1", "base~2"]);
    expect(sandbox.evals[0]!.runId).toBe("base~2");
  });
});
