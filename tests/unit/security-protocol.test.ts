/**
 * Milestone 12 security review: the host side of the sandbox protocol drops everything that is
 * not a well-formed message (wrong `v`, wrong shape, prototype-pollution payloads), survives a
 * flood of garbage without slowing down, and the frame document carries the hardening it should.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_CONSOLE_ENTRIES, MAX_HELPER_CALLS } from "@/lib/runner/constants";
import { createFrameTransport, type Transport } from "@/lib/runner/frame-transport";
import { createHostSandbox } from "@/lib/runner/host";
import { buildSrcdoc, SANDBOX_ATTRIBUTE, SANDBOX_CSP } from "@/lib/runner/srcdoc";
import { parseHostMessage, parseSandboxMessage, PROTOCOL_VERSION } from "@/lib/runner/types";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

const okResult = {
  id: "run-1",
  ok: true,
  console: [],
  errors: [],
  helperCalls: [],
  exports: {},
  globals: {},
  durationMs: 1,
};

describe("message validation", () => {
  it("accepts a well-formed sandbox message and rejects every variation of it", () => {
    const done = { v: PROTOCOL_VERSION, type: "done", runId: "run-1", result: okResult };
    expect(parseSandboxMessage(done)).toEqual(done);
    const forged: unknown[] = [
      { ...done, v: 2 },
      { ...done, v: "1" },
      { ...done, v: undefined },
      { ...done, type: "DONE" },
      { ...done, type: "evalRequest" }, // a host-only type sent upwards
      { ...done, runId: 42 },
      { ...done, result: { ...okResult, ok: "yes" } },
      { ...done, result: null },
      { v: 1, type: "console", runId: "run-1", entry: { level: "log", args: "not an array" } },
      { v: 1, type: "error", runId: "run-1", error: { kind: "runtime" } },
      { v: 1, type: "error", runId: "run-1", error: { kind: "exploit", name: "E", message: "m" } },
      { v: 1, type: "ready", mode: "root" },
      { v: 1 },
      { type: "done" },
      "done",
      42,
      null,
      undefined,
      [],
      [done],
      () => done,
    ];
    for (const message of forged) {
      expect(parseSandboxMessage(message), JSON.stringify(message)).toBeNull();
    }
  });

  it("does not let __proto__ or constructor keys through into parsed objects", () => {
    const polluted = JSON.parse(
      '{"v":1,"type":"console","runId":"r","entry":{"level":"log","args":[{"type":"string","value":"x"}],"__proto__":{"polluted":true}}}',
    );
    const parsed = parseSandboxMessage(polluted);
    expect(parsed).not.toBeNull();
    expect((parsed as { entry: { polluted?: unknown } }).entry.polluted).toBeUndefined();
    expect(({} as { polluted?: unknown }).polluted).toBeUndefined();
    const ctor = JSON.parse(
      '{"v":1,"type":"console","runId":"r","entry":{"level":"log","args":[],"constructor":{"prototype":{"polluted":true}}}}',
    );
    expect(parseSandboxMessage(ctor)).not.toBeNull();
    expect(({} as { polluted?: unknown }).polluted).toBeUndefined();
  });

  it("rejects host messages with the wrong version or shape the same way", () => {
    expect(parseHostMessage({ v: 1, type: "ping", nonce: "n" })).toEqual({
      v: 1,
      type: "ping",
      nonce: "n",
    });
    expect(parseHostMessage({ v: 0, type: "ping", nonce: "n" })).toBeNull();
    expect(parseHostMessage({ v: 1, type: "run" })).toBeNull();
    expect(parseHostMessage({ v: 1, type: "done", runId: "r", result: okResult })).toBeNull();
  });
});

describe("frame transport under hostile input", () => {
  function connect(iframe: HTMLIFrameElement) {
    let port: MessagePort | undefined;
    vi.spyOn(iframe.contentWindow!, "postMessage").mockImplementation(((
      _message: unknown,
      _origin: string,
      transfer?: Transferable[],
    ) => {
      port = transfer?.[0] as MessagePort;
    }) as typeof window.postMessage);
    iframe.dispatchEvent(new Event("load"));
    return port!;
  }

  // 20,000 here keeps the unit run quick under load; the e2e suite floods 100,000 through a real frame.
  it(
    "drops a flood of 20,000 malformed messages without passing one up",
    { timeout: 60_000 },
    async () => {
      const container = document.createElement("div");
      document.body.append(container);
      const transport = createFrameTransport({ mode: "dom", runtimeSource: "", container });
      const port = connect(container.querySelector("iframe")!);
      const received: unknown[] = [];
      transport.onMessage = (m) => received.push(m);
      port.postMessage({ v: 1, type: "ready", mode: "dom" });
      await transport.ready;

      const started = performance.now();
      for (let i = 0; i < 20_000; i++) {
        port.postMessage(i % 2 ? { v: 2, type: "done", runId: "x", result: {} } : "garbage");
      }
      port.postMessage({ v: 1, type: "pong", nonce: "end" });
      await vi.waitFor(() => expect(received).toHaveLength(1), { timeout: 45_000 });
      expect(received).toEqual([{ v: 1, type: "pong", nonce: "end" }]);
      expect(performance.now() - started).toBeLessThan(45_000);
      transport.dispose();
    },
  );

  it("ignores window messages: only the private port reaches the host", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const transport = createFrameTransport({ mode: "dom", runtimeSource: "", container });
    const port = connect(container.querySelector("iframe")!);
    const received: unknown[] = [];
    transport.onMessage = (m) => received.push(m);
    port.postMessage({ v: 1, type: "ready", mode: "dom" });
    await transport.ready;
    window.postMessage({ v: 1, type: "done", runId: "x", result: okResult }, "*");
    window.dispatchEvent(
      new MessageEvent("message", { data: { v: 1, type: "pong", nonce: "forged" } }),
    );
    await new Promise((r) => setTimeout(r, 30));
    expect(received).toEqual([]);
    transport.dispose();
  });

  it("stops forwarding after dispose, even for messages already in flight", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const transport = createFrameTransport({ mode: "dom", runtimeSource: "", container });
    const port = connect(container.querySelector("iframe")!);
    const received: unknown[] = [];
    transport.onMessage = (m) => received.push(m);
    port.postMessage({ v: 1, type: "ready", mode: "dom" });
    await transport.ready;
    port.postMessage({ v: 1, type: "pong", nonce: "late" });
    transport.dispose();
    await new Promise((r) => setTimeout(r, 30));
    expect(received).toEqual([]);
  });
});

describe("host caps (the host does not trust the frame to apply them)", () => {
  function hostWith(transport: Partial<Transport> & { onMessage: Transport["onMessage"] }) {
    const t: Transport = {
      ready: Promise.resolve(),
      send: () => {},
      onFailure: null,
      dispose: () => {},
      ...transport,
    };
    return { t, sandbox: createHostSandbox("console", { createTransport: async () => t }) };
  }

  it("keeps at most MAX_CONSOLE_ENTRIES streamed entries and helper calls, and caps a forged done", async () => {
    const { t, sandbox } = hostWith({ onMessage: null });
    const onConsole = vi.fn();
    const onHelperCall = vi.fn();
    const pending = sandbox.run(
      {
        id: "run-1",
        mode: "console",
        files: { "main.js": "1;\n" },
        entry: "main.js",
        helpers: [],
      },
      { onConsole, onHelperCall },
    );
    await vi.waitFor(() => expect(t.onMessage).not.toBeNull());
    const entry = { level: "log" as const, args: [], at: 0 };
    const call = { helper: "pen", fn: "move", args: [], at: 0 };
    for (let i = 0; i < MAX_CONSOLE_ENTRIES + 500; i++)
      t.onMessage!({ v: 1, type: "console", runId: "run-1", entry });
    for (let i = 0; i < MAX_HELPER_CALLS + 500; i++)
      t.onMessage!({ v: 1, type: "helperCall", runId: "run-1", call });
    expect(onConsole).toHaveBeenCalledTimes(MAX_CONSOLE_ENTRIES);
    expect(onHelperCall).toHaveBeenCalledTimes(MAX_HELPER_CALLS);
    t.onMessage!({
      v: 1,
      type: "done",
      runId: "run-1",
      result: {
        ...okResult,
        console: Array.from({ length: MAX_CONSOLE_ENTRIES * 3 }, () => entry),
        helperCalls: Array.from({ length: MAX_HELPER_CALLS + 1 }, () => call),
      },
    });
    const result = await pending;
    expect(result.console).toHaveLength(MAX_CONSOLE_ENTRIES);
    expect(result.helperCalls).toHaveLength(MAX_HELPER_CALLS);
    expect(result.truncated).toBe(true);
    sandbox.dispose();
  });
});

describe("frame document hardening", () => {
  it("has a strict CSP, no same-origin flag, no referrer and no eval", () => {
    expect(SANDBOX_ATTRIBUTE.split(" ")).not.toContain("allow-same-origin");
    expect(SANDBOX_ATTRIBUTE.split(" ")).not.toContain("allow-top-navigation");
    expect(SANDBOX_ATTRIBUTE.split(" ")).not.toContain("allow-popups");
    expect(SANDBOX_ATTRIBUTE.split(" ")).not.toContain("allow-modals");
    expect(SANDBOX_CSP).toContain("default-src 'none'");
    expect(SANDBOX_CSP).toContain("connect-src 'none'");
    expect(SANDBOX_CSP).toContain("form-action 'none'");
    expect(SANDBOX_CSP).toContain("frame-src 'none'");
    expect(SANDBOX_CSP).toContain("base-uri 'none'");
    expect(SANDBOX_CSP).not.toContain("unsafe-eval");
    expect(SANDBOX_CSP).not.toMatch(/https?:/);
    for (const mode of ["console", "dom", "canvas"] as const) {
      const doc = buildSrcdoc({ mode, runtimeSource: "/*rt*/", html: "<p>hi</p>" });
      expect(doc.indexOf('http-equiv="Content-Security-Policy"')).toBeLessThan(
        doc.indexOf("<script"),
      );
      expect(doc).toContain('<meta name="referrer" content="no-referrer"');
    }
  });

  it("cannot be broken out of by a learner's closing script tag or comment", () => {
    const doc = buildSrcdoc({
      mode: "console",
      runtimeSource: 'const s = "</script><script>alert(1)</script><!--";',
    });
    expect(doc.match(/<\/script>/g)).toHaveLength(2);
    expect(doc).toContain("<\\/script>");
    expect(doc).toContain("<\\!--");
  });
});
