import { describe, expect, it, vi } from "vitest";
import { createStorage, STORAGE_QUOTA } from "@/lib/runner/sandbox/storage";
import { installConsole } from "@/lib/runner/sandbox/console";
import {
  formatStack,
  LoopGuardError,
  ModuleTable,
  parseStack,
  toRuntimeError,
} from "@/lib/runner/sandbox/stack";
import { validateHostMessage } from "@/lib/runner/sandbox/validate";
import { neutralize } from "@/lib/runner/sandbox/neutralize";
import {
  dispatchDomEvent,
  MissingElementError,
  snapshotHtml,
} from "@/lib/runner/sandbox/dom-events";
import { parseSandboxMessage } from "@/lib/runner/types";
import * as constants from "@/lib/runner/constants";
import * as types from "@/lib/runner/types";
import { HELPER_MODULES } from "@/lib/content/schemas";
import { HELPER_EXPORTS, HELPER_NAMES, helperExportNames } from "@/lib/helpers/exports";

describe("storage shim", () => {
  it("implements the Storage API with property access", () => {
    const onChange = vi.fn();
    const { storage, snapshot } = createStorage({ a: "1" }, onChange);
    expect(storage.getItem("a")).toBe("1");
    expect(storage.getItem("missing")).toBeNull();
    storage.setItem("n", 5 as unknown as string);
    expect(storage.getItem("n")).toBe("5");
    (storage as unknown as Record<string, unknown>).theme = { dark: true };
    expect(storage.getItem("theme")).toBe("[object Object]");
    expect((storage as unknown as Record<string, unknown>).a).toBe("1");
    expect(storage.length).toBe(3);
    expect(storage.key(0)).toBe("a");
    expect(storage.key(9)).toBeNull();
    expect(Object.keys(storage)).toEqual(["a", "n", "theme"]);
    expect("a" in storage).toBe(true);
    expect("getItem" in storage).toBe(true);
    expect(Object.getOwnPropertyDescriptor(storage, "a")?.value).toBe("1");
    expect(Object.getOwnPropertyDescriptor(storage, "zz")).toBeUndefined();
    expect(String(storage)).toBe("[object Storage]");
    delete (storage as unknown as Record<string, unknown>).n;
    storage.removeItem("missing");
    expect(snapshot()).toEqual({ a: "1", theme: "[object Object]" });
    (storage as unknown as Record<string, unknown>).getItem = "ignored";
    expect(typeof storage.getItem).toBe("function");
    storage.clear();
    storage.clear();
    expect(storage.length).toBe(0);
    expect(onChange).toHaveBeenCalledTimes(4);
    expect(() => (storage.setItem as (k: string) => void)("only-key")).toThrow(
      /needs a key and a value/,
    );
  });

  it("enforces a quota", () => {
    const { storage } = createStorage();
    storage.setItem("big", "x".repeat(STORAGE_QUOTA - 10));
    expect(() => storage.setItem("more", "x".repeat(20))).toThrow(/Storage is full/);
    storage.setItem("big", "small");
    expect(() => storage.setItem("more", "x".repeat(20))).not.toThrow();
  });
});

describe("console capture", () => {
  it("maps every console method to a level", () => {
    const target = {} as Console;
    const emit = vi.fn();
    installConsole(target, emit);
    target.log("a", 1);
    target.info("i");
    target.warn("w");
    target.error("e");
    target.debug("d");
    target.dir({ x: 1 });
    target.dirxml("x");
    target.trace();
    target.trace("t");
    target.table([1]);
    target.assert(true, "fine");
    target.assert(false, "broken");
    target.count();
    target.count("k");
    target.count();
    target.countReset();
    target.count();
    target.time("t");
    target.timeLog("t", "mid");
    target.timeEnd("t");
    target.timeEnd("t");
    target.timeLog("nope");
    target.group("G");
    target.group();
    target.groupCollapsed("C");
    target.groupEnd();
    target.clear();
    const levels = emit.mock.calls.map(
      ([level, args]) => `${level}:${(args as unknown[]).map(String).join(" ")}`,
    );
    expect(levels.slice(0, 13)).toEqual([
      "log:a 1",
      "info:i",
      "warn:w",
      "error:e",
      "log:d",
      "log:[object Object]",
      "log:x",
      "log:console.trace()",
      "log:t",
      "table:1",
      "error:Assertion failed: broken",
      "log:default: 1",
      "log:k: 1",
    ]);
    expect(levels.slice(13, 15)).toEqual(["log:default: 2", "log:default: 1"]);
    expect(levels[15]).toMatch(/^log:t: \d+ ms mid$/);
    expect(levels[16]).toMatch(/^log:t: \d+ ms$/);
    expect(levels.slice(17)).toEqual(["log:G", "log:C"]);
  });
});

