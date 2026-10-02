/**
 * Content tooling pass (after track 1): output closeness hints, `value` paths, hoist/card
 * predicates and the engine's wording for syntax errors.
 */
import { describe, expect, it } from "vitest";
import { runTask } from "@/lib/checker";
import { closenessHint } from "@/lib/checker/checks/output";
import { lookupPath, parseValuePath } from "@/lib/checker/checks/value";
import { cardFieldMatches, cardRendered, cardShows } from "@/lib/checker/predicates/card";
import { helperCallPredicates } from "@/lib/checker/predicates";
import { CheckSchema } from "@/lib/content/schemas";
import { captureRealTimers, createMacrotask } from "@/lib/runner/sandbox/clock";
import { Executor, type ExecutorEnv } from "@/lib/runner/sandbox/executor";
import type { RunRequest, RunResult, SandboxToHostMessage } from "@/lib/runner/types";
import { call, fixedSandbox, log, sv } from "../fixtures/sandbox/fake-sandbox";

const request = (): RunRequest => ({
  id: "r1",
  mode: "console",
  files: { "main.js": "" },
  entry: "main.js",
  helpers: [],
});

async function verdict(input: unknown, result: Partial<RunResult>) {
  const task = await runTask(fixedSandbox(result), request(), [CheckSchema.parse(input)]);
  return task.results[0]!;
}

describe("output closeness hints", () => {
  it("names line breaks instead of punctuation", () => {
    expect(closenessHint("Ready Set Go!", "Ready\nSet\nGo!")).toBe(
      "the text matches but the line breaks differ: expected 3 lines, found 1",
    );
    expect(closenessHint("Ready\nSet\nGo!", "Ready Set Go!")).toBe(
      "the text matches but the line breaks differ: expected 1 line, found 3",
    );
    expect(closenessHint("ready set go!", "Ready\nSet\nGo!")).toBe(
      "the text matches but the line breaks and some capitals differ: expected 3 lines, found 1",
    );
    expect(closenessHint("Ready, Set, Go", "Ready\nSet\nGo!")).toBe(
      "the words match but the line breaks and punctuation differ: expected 3 lines, found 1",
    );
  });

  it("keeps the single-line hints", () => {
    expect(closenessHint("hello, ada", "Hello, Ada")).toBe(
      "the letters match but some capitals differ",
    );
    expect(closenessHint("a  b", "a b")).toBe("the words match but the spacing differs");
    expect(closenessHint("A  B", "a b")).toBe(
      "the words match but the capitals and spacing differ",
    );
    expect(closenessHint("Hi Ada", "Hi, Ada!")).toBe("the words match but the punctuation differs");
    expect(closenessHint("x", "y")).toBeUndefined();
    expect(closenessHint("", "y")).toBeUndefined();
  });

  it("separates indentation from spacing inside a line", () => {
    expect(closenessHint("  Ready\nGo", "Ready\nGo")).toBe(
      "the text matches but the indentation (spaces at the start of a line) differs",
    );
    expect(closenessHint("Ready  now\nGo", "Ready now\nGo")).toBe(
      "the words match but the spacing differs",
    );
  });

  it("describes missing and extra lines without showing them", () => {
    expect(closenessHint("3\n2", "3\n2\n1\nLift-off!")).toBe(
      "the first 2 lines match, but 2 lines are missing at the end",
    );
    expect(closenessHint("2\n1", "3\n2\n1")).toBe(
      "the last 2 lines match, but 1 line is missing at the start",
    );
    expect(closenessHint("3\n2\n1\ndebug", "3\n2\n1")).toBe(
      "the expected lines are all there, followed by 1 extra line",
    );
    expect(closenessHint("debug\nmore\n3\n2", "3\n2")).toBe(
      "the expected lines are all there, after 2 extra lines at the start",
    );
    expect(closenessHint("a\n\nb", "a\nb")).toBe(
      "the text matches but the blank lines differ: expected 2 lines, found 3",
    );
    expect(closenessHint("x", "a\nb")).toBe("1 line where 2 were expected");
  });

  it("appears in the Found clause of an output check", async () => {
    const r = await verdict(
      {
        type: "output",
        mode: "equals",
        expected: "Ready\nSet\nGo!",
        message: "Print the three words on their own lines.",
      },
      { console: [log("Ready Set Go!")] },
    );
    expect(r.message).toBe(
      'Print the three words on their own lines. Found: "Ready Set Go!" (the text matches but the line breaks differ: expected 3 lines, found 1).',
    );
  });
});

