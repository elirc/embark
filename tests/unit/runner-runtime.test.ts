/**
 * Boots the sandbox runtime entry point in jsdom, as the frame (dom and console modes) and as
 * the console-mode worker, and checks the MessagePort handshake.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SandboxToHostMessage } from "@/lib/runner/types";

function connectEvent(port: MessagePort, source: unknown) {
  const event = new Event("message");
  Object.defineProperties(event, {
    data: { value: { hoist: "connect" } },
    ports: { value: [port] },
    source: { value: source },
  });
  return event;
}

function collect(port: MessagePort) {
  const messages: SandboxToHostMessage[] = [];
  port.onmessage = (e: MessageEvent) => messages.push(e.data as SandboxToHostMessage);
  return messages;
}

const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));

async function boot(mode: "dom" | "console") {
  document.head.innerHTML = `<script type="application/json" id="hoist-config">{"mode":"${mode}"}</script>`;
  vi.resetModules();
  await import("@/lib/runner/sandbox/runtime");
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete (globalThis as Record<string, unknown>).WorkerGlobalScope;
});

describe("sandbox runtime boot", () => {
  it("frame, console mode: hands the host's port to a worker it creates itself", async () => {
    const created: { url: string; data: unknown; transfer: unknown[] }[] = [];
    class FakeWorker {
      constructor(readonly url: string) {}
      postMessage(data: unknown, transfer: unknown[]) {
        created.push({ url: this.url, data, transfer });
      }
    }
    vi.stubGlobal("Worker", FakeWorker);
    const createObjectURL = vi.fn(() => "blob:null/worker");
    vi.stubGlobal("URL", Object.assign(class extends URL {}, { createObjectURL }));
    await boot("console");
    const channel = new MessageChannel();
    // Messages from anything but the parent are ignored.
    window.dispatchEvent(connectEvent(channel.port2, {}));
    expect(created).toHaveLength(0);
    window.dispatchEvent(connectEvent(channel.port2, window.parent));
    expect(created).toEqual([
      { url: "blob:null/worker", data: { hoist: "connect" }, transfer: [channel.port2] },
    ]);
    channel.port1.close();
  });

  it("frame, dom mode: runs the executor on the port", async () => {
    await boot("dom");
    const channel = new MessageChannel();
    const messages = collect(channel.port1);
    window.dispatchEvent(connectEvent(channel.port2, window.parent));
    await wait();
    expect(messages[0]).toEqual({ v: 1, type: "ready", mode: "dom" });
    channel.port1.postMessage({ v: 1, type: "nonsense" });
    channel.port1.postMessage({ v: 1, type: "ping", nonce: "p" });
    await wait();
    expect(messages[1]).toEqual({ v: 1, type: "pong", nonce: "p" });
    channel.port1.close();
  });

  it("worker: waits for the port from the frame and runs the executor", async () => {
    vi.stubGlobal(
      "WorkerGlobalScope",
      class {
        static [Symbol.hasInstance]() {
          return true;
        }
      },
    );
    const add = vi.spyOn(globalThis, "addEventListener");
    vi.resetModules();
    await import("@/lib/runner/sandbox/runtime");
    const listener = add.mock.calls.find(([type]) => type === "message")![1] as (e: Event) => void;
    const channel = new MessageChannel();
    const messages = collect(channel.port1);
    const ignored = new Event("message");
    Object.defineProperties(ignored, { data: { value: "hello" }, ports: { value: [] } });
    listener(ignored);
    listener(connectEvent(channel.port2, null));
    await wait();
    expect(messages[0]).toEqual({ v: 1, type: "ready", mode: "console" });
    channel.port1.close();
  });

  it("falls back to dom mode with an unreadable config", async () => {
    document.head.innerHTML = `<script type="application/json" id="hoist-config">{oops</script>`;
    vi.resetModules();
    await import("@/lib/runner/sandbox/runtime");
    const channel = new MessageChannel();
    const messages = collect(channel.port1);
    window.dispatchEvent(connectEvent(channel.port2, window.parent));
    await wait();
    expect(messages[0]).toMatchObject({ type: "ready", mode: "dom" });
    channel.port1.close();
  });
});