describe("error mapping", () => {
  const table = new ModuleTable();
  table.add("blob:null/aaa", { file: "main.js", edits: [[3, 0, 0, 10]] });
  table.add("blob:null/bbb", { file: "lib/b.js", edits: [] });

  it("parses V8 and Gecko stacks", () => {
    const v8 =
      "TypeError: x\n    at add (blob:null/aaa:3:15)\n    at async blob:null/bbb:1:1\n    at new Thing (about:srcdoc:1:99)\nnot a frame";
    expect(parseStack(v8)).toEqual([
      { fn: "add", url: "blob:null/aaa", line: 3, column: 15 },
      { fn: undefined, url: "async blob:null/bbb", line: 1, column: 1 },
      { fn: "new Thing", url: "about:srcdoc", line: 1, column: 99 },
    ]);
    expect(parseStack("add@blob:null/aaa:3:15\n@blob:null/bbb:2:1")).toEqual([
      { fn: "add", url: "blob:null/aaa", line: 3, column: 15 },
      { fn: undefined, url: "blob:null/bbb", line: 2, column: 1 },
    ]);
    expect(parseStack(undefined)).toEqual([]);
  });

  it("maps learner frames, drops runtime frames and rewrites blob URLs in messages", () => {
    expect(table.size).toBe(2);
    expect(
      table.learnerFrames(
        "Error\n    at f (blob:null/aaa:3:15)\n    at about:srcdoc:1:1\n    at g (blob:null/bbb:7:2)",
      ),
    ).toEqual([
      { fn: "f", file: "main.js", line: 3, column: 5 },
      { fn: "g", file: "lib/b.js", line: 7, column: 2 },
    ]);
    expect(table.get("blob:null/zzz")).toBeUndefined();
    expect(
      table.rewriteMessage(
        "The requested module 'blob:null/bbb' does not provide an export named 'x'",
      ),
    ).toBe("The requested module 'lib/b.js' does not provide an export named 'x'");
    expect(formatStack("E", "m", [{ file: "a.js", line: 1, column: 2 }])).toBe(
      "E: m\n    at a.js:1:2",
    );
  });

  it("classifies errors", () => {
    const runtime = new TypeError("bad");
    runtime.stack = "TypeError: bad\n    at go (blob:null/bbb:4:9)";
    expect(toRuntimeError(runtime, table)).toEqual({
      kind: "runtime",
      name: "TypeError",
      message: "bad",
      file: "lib/b.js",
      line: 4,
      column: 9,
      stack: "TypeError: bad\n    at go (lib/b.js:4:9)",
    });
    const overflow = new RangeError("Maximum call stack size exceeded");
    overflow.stack = "RangeError: Maximum call stack size exceeded\n    at f (blob:null/bbb:1:1)";
    expect(toRuntimeError(overflow, table)).toMatchObject({
      kind: "stackOverflow",
      name: "RangeError",
      line: 1,
    });
    expect(
      toRuntimeError(Object.assign(new Error("too much recursion"), { name: "RangeError" }), table)
        .kind,
    ).toBe("stackOverflow");
    const link = new SyntaxError(
      "The requested module 'blob:null/bbb' does not provide an export named 'x'",
    );
    expect(toRuntimeError(link, table)).toMatchObject({
      kind: "syntax",
      message: expect.stringContaining("'lib/b.js'"),
    });
    expect(toRuntimeError(new LoopGuardError("main.js", 4), table)).toEqual({
      kind: "loopGuard",
      name: "LoopGuardError",
      message: constants.LOOP_GUARD_MESSAGE,
      file: "main.js",
      line: 4,
    });
    expect(toRuntimeError(new LoopGuardError(), table)).toEqual({
      kind: "loopGuard",
      name: "LoopGuardError",
      message: constants.LOOP_GUARD_MESSAGE,
    });
    expect(toRuntimeError("plain text", table)).toEqual({
      kind: "runtime",
      name: "Error",
      message: "Uncaught plain text",
    });
    expect(toRuntimeError({ code: 7 }, table, "unhandledRejection")).toEqual({
      kind: "unhandledRejection",
      name: "Error",
      message: 'Uncaught {"code":7}',
    });
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(toRuntimeError(circular, table).message).toBe("Uncaught [object Object]");
    expect(toRuntimeError(undefined, table).message).toBe("Uncaught undefined");
    const odd = { name: "Custom", message: "m", stack: 5 } as unknown;
    expect(toRuntimeError(odd, table)).toMatchObject({
      kind: "runtime",
      name: "Custom",
      message: "m",
    });
  });
});

