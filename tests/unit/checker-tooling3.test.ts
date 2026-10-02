/**
 * Content tooling pass 3: `storage` checks, the `dom` check's `prop` assertion, `value` checks
 * after events, order exercises written to another file, and the request builders.
 */
import { describe, expect, it } from "vitest";
import { orderFiles, orderPage, runExercise, exerciseRequest } from "@/lib/checker/exercise";
import { projectRequest } from "@/lib/checker/request";
import { runTask } from "@/lib/checker";
import { CheckSchema, ExerciseSchema, GlossaryTermSchema } from "@/lib/content/schemas";
import type { EvalReply } from "@/lib/runner";
import type { EvalOperation, RunRequest, RunResult } from "@/lib/runner/types";
import { FakeSandbox, fixedSandbox, sv } from "../fixtures/sandbox/fake-sandbox";
import { createVmSandbox } from "../fixtures/sandbox/vm-sandbox";

const request = (mode: RunRequest["mode"] = "dom"): RunRequest => ({
  id: "r1",
  mode,
  files: mode === "dom" ? { "index.html": "<p></p>" } : { "main.js": "" },
  entry: mode === "dom" ? "index.html" : "main.js",
  helpers: [],
});

const check = (input: unknown) => CheckSchema.parse(input);

async function verdict(
  input: unknown,
  result: Partial<RunResult>,
  onEval?: (op: EvalOperation, req: RunRequest) => EvalReply,
  mode: RunRequest["mode"] = "dom",
) {
  const sandbox = fixedSandbox(result, onEval, mode);
  const task = await runTask(sandbox, request(mode), [check(input)]);
  return task.results[0]!;
}

const snapshot = (extra: Partial<Extract<EvalReply, { op: "domEvents" }>> = {}): EvalReply => ({
  op: "domEvents",
  html: "<html><body><input id='name'></body></html>",
  console: [],
  errors: [],
  ...extra,
});

describe("storage check schema", () => {
  it("accepts the documented forms and rejects mixed or non-text forms", () => {
    const base = { type: "storage", key: "todos", message: "Save the list." };
    expect(CheckSchema.safeParse(base).success).toBe(true);
    expect(CheckSchema.safeParse({ ...base, exists: false }).success).toBe(true);
    expect(CheckSchema.safeParse({ ...base, equals: "3" }).success).toBe(true);
    expect(CheckSchema.safeParse({ ...base, equals: [1], json: true }).success).toBe(true);
    expect(CheckSchema.safeParse({ ...base, equals: 3 }).success).toBe(false);
    expect(CheckSchema.safeParse({ ...base, equals: "a", contains: "b" }).success).toBe(false);
    expect(
      CheckSchema.safeParse({
        ...base,
        contains: { done: true },
        json: true,
        events: [{ type: "click", selector: "#add" }],
      }).success,
    ).toBe(true);
  });
});

describe("storage check", () => {
  const base = { type: "storage", key: "todos", message: "Save the list in localStorage." };

  it("reads RunResult.storage when there are no events", async () => {
    const storage = { todos: '[{"text":"milk","done":false}]', theme: "dark" };
    expect((await verdict(base, { storage })).pass).toBe(true);
    expect((await verdict({ ...base, key: "theme", equals: "dark" }, { storage })).pass).toBe(true);
    const wrong = await verdict({ ...base, key: "theme", equals: "light" }, { storage });
    expect(wrong.pass).toBe(false);
    expect(wrong.message).toBe(
      'Save the list in localStorage. Found: localStorage["theme"] holds "dark".',
    );
    expect((await verdict({ ...base, key: "theme", contains: "ar" }, { storage })).pass).toBe(true);
    expect(
      (await verdict({ ...base, equals: [{ text: "milk", done: false }], json: true }, { storage }))
        .pass,
    ).toBe(true);
    expect(
      (await verdict({ ...base, contains: { text: "milk" }, json: true }, { storage })).pass,
    ).toBe(true);
    const notThere = await verdict(
      { ...base, contains: { text: "eggs" }, json: true },
      { storage },
    );
    expect(notThere.message).toContain('Found: localStorage["todos"] parses to [');
  });

  it("explains a missing key, an empty store, invalid JSON and a key that should be gone", async () => {
    expect((await verdict(base, { storage: {} })).message).toContain("localStorage is empty");
    expect((await verdict(base, { storage: { a: "1" } })).message).toContain(
      'localStorage has no "todos" key (it has "a")',
    );
    expect((await verdict({ ...base, exists: false }, { storage: { a: "1" } })).pass).toBe(true);
    expect(
      (await verdict({ ...base, exists: false }, { storage: { todos: "[]" } })).message,
    ).toContain('localStorage["todos"] holds "[]"');
    expect(
      (await verdict({ ...base, equals: [], json: true }, { storage: { todos: "[oops" } })).message,
    ).toContain("which is not valid JSON");
    expect((await verdict(base, {})).message).toContain("did not report its localStorage");
  });

  it("reads the storage after replaying events (dom check replay path)", async () => {
    const seen: EvalOperation[] = [];
    const result = await verdict(
      { ...base, events: [{ type: "click", selector: "#add" }], equals: "[1]" },
      { storage: {} },
      (op) => {
        seen.push(op);
        return snapshot({ storage: { todos: "[1]" } });
      },
    );
    expect(result.pass).toBe(true);
    expect(seen[0]).toMatchObject({ op: "domEvents", events: [{ selector: "#add" }] });
    // A runner that does not report storage after events is never mistaken for "unchanged".
    const old = await verdict(
      { ...base, events: [{ type: "click", selector: "#add" }] },
      { storage: { todos: "[]" } },
      () => snapshot(),
    );
    expect(old.message).toContain("did not report its localStorage after the events");
  });
});

