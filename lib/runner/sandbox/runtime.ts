/**
 * Sandbox runtime entry point. Bundled by `scripts/build-sandbox.ts` into
 * `public/sandbox/runtime.js` and inlined by the host into the frame's srcdoc.
 *
 * The same bundle boots in two places:
 *
 * - The frame (`<iframe sandbox="allow-scripts allow-forms" srcdoc>`, opaque origin, strict
 *   CSP). It waits for the host's `{ hoist: "connect" }` message carrying a MessagePort. In dom
 *   and canvas modes it runs the executor itself on that port. In console mode it starts a
 *   classic Web Worker from a blob of this very script and hands the port to it, so the worker
 *   has the frame's opaque origin and inherits its CSP; the host page never creates it.
 * - The worker (console mode): waits for the port from the frame and runs the executor.
 *
 * After the handshake every protocol message travels on the private MessagePort; learner code
 * cannot reach it, and `window.parent.postMessage` from learner code is ignored by the host.
 */
import { captureRealTimers, createMacrotask } from "./clock";
import { Executor, type ExecutorEnv } from "./executor";
import { validateHostMessage } from "./validate";

type Mode = "console" | "dom" | "canvas";

interface ConnectMessage {
  hoist: "connect";
}

function isConnect(data: unknown): data is ConnectMessage {
  return typeof data === "object" && data !== null && (data as ConnectMessage).hoist === "connect";
}

function createEnv(
  g: typeof globalThis,
  port: MessagePort,
  isWorker: boolean,
  document: Document | null,
): ExecutorEnv {
  const real = captureRealTimers(g);
  const post = port.postMessage.bind(port);
  const BlobCtor = g.Blob;
  const createObjectURL = g.URL.createObjectURL.bind(g.URL);
  return {
    global: g,
    isWorker,
    document,
    post: (message) => post(message),
    createModuleUrl: (code) => createObjectURL(new BlobCtor([code], { type: "text/javascript" })),
    importModule: (url) =>
      import(/* webpackIgnore: true */ url) as Promise<Record<string, unknown>>,
    real,
    macrotask: createMacrotask(g, real),
  };
}

function attach(port: MessagePort, env: ExecutorEnv, mode: Mode): void {
  const executor = new Executor(env);
  port.onmessage = (event: MessageEvent) => {
    const message = validateHostMessage(event.data);
    if (message) void executor.handle(message);
  };
  executor.start(mode);
}

function bootWorker(): void {
  const g = globalThis;
  const onConnect = (event: MessageEvent) => {
    const port = event.ports[0];
    if (!isConnect(event.data) || !port) return;
    g.removeEventListener("message", onConnect as EventListener);
    attach(port, createEnv(g, port, true, null), "console");
  };
  g.addEventListener("message", onConnect as EventListener);
}

function bootFrame(): void {
  const source = document.currentScript?.textContent ?? "";
  let mode: Mode = "dom";
  try {
    const config = JSON.parse(document.getElementById("hoist-config")?.textContent ?? "{}") as {
      mode?: Mode;
    };
    if (config.mode === "console" || config.mode === "canvas" || config.mode === "dom")
      mode = config.mode;
  } catch {
    // keep the default
  }
  const parentWindow = window.parent;
  const WorkerCtor = window.Worker;
  const BlobCtor = window.Blob;
  const createObjectURL = URL.createObjectURL.bind(URL);

  const onConnect = (event: MessageEvent) => {
    const port = event.ports[0];
    if (event.source !== parentWindow || !isConnect(event.data) || !port) return;
    window.removeEventListener("message", onConnect);
    if (mode === "console") {
      const url = createObjectURL(new BlobCtor([source], { type: "text/javascript" }));
      const worker = new WorkerCtor(url, { name: "hoist-console" });
      worker.postMessage({ hoist: "connect" }, [port]);
    } else {
      attach(port, createEnv(window, port, false, document), mode);
    }
  };
  window.addEventListener("message", onConnect);
}

declare const WorkerGlobalScope: { new (): unknown } | undefined;

if (typeof WorkerGlobalScope !== "undefined" && globalThis instanceof WorkerGlobalScope)
  bootWorker();
else if (typeof document !== "undefined") bootFrame();