describe("protocol validation", () => {
  const request = {
    id: "r",
    mode: "console",
    files: { "main.js": "" },
    entry: "main.js",
    helpers: [],
  };

  it("accepts well-formed host messages in the sandbox", () => {
    expect(validateHostMessage({ v: 1, type: "ping", nonce: "n" })).not.toBeNull();
    expect(validateHostMessage({ v: 1, type: "run", request })).not.toBeNull();
    expect(
      validateHostMessage({
        v: 1,
        type: "run",
        request: { ...request, fixtures: [], storage: { a: "b" } },
        program: { modules: [], entries: [], errors: [], warnings: [] },
      }),
    ).not.toBeNull();
    for (const op of [
      { op: "call", fn: "f", args: [] },
      { op: "read", name: "x" },
      { op: "domEvents", events: [{ type: "click", selector: "#a" }] },
      { op: "domEvents", events: [], styles: { "#a": ["color"] } },
    ]) {
      expect(
        validateHostMessage({ v: 1, type: "evalRequest", runId: "r", callId: "c", request: op }),
      ).not.toBeNull();
    }
    expect(validateHostMessage({ v: 1, type: "replay", runId: "r" })).not.toBeNull();
  });

  it("drops malformed messages in the sandbox", () => {
    const bad: unknown[] = [
      null,
      "run",
      [],
      { v: 2, type: "ping", nonce: "n" },
      { v: 1, type: "ping" },
      { v: 1, type: "unknown" },
      { v: 1, type: "run", request: { ...request, id: "" } },
      { v: 1, type: "run", request: { ...request, mode: "shell" } },
      { v: 1, type: "run", request: { ...request, files: { "a.js": 1 } } },
      { v: 1, type: "run", request: { ...request, entry: 3 } },
      { v: 1, type: "run", request: { ...request, fixtures: {} } },
      { v: 1, type: "run", request: { ...request, storage: { a: 1 } } },
      {
        v: 1,
        type: "run",
        request,
        program: { modules: {}, entries: [], errors: [], warnings: [] },
      },
      { v: 1, type: "run", request, program: { modules: [], entries: [], errors: [] } },
      {
        v: 1,
        type: "run",
        request,
        program: { modules: [{ id: "a" }], entries: [], errors: [], warnings: [] },
      },
      { v: 1, type: "run", request, program: 5 },
      {
        v: 1,
        type: "evalRequest",
        runId: "r",
        callId: "c",
        request: { op: "call", fn: "", args: [] },
      },
      { v: 1, type: "evalRequest", runId: "r", callId: "c", request: { op: "read" } },
      {
        v: 1,
        type: "evalRequest",
        runId: "r",
        callId: "c",
        request: { op: "domEvents", events: [{}] },
      },
      {
        v: 1,
        type: "evalRequest",
        runId: "r",
        callId: "c",
        request: { op: "domEvents", events: [], styles: { a: "color" } },
      },
      { v: 1, type: "evalRequest", runId: "r", callId: "c", request: { op: "nope" } },
      { v: 1, type: "evalRequest", runId: "r", request: { op: "read", name: "x" } },
      { v: 1, type: "evalRequest", runId: "r", callId: "c", request: null },
      { v: 1, type: "replay" },
    ];
    for (const message of bad)
      expect(validateHostMessage(message), JSON.stringify(message)).toBeNull();
  });

  it("validates the additive host-side messages", () => {
    expect(
      parseSandboxMessage({ v: 1, type: "storage", runId: "r", storage: { a: "1" } }),
    ).not.toBeNull();
    expect(
      parseSandboxMessage({ v: 1, type: "storage", runId: "r", storage: { a: 1 } }),
    ).toBeNull();
    expect(types.parseHostMessage({ v: 1, type: "replay", runId: "r" })).not.toBeNull();
    expect(
      types.parseHostMessage({
        v: 1,
        type: "run",
        request,
        program: { modules: [], entries: [], errors: [], warnings: [] },
      }),
    ).not.toBeNull();
    expect(
      types.parseHostMessage({ v: 1, type: "run", request, program: { modules: "x" } }),
    ).toBeNull();
    expect(
      types.RunRequestSchema.parse({
        ...request,
        storage: { k: "v" },
        animate: false,
        animationSpeed: 2,
      }),
    ).toMatchObject({
      storage: { k: "v" },
      animate: false,
      animationSpeed: 2,
    });
  });

  it("keeps the sandbox constants in step with types.ts and the helper list with the schemas", () => {
    expect(constants.PROTOCOL_VERSION).toBe(types.PROTOCOL_VERSION);
    expect(constants.DEFAULT_TIMEOUT_MS).toBe(types.DEFAULT_TIMEOUT_MS);
    expect(constants.LOOP_GUARD_MS).toBe(types.LOOP_GUARD_MS);
    expect(constants.MAX_CONSOLE_ENTRIES).toBe(types.MAX_CONSOLE_ENTRIES);
    expect([...HELPER_NAMES].sort()).toEqual([...HELPER_MODULES].sort());
    expect(helperExportNames("hoist/grid")).toEqual([...HELPER_EXPORTS["hoist/grid"], "default"]);
    expect(helperExportNames("hoist/none")).toBeUndefined();
  });
});

