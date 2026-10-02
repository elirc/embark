/**
 * Host side of the sandbox frame: create the iframe, perform the MessagePort handshake, pass
 * validated messages up, and tear everything down.
 *
 * Handshake: when the frame loads, the host posts `{ hoist: "connect" }` with a fresh
 * MessagePort to `iframe.contentWindow`. The runtime keeps the port in a closure (console mode
 * hands it to its worker) and answers `ready` on it. From then on only that port is used, so
 * learner code (which can call `parent.postMessage`) has no channel to the host. Every message
 * received is validated with `parseSandboxMessage`; anything else is dropped.
 */
import { buildSrcdoc, SANDBOX_ATTRIBUTE, type FrameMode } from "./srcdoc";
import { parseSandboxMessage, type HostMessage, type SandboxToHostMessage } from "./types";

export const DEFAULT_RUNTIME_URL = "/sandbox/runtime.js";
/** How long the frame may take to load and answer `ready`. */
export const BOOT_TIMEOUT_MS = 10_000;

export interface Transport {
  /** Resolves once the sandbox has sent `ready`. */
  readonly ready: Promise<void>;
  send(message: HostMessage): void;
  onMessage: ((message: SandboxToHostMessage) => void) | null;
  /** The frame navigated away or stopped answering for good. */
  onFailure: ((reason: string) => void) | null;
  dispose(): void;
}

const runtimeCache = new Map<string, Promise<string>>();

/** Fetch the bundled runtime once per URL. */
export function loadRuntimeSource(url = DEFAULT_RUNTIME_URL): Promise<string> {
  let pending = runtimeCache.get(url);
  if (!pending) {
    pending = fetch(url).then((res) => {
      if (!res.ok)
        throw new Error(`Could not load the sandbox runtime from ${url} (status ${res.status}).`);
      return res.text();
    });
    pending.catch(() => runtimeCache.delete(url));
    runtimeCache.set(url, pending);
  }
  return pending;
}

export interface FrameTransportOptions {
  mode: FrameMode;
  runtimeSource: string;
  html?: string;
  /** Where to mount the visible frame. Omitted: a hidden, inert, off-screen frame. */
  container?: HTMLElement;
  document?: Document;
  bootTimeoutMs?: number;
}

const HIDDEN_STYLE =
  "position:fixed;left:-10000px;top:0;width:400px;height:400px;overflow:hidden;pointer-events:none;";

export function createFrameTransport(options: FrameTransportOptions): Transport {
  const doc = options.container?.ownerDocument ?? options.document ?? document;
  const iframe = doc.createElement("iframe");
  iframe.setAttribute("sandbox", SANDBOX_ATTRIBUTE);
  iframe.setAttribute("referrerpolicy", "no-referrer");
  iframe.title =
    options.mode === "console"
      ? "Code runner"
      : options.mode === "canvas"
        ? "Drawing preview"
        : "Page preview";
  iframe.style.cssText =
    "display:block;width:100%;height:100%;border:0;background:#fff;color-scheme:light;";
  iframe.srcdoc = buildSrcdoc({
    mode: options.mode,
    runtimeSource: options.runtimeSource,
    html: options.html,
  });

  // Listen before mounting: srcdoc frames load asynchronously, but never miss the first load.
  iframe.addEventListener("load", onLoad);
  let wrapper: HTMLElement | null = null;
  if (options.container) {
    options.container.appendChild(iframe);
  } else {
    wrapper = doc.createElement("div");
    wrapper.setAttribute("aria-hidden", "true");
    wrapper.setAttribute("inert", "");
    wrapper.setAttribute("data-hoist-sandbox", options.mode);
    wrapper.style.cssText = HIDDEN_STYLE;
    wrapper.appendChild(iframe);
    doc.body.appendChild(wrapper);
  }

  let port: MessagePort | null = null;
  let disposed = false;
  let loads = 0;
  let resolveReady!: () => void;
  let rejectReady!: (error: Error) => void;
  const ready = new Promise<void>((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });
  ready.catch(() => {});
  const bootTimer = setTimeout(
    () => rejectReady(new Error("The sandbox did not start in time.")),
    options.bootTimeoutMs ?? BOOT_TIMEOUT_MS,
  );

  const transport: Transport = {
    ready,
    onMessage: null,
    onFailure: null,
    send(message) {
      if (!disposed && port) port.postMessage(message);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      clearTimeout(bootTimer);
      rejectReady(new Error("The sandbox was closed."));
      port?.close();
      iframe.removeEventListener("load", onLoad);
      iframe.remove();
      wrapper?.remove();
    },
  };

  function onLoad() {
    loads++;
    if (loads > 1) {
      transport.onFailure?.(
        "The page navigated away, so Hoist stopped it. Links and form submissions do not work in the preview.",
      );
      return;
    }
    const channel = new MessageChannel();
    port = channel.port1;
    port.onmessage = (event: MessageEvent) => {
      const message = parseSandboxMessage(event.data);
      if (!message || disposed) return;
      if (message.type === "ready") {
        clearTimeout(bootTimer);
        resolveReady();
        return;
      }
      transport.onMessage?.(message);
    };
    iframe.contentWindow?.postMessage({ hoist: "connect" }, "*", [channel.port2]);
  }

  return transport;
}
