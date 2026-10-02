import { afterEach, describe, expect, it, vi } from "vitest";
import { createFrameTransport, loadRuntimeSource } from "@/lib/runner/frame-transport";

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

function connect(iframe: HTMLIFrameElement) {
  let port: MessagePort | undefined;
  const post = vi.spyOn(iframe.contentWindow!, "postMessage").mockImplementation(((
    _message: unknown,
    _origin: string,
    transfer?: Transferable[],
  ) => {
    port = transfer?.[0] as MessagePort;
  }) as typeof window.postMessage);
  iframe.dispatchEvent(new Event("load"));
  return { post, port: () => port! };
}

const nextMessage = () => new Promise((r) => setTimeout(r, 20));

describe("frame transport", () => {
  it("mounts a sandboxed frame and completes the port handshake", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    const transport = createFrameTransport({ mode: "canvas", runtimeSource: "/*rt*/", container });
    const iframe = container.querySelector("iframe")!;
    expect(iframe.getAttribute("sandbox")).toBe("allow-scripts allow-forms");
    expect(iframe.title).toBe("Drawing preview");
    expect(iframe.srcdoc).toContain("Content-Security-Policy");
    expect(iframe.srcdoc).toContain("/*rt*/");
    transport.send({ v: 1, type: "ping", nonce: "early" });

    const { post, port } = connect(iframe);
    expect(post).toHaveBeenCalledWith({ hoist: "connect" }, "*", [expect.anything()]);
    const messages: unknown[] = [];
    transport.onMessage = (m) => messages.push(m);
    const received: unknown[] = [];
    port().onmessage = (e) => received.push(e.data);
    port().postMessage({ v: 1, type: "ready", mode: "canvas" });
    await transport.ready;
    port().postMessage({ v: 1, type: "pong", nonce: "n" });
    port().postMessage({ v: 1, type: "nonsense" });
    port().postMessage("garbage");
    await nextMessage();
    expect(messages).toEqual([{ v: 1, type: "pong", nonce: "n" }]);
    transport.send({ v: 1, type: "ping", nonce: "late" });
    await nextMessage();
    expect(received).toEqual([{ v: 1, type: "ping", nonce: "late" }]);

    const onFailure = vi.fn();
    transport.onFailure = onFailure;
    iframe.dispatchEvent(new Event("load"));
    expect(onFailure).toHaveBeenCalledWith(expect.stringContaining("navigated away"));
    transport.dispose();
    transport.dispose();
    expect(container.querySelector("iframe")).toBeNull();
  });

  it("hides frames without a container and times out a frame that never starts", async () => {
    const transport = createFrameTransport({
      mode: "console",
      runtimeSource: "",
      bootTimeoutMs: 10,
    });
    const wrapper = document.querySelector("[data-hoist-sandbox]") as HTMLElement;
    expect(wrapper.getAttribute("aria-hidden")).toBe("true");
    expect(wrapper.hasAttribute("inert")).toBe(true);
    expect(wrapper.querySelector("iframe")!.title).toBe("Code runner");
    await expect(transport.ready).rejects.toThrow("did not start in time");
    transport.dispose();
    expect(document.querySelector("[data-hoist-sandbox]")).toBeNull();
    const dom = createFrameTransport({
      mode: "dom",
      runtimeSource: "",
      html: "<p>x</p>",
      document,
    });
    expect(document.querySelector("iframe")!.title).toBe("Page preview");
    dom.dispose();
    await expect(dom.ready).rejects.toThrow("closed");
  });
});

describe("runtime source loader", () => {
  it("fetches once per URL and retries after a failure", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 404 }))
      .mockResolvedValue(new Response("runtime code"));
    vi.stubGlobal("fetch", fetchMock);
    await expect(loadRuntimeSource("/rt-test.js")).rejects.toThrow("status 404");
    await expect(loadRuntimeSource("/rt-test.js")).resolves.toBe("runtime code");
    await expect(loadRuntimeSource("/rt-test.js")).resolves.toBe("runtime code");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