describe("value paths", () => {
  const base = { type: "value", message: "Check the value." } as const;
  const globals = {
    title: sv("Soup"),
    name: sv("Ada"),
    items: sv(["a", "b", "c"]),
    user: sv({ address: { city: "Leeds" }, "dark mode": true }),
    list: sv([{ name: "x" }, { name: "y" }, { name: "z" }]),
    tags: sv(new Set(["a", "b"])),
    prices: sv(
      new Map([
        ["tea", 2],
        ["cake", 3],
      ]),
    ),
    count: sv(5),
  };
  const get = (path: string) => {
    const r = lookupPath({ exports: {}, globals }, path);
    return r.found ? r.value : r;
  };

  it("parses the path grammar", () => {
    expect(parseValuePath("list[2].name")).toEqual({
      name: "list",
      steps: [{ index: 2 }, { key: "name" }],
    });
    expect(parseValuePath('user["dark mode"]')).toEqual({
      name: "user",
      steps: [{ key: "dark mode" }],
    });
    expect(parseValuePath("list.0")).toEqual({ name: "list", steps: [{ index: 0 }] });
    expect(parseValuePath("a[x]")).toBeUndefined();
    expect(parseValuePath("1abc")).toBeUndefined();
    expect(parseValuePath("a..b")).toBeUndefined();
  });

  it("follows strings, arrays, objects, Maps and Sets", () => {
    expect(get("title.length")).toEqual(sv(4));
    expect(get("name[0]")).toEqual(sv("A"));
    expect(get("items.length")).toEqual(sv(3));
    expect(get("items[1]")).toEqual(sv("b"));
    expect(get("user.address.city")).toEqual(sv("Leeds"));
    expect(get('user["dark mode"]')).toEqual(sv(true));
    expect(get("list[2].name")).toEqual(sv("z"));
    expect(get("tags.size")).toEqual(sv(2));
    expect(get("prices.size")).toEqual(sv(2));
  });

  it("explains where a path stops", async () => {
    expect(get("name[9]")).toMatchObject({ found: false, reason: "no-step", at: "name" });
    const r = await verdict({ ...base, name: "count.length", expected: 1 }, { globals });
    expect(r.message).toBe("Check the value. Found: `count` is 5, which has no `.length`.");
    const deep = await verdict({ ...base, name: "user.adress.city", expected: "x" }, { globals });
    expect(deep.message).toContain("which has no `.adress`");
    const bad = await verdict({ ...base, name: "user[city]", expected: "x" }, { globals });
    expect(bad.message).toContain("is not a valid path");
    const missing = await verdict({ ...base, name: "nope.length", expected: 1 }, { globals });
    expect(missing.message).toContain("no top-level variable called `nope`");
    const ok = await verdict({ ...base, name: "title.length", expected: 4 }, { globals });
    expect(ok.pass).toBe(true);
    const wrong = await verdict({ ...base, name: "title.length", expected: 5 }, { globals });
    expect(wrong.message).toBe("Check the value. Found: `title.length` is 4.");
  });
});

describe("hoist/card predicates", () => {
  const card = (data: unknown) => call("hoist/card", "render", data);
  const soup = { title: "Red lentil soup", serves: 4, time: "40 min", tags: ["vegan", "quick"] };

  it("are registered by name", () => {
    expect(helperCallPredicates.cardShows).toBe(cardShows);
    expect(helperCallPredicates.cardFieldMatches).toBe(cardFieldMatches);
    expect(helperCallPredicates.cardRendered).toBe(cardRendered);
  });

  it("cardShows checks some fields of the last card", () => {
    const calls = [card({ title: "Draft" }), card(soup)];
    expect(cardShows(calls, [{ title: "Red lentil soup", serves: 4 }])).toEqual({ pass: true });
    expect(cardShows(calls, [{ tags: ["vegan", "quick"] }]).pass).toBe(true);
    expect(cardShows(calls, [{ title: "Draft" }])).toEqual({
      pass: false,
      actual: 'the last card `title` is "Red lentil soup"',
    });
    expect(cardShows(calls, [{ title: "Draft" }, { any: true }])).toEqual({ pass: true });
    expect(cardShows([card({ ...soup, serves: "4" })], [{ serves: 4 }])).toEqual({
      pass: false,
      actual: 'the card `serves` is "4" (text, not a number)',
    });
    expect(
      cardShows([card({ ...soup, title: " Red lentil soup " })], [{ title: soup.title }]),
    ).toEqual({
      pass: false,
      actual: 'the card `title` is " Red lentil soup " (check the spaces at the start and end)',
    });
    expect(cardShows([card({ title: "x" })], [{ serves: 4 }])).toEqual({
      pass: false,
      actual: "the card has no `serves` field",
    });
    expect(cardShows([card({ title: "x" })], [{ serves: undefined }]).pass).toBe(true);
    expect(cardShows([], [{ title: "x" }])).toEqual({
      pass: false,
      actual: "no card was rendered",
    });
    expect(
      cardShows([card({ title: "a" }), card({ title: "b" })], [{ title: "c" }, { any: true }]),
    ).toEqual({
      pass: false,
      actual: 'none of the 2 cards matches; the last card `title` is "b"',
    });
    expect(cardShows([card("text")], [{ title: "x" }]).actual).toContain("not given an object");
    expect(cardShows([card(soup)], ["title"]).actual).toContain("args are not valid");
    // A float sum on the card still equals the written number.
    expect(cardShows([card({ cost: 0.1 + 0.2 })], [{ cost: 0.3 }]).pass).toBe(true);
  });

  it("cardFieldMatches tests the text the card shows", () => {
    const calls = [card(soup)];
    expect(cardFieldMatches(calls, ["title", "^Red"])).toEqual({ pass: true });
    expect(cardFieldMatches(calls, ["tags", "^vegan, quick$"])).toEqual({ pass: true });
    expect(cardFieldMatches(calls, ["title", "^red", "i"]).pass).toBe(true);
    expect(cardFieldMatches(calls, ["serves", "^\\d+ people$"])).toEqual({
      pass: false,
      actual: 'the card\'s `serves` shows "4"',
    });
    expect(cardFieldMatches(calls, ["cost", "."]).actual).toBe("the card has no `cost` field");
    expect(cardFieldMatches(calls, ["title", "("]).actual).toContain("not a valid regular");
    expect(cardFieldMatches(calls, [1]).actual).toContain("args are not valid");
    expect(cardFieldMatches([], ["title", "."]).actual).toBe("no card was rendered");
  });

  it("cardRendered counts render calls", () => {
    expect(cardRendered([card(soup)], [])).toEqual({ pass: true });
    expect(cardRendered([card(soup)], [2])).toEqual({
      pass: false,
      actual: "1 card was rendered",
    });
    expect(cardRendered([call("hoist/card", "clear")], [])).toEqual({
      pass: false,
      actual: "no card was rendered",
    });
  });

  it("works inside a helperCalls check, on any task", async () => {
    const r = await verdict(
      {
        type: "helperCalls",
        helper: "hoist/card",
        predicate: "cardShows",
        args: [{ serves: 4 }],
        message: "The card should show how many people the soup serves.",
      },
      { helperCalls: [card({ ...soup, serves: 2 })] },
    );
    expect(r.message).toBe(
      "The card should show how many people the soup serves. Found: the card `serves` is 2.",
    );
  });
});

