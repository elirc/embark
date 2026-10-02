/**
 * Remove the browser features learner code must not use in the sandbox.
 *
 * The real boundary is the opaque origin plus the frame's Content-Security-Policy (inherited by
 * the console-mode worker): even a pristine API from a child frame cannot connect anywhere.
 * These stubs are defence in depth and give learners a clear message instead of a CSP error.
 */

export interface NeutralizeOptions {
  isWorker: boolean;
}

function unavailable(name: string, hint: string): (...args: unknown[]) => never {
  const fn = function () {
    throw new Error(`${name} is not available in Hoist. ${hint}`);
  };
  Object.defineProperty(fn, "name", { value: name.replace(/\W.*$/, "") });
  return fn;
}

function define(target: object, name: string, value: unknown): void {
  try {
    Object.defineProperty(target, name, {
      value,
      writable: true,
      configurable: true,
      enumerable: false,
    });
  } catch {
    // A non-configurable property: leave it to the CSP.
  }
}

function hide(target: object, name: string): void {
  try {
    Object.defineProperty(target, name, {
      get: () => undefined,
      configurable: true,
      enumerable: false,
    });
  } catch {
    // ignore
  }
}

export function neutralize(g: typeof globalThis, { isWorker }: NeutralizeOptions): void {
  const network = "Your code runs offline in Hoist; use fetch() with the practice API instead.";
  define(g, "XMLHttpRequest", unavailable("XMLHttpRequest", network));
  define(g, "WebSocket", unavailable("WebSocket", network));
  define(g, "EventSource", unavailable("EventSource", network));
  define(g, "WebTransport", unavailable("WebTransport", network));
  define(g, "RTCPeerConnection", unavailable("RTCPeerConnection", network));
  define(g, "webkitRTCPeerConnection", unavailable("RTCPeerConnection", network));
  define(
    g,
    "Worker",
    unavailable("Worker", "Hoist runs your code in one place, so it cannot start workers."),
  );
  define(g, "SharedWorker", unavailable("SharedWorker", "Hoist cannot start workers."));
  hide(g, "indexedDB");
  hide(g, "caches");
  hide(g, "cookieStore");

  const nav = (g as { navigator?: object }).navigator;
  if (nav) {
    define(nav, "sendBeacon", unavailable("navigator.sendBeacon", network));
    hide(nav, "serviceWorker");
  }

  const dialog =
    "Show messages with console.log or put an element on the page; early lessons use constants instead of input.";
  define(g, "alert", unavailable("alert()", dialog));
  define(g, "confirm", unavailable("confirm()", dialog));
  define(g, "prompt", unavailable("prompt()", dialog));

  if (isWorker) {
    define(
      g,
      "importScripts",
      unavailable(
        "importScripts",
        'Use import with your own files, like import { add } from "./math.js".',
      ),
    );
    define(
      g,
      "postMessage",
      unavailable("postMessage", "The worker that runs your code talks only to Hoist."),
    );
    define(g, "close", unavailable("close", "Hoist stops your code when it finishes."));
  } else {
    define(g, "print", unavailable("print()", dialog));
    define(g, "open", unavailable("window.open()", "The preview cannot open new windows."));
  }
}