describe("dom prop", () => {
  const base = { type: "dom", selector: "#name", message: "Clear the box." };

  it("asks the sandbox for the live property and compares it", async () => {
    const ops: EvalOperation[] = [];
    const ok = await verdict({ ...base, prop: { name: "value", equals: "" } }, {}, (op) => {
      ops.push(op);
      return snapshot({ props: { "#name": { value: sv("") } } });
    });
    expect(ok.pass).toBe(true);
    expect(ops[0]).toMatchObject({ op: "domEvents", events: [], props: { "#name": ["value"] } });
    const bad = await verdict({ ...base, prop: { name: "value", equals: "" } }, {}, () =>
      snapshot({ props: { "#name": { value: sv("Ada") } } }),
    );
    expect(bad.message).toBe('Clear the box. Found: <input#name> has value "Ada".');
    const typed = await verdict({ ...base, prop: { name: "checked", equals: true } }, {}, () =>
      snapshot({ props: { "#name": { checked: sv("yes") } } }),
    );
    expect(typed.message).toContain("(text, not true or false)");
  });

  it("falls back to the reflected attributes of the snapshot", async () => {
    const html = '<html><body><input id="name" value="Ada"><input id="ok" checked></body></html>';
    expect(
      (
        await verdict({ ...base, prop: { name: "value", equals: "Ada" } }, {}, () =>
          snapshot({ html }),
        )
      ).pass,
    ).toBe(true);
    expect(
      (
        await verdict(
          { ...base, selector: "#ok", prop: { name: "checked", equals: true } },
          {},
          () => snapshot({ html }),
        )
      ).pass,
    ).toBe(true);
    expect(
      (
        await verdict({ ...base, prop: { name: "selectionStart", equals: 0 } }, {}, () =>
          snapshot({ html }),
        )
      ).message,
    ).toContain("could not report the `selectionStart` property");
  });
});

describe("value after events", () => {
  const base = { type: "value", name: "state.score", expected: 1, message: "Count the point." };

  it("replays the events, then reads the binding on the same run", async () => {
    const ops: EvalOperation[] = [];
    const sandbox = new FakeSandbox(
      "dom",
      () => ({ globals: { state: sv({ score: 0 }) }, dom: { html: "<p></p>" } }),
      (op) => {
        ops.push(op);
        if (op.op === "read") return { op: "read", found: true, value: sv({ score: 1 }) };
        return snapshot();
      },
    );
    const task = await runTask(sandbox, request(), [
      check({ ...base, events: [{ type: "click", selector: "#right" }] }),
      check({ ...base, expected: 0 }),
    ]);
    expect(task.results.map((r) => r.pass)).toEqual([true, true]);
    expect(ops.map((o) => o.op)).toEqual(["domEvents", "read"]);
    expect(ops[1]).toEqual({ op: "read", name: "state" });
  });

  it("says what it found after the events", async () => {
    const result = await verdict(
      { ...base, events: [{ type: "click", selector: "#right" }] },
      { globals: { state: sv({ score: 1 }) } },
      (op) =>
        op.op === "read" ? { op: "read", found: true, value: sv({ score: 0 }) } : snapshot(),
    );
    expect(result.message).toBe("Count the point. Found: `state.score` is 0.");
    const gone = await verdict(
      { ...base, events: [{ type: "click", selector: "#right" }] },
      {},
      (op) => (op.op === "read" ? { op: "read", found: false } : snapshot()),
    );
    expect(gone.message).toContain("no top-level variable called `state`");
  });
});