describe("syntax errors in the engine's own words", () => {
  function harness(importError: unknown) {
    const messages: SandboxToHostMessage[] = [];
    const codes: string[] = [];
    const real = captureRealTimers(globalThis);
    const g = Object.assign(new EventTarget(), {
      console: {} as Console,
      Math: Object.create(Math) as Math,
      Date,
      performance: { now: () => performance.now() },
      navigator: {},
    }) as unknown as typeof globalThis;
    const env: ExecutorEnv = {
      global: g,
      isWorker: true,
      document: null,
      post: (m) => messages.push(structuredClone(m)),
      createModuleUrl: (code) => {
        codes.push(code);
        return `blob:test/${codes.length}`;
      },
      importModule: () =>
        importError === undefined ? Promise.resolve({}) : Promise.reject(importError),
      real,
      macrotask: createMacrotask(globalThis, real),
    };
    const executor = new Executor(env);
    executor.start("console");
    const run = async (files: Record<string, string>, file = "main.js") => {
      await executor.handle({
        v: 1,
        type: "run",
        request: { id: "r", mode: "console", files, entry: "main.js", helpers: [] },
        program: {
          modules: [],
          entries: [],
          errors: [
            {
              kind: "syntax",
              name: "SyntaxError",
              message: "Unexpected token",
              file,
              line: 2,
              column: 20,
            },
          ],
          warnings: [],
        },
      } as never);
      for (let i = 0; i < 50 && !messages.some((m) => m.type === "done"); i++) {
        await new Promise((r) => setTimeout(r, 5));
      }
      const done = messages.find((m) => m.type === "done") as
        Extract<SandboxToHostMessage, { type: "done" }> | undefined;
      return { result: done?.result, codes };
    };
    return { run };
  }

  const files = { "main.js": 'const a = 1;\nconsole.log("a" a);\n' };

  it("reports the engine's message with the parser's position", async () => {
    const engine = Object.assign(new Error("missing ) after argument list"), {
      name: "SyntaxError",
    });
    const { result, codes } = await harness(engine).run(files);
    expect(result?.errors).toEqual([
      {
        kind: "syntax",
        name: "SyntaxError",
        message: "missing ) after argument list",
        file: "main.js",
        line: 2,
        column: 20,
      },
    ]);
    // The probe can never run: its first import does not resolve.
    expect(codes[0]).toBe(`import "hoist-syntax-probe";${files["main.js"]}`);
  });

  it("keeps the parser's message when the engine has none", async () => {
    const resolveError = new TypeError('Failed to resolve module specifier "hoist-syntax-probe"');
    expect((await harness(resolveError).run(files)).result?.errors[0]?.message).toBe(
      "Unexpected token",
    );
    expect((await harness(undefined).run(files)).result?.errors[0]?.message).toBe(
      "Unexpected token",
    );
    // HTML inline scripts and unknown files are not probed.
    const html = await harness(new SyntaxError("x")).run({ "index.html": "<p>" }, "index.html");
    expect(html.result?.errors[0]?.message).toBe("Unexpected token");
    expect(html.codes).toEqual([]);
  });
});