describe("neutralize", () => {
  it("replaces network APIs and dialogs with friendly errors", () => {
    const nav = { sendBeacon: () => true };
    const g = { navigator: nav, indexedDB: {}, caches: {} } as unknown as typeof globalThis &
      Record<string, unknown>;
    neutralize(g, { isWorker: false });
    expect(() => new (g.XMLHttpRequest as unknown as new () => unknown)()).toThrow(
      "XMLHttpRequest is not available in Hoist",
    );
    expect(() => (g.WebSocket as unknown as () => void)()).toThrow(/runs offline/);
    expect(() => (g.alert as (m: string) => void)("hi")).toThrow(
      "alert() is not available in Hoist",
    );
    expect(() => (g.prompt as () => void)()).toThrow(/early lessons use constants/);
    expect(() => (g.open as () => void)()).toThrow(/cannot open new windows/);
    expect(() => (nav.sendBeacon as () => void)()).toThrow(
      /navigator\.sendBeacon is not available/,
    );
    expect(g.indexedDB).toBeUndefined();
    expect(g.caches).toBeUndefined();
    expect(g.importScripts).toBeUndefined();
    const w = { postMessage: () => {} } as unknown as typeof globalThis & Record<string, unknown>;
    neutralize(w, { isWorker: true });
    expect(() => (w.importScripts as () => void)()).toThrow(/importScripts is not available/);
    expect(() => (w.postMessage as () => void)()).toThrow(/talks only to Hoist/);
    expect(() => (w.alert as () => void)()).toThrow(/alert\(\) is not available/);
    expect(w.print).toBeUndefined();
    const frozen = Object.freeze({}) as typeof globalThis;
    expect(() => neutralize(frozen, { isWorker: false })).not.toThrow();
  });
});