describe("order exercises with `file`", () => {
  const exercise = ExerciseSchema.parse({
    type: "order",
    id: "add-item",
    prompt: "Put the lines in order.",
    hints: ["a", "b", "c"],
    mode: "dom",
    file: "main.js",
    lines: ['const list = document.querySelector("ul");', 'list.append("x");'],
    accepted: [[0, 1]],
    checks: [{ type: "dom", selector: "ul", text: "x", message: "Add it." }],
  });

  it("writes the arranged lines to `file` and supplies a page that loads it", () => {
    if (exercise.type !== "order") throw new Error("not order");
    const files = orderFiles(exercise, [0, 1]);
    expect(files["main.js"]).toBe(
      'const list = document.querySelector("ul");\nlist.append("x");\n',
    );
    expect(files["index.html"]).toBe(orderPage("main.js"));
    expect(files["index.html"]).toContain('<script type="module" src="main.js"></script>');
    const withPage = { ...exercise, files: { "index.html": "<ul></ul>" } };
    expect(orderFiles(withPage, [0, 1])["index.html"]).toBe("<ul></ul>");
    const plain = { ...exercise, file: undefined };
    expect(Object.keys(orderFiles(plain, [0, 1]))).toEqual(["index.html"]);
  });

  it("runs the checks against those files", async () => {
    const runs: RunRequest[] = [];
    const sandbox = new FakeSandbox("dom", (req) => {
      runs.push(req);
      return { dom: { html: "<html><body><ul>x</ul></body></html>" } };
    });
    const result = await runExercise(sandbox, exercise, { kind: "order", order: [0, 1] });
    expect(result.pass).toBe(true);
    expect(Object.keys(runs[0]!.files).sort()).toEqual(["index.html", "main.js"]);
    expect(runs[0]!.entry).toBe("index.html");
  });
});

describe("storage seeds in request builders", () => {
  it("passes an exercise's or project's storage and storageKey to every request", () => {
    const ex = ExerciseSchema.parse({
      type: "code",
      id: "best",
      prompt: "x",
      hints: ["a", "b", "c"],
      mode: "dom",
      starter: { "index.html": "" },
      solution: { "index.html": "" },
      storage: { best: "7" },
      storageKey: "best-score",
      checks: [{ type: "storage", key: "best", message: "m" }],
    });
    if (ex.type !== "code") throw new Error("not code");
    expect(exerciseRequest(ex, ex.starter)).toMatchObject({
      storage: { best: "7" },
      storageKey: "best-score",
    });
    const req = projectRequest(
      { slug: "todo", mode: "dom", helpers: [], storage: { items: "[]" } },
      { "index.html": "" },
    );
    expect(req.storage).toEqual({ items: "[]" });
    expect(req.fakeClock).toBeUndefined();
  });
});

describe("glossary commonWord", () => {
  it("is an optional boolean on terms", () => {
    const term = {
      slug: "set-collection",
      title: "Set",
      definition: "x",
      example: { files: { "main.js": "" }, mode: "console" },
      mistakes: ["m"],
      lessons: [],
    };
    expect(GlossaryTermSchema.parse(term).commonWord).toBeUndefined();
    expect(GlossaryTermSchema.parse({ ...term, commonWord: true }).commonWord).toBe(true);
  });
});

describe("storage checks against a real run (vm sandbox)", () => {
  it("restore-on-load is checked from the exercise's storage seed", async () => {
    const ex = ExerciseSchema.parse({
      type: "code",
      id: "visits",
      prompt: "Count visits.",
      hints: ["a", "b", "c"],
      mode: "console",
      storage: { visits: "2" },
      starter: { "main.js": "" },
      solution: {
        "main.js":
          'const visits = Number(localStorage.getItem("visits") ?? 0) + 1;\nlocalStorage.setItem("visits", String(visits));\n',
      },
      checks: [
        { type: "value", name: "visits", expected: 3, message: "Read the saved count." },
        { type: "storage", key: "visits", equals: "3", message: "Save the new count." },
      ],
    });
    if (ex.type !== "code") throw new Error("not code");
    const good = await runExercise(createVmSandbox("console"), ex, ex.solution);
    expect(good.pass).toBe(true);
    const forgetful = await runExercise(createVmSandbox("console"), ex, {
      "main.js": 'const visits = Number(localStorage.getItem("visits") ?? 0) + 1;\n',
    });
    expect(forgetful.results.map((r) => r.pass)).toEqual([true, false]);
    expect(forgetful.firstFailure?.message).toBe(
      'Save the new count. Found: localStorage["visits"] holds "2".',
    );
  });
});