describe("DOM event replay", () => {
  function page(html: string) {
    document.body.innerHTML = html;
    const env = { document, advance: vi.fn(async () => {}), flush: vi.fn(async () => {}) };
    return env;
  }

  it("dispatches the scripted actions", async () => {
    const env = page(
      '<form id="f"><input id="name"><input id="ok" type="checkbox"><select id="s"><option>a</option><option>b</option></select><button id="b" type="button">B</button></form><div id="d" contenteditable="true"></div>',
    );
    const seen: string[] = [];
    for (const type of [
      "click",
      "dblclick",
      "input",
      "change",
      "submit",
      "keydown",
      "keyup",
      "keypress",
      "focus",
      "blur",
      "focusin",
      "focusout",
    ]) {
      document.addEventListener(
        type,
        (e) =>
          seen.push(
            `${type}:${(e.target as HTMLElement).id}${e instanceof KeyboardEvent ? `:${e.key}` : ""}`,
          ),
        true,
      );
    }
    await dispatchDomEvent({ type: "click", selector: "#b" }, env);
    await dispatchDomEvent({ type: "dblclick", selector: "#b" }, env);
    await dispatchDomEvent({ type: "input", selector: "#name", value: "Ada" }, env);
    await dispatchDomEvent({ type: "change", selector: "#ok", value: "true" }, env);
    await dispatchDomEvent({ type: "change", selector: "#s", value: "b" }, env);
    await dispatchDomEvent({ type: "input", selector: "#d", value: "typed" }, env);
    await dispatchDomEvent({ type: "submit", selector: "#name" }, env);
    await dispatchDomEvent({ type: "keydown", selector: "#name", key: "Enter" }, env);
    await dispatchDomEvent({ type: "keyup", selector: "#name" }, env);
    await dispatchDomEvent({ type: "keypress", selector: "#name", key: "a" }, env);
    await dispatchDomEvent({ type: "focus", selector: "#name" }, env);
    await dispatchDomEvent({ type: "blur", selector: "#name" }, env);
    await dispatchDomEvent({ type: "blur", selector: "#b" }, env);
    await dispatchDomEvent({ type: "wait", selector: "body", ms: 250 }, env);
    expect((document.querySelector("#name") as HTMLInputElement).value).toBe("Ada");
    expect((document.querySelector("#ok") as HTMLInputElement).checked).toBe(true);
    expect((document.querySelector("#s") as HTMLSelectElement).value).toBe("b");
    expect(document.querySelector("#d")!.textContent).toBe("typed");
    expect(seen).toEqual(
      expect.arrayContaining([
        "click:b",
        "dblclick:b",
        "input:name",
        "change:ok",
        "submit:f",
        "keydown:name:Enter",
        "keyup:name:",
        "keypress:name:a",
        "focus:name",
        "blur:name",
        "blur:b",
        "focusout:b",
      ]),
    );
    expect(env.advance).toHaveBeenCalledWith(250);
    expect(env.flush).toHaveBeenCalledTimes(13);
  });

  it("reports a missing element and an unknown event", async () => {
    const env = page("<p></p>");
    await expect(
      dispatchDomEvent({ type: "click", selector: "#nope" }, env),
    ).rejects.toBeInstanceOf(MissingElementError);
    await expect(
      dispatchDomEvent({ type: "hover" as "click", selector: "p" }, env),
    ).rejects.toThrow(/cannot replay a "hover"/);
    await dispatchDomEvent({ type: "submit", selector: "p" }, env);
    await dispatchDomEvent({ type: "wait", selector: "p" }, env);
    expect(env.advance).toHaveBeenCalledWith(0);
  });

  it("snapshots the page without runtime elements", () => {
    document.head.innerHTML = "<meta data-hoist-runtime><title>T</title>";
    document.body.innerHTML = "<p>hi</p><script data-hoist-runtime>x</script>";
    expect(snapshotHtml(document)).toBe(
      "<html><head><title>T</title></head><body><p>hi</p></body></html>",
    );
  });
});
