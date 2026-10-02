/**
 * Event-loop logging for traced runs (SPEC 5.11 "Event loop view"). Installed inside the sandbox
 * only when `RunRequest.trace` is on, after the runner's clock shims.
 *
 * What is patched, and what each reports to the recorder:
 *
 * - `setTimeout` / `setInterval`: schedule (with delay and due time); when the callback fires,
 *   enqueue + start, then end. `clearTimeout` / `clearInterval` cancel.
 * - `queueMicrotask`: schedule and enqueue at once (a microtask is queued immediately).
 * - `Promise.prototype.then` (and `catch`, which calls `then`): schedule a reaction. It is
 *   enqueued when the promise settles: at once if the promise is known to be settled, otherwise
 *   when it settles. Settling is known for promises from `Promise.resolve` / `Promise.reject`
 *   and for promises that `then` itself returned (they settle when the callback before them
 *   returns a plain value or throws). For other promises (from async functions, fetch,
 *   `new Promise`) the reaction is shown as "waiting for its promise" until it starts.
 * - `Promise.prototype.finally`: like `then`.
 * - `await` is instrumented directly (`aw` / `ar` in `runtime.ts`): the rest of the function is a
 *   microtask, enqueued at once for plain values and settled promises.
 *
 * Callbacks are wrapped in functions that only log and call through, so the program's behaviour
 * (order, values, errors) is unchanged. Missing `then` handlers are replaced by the identity and
 * "thrower" functions the specification itself uses. Calls that do not come from learner code
 * (the runtime's own promise plumbing, built-in callbacks) pass straight through.
 */
import { mayBeThenable } from "./values";
import type { Recorder } from "./runtime";

type AnyFn = (...args: unknown[]) => unknown;

const NATIVE = /\{\s*\[native code\]\s*\}\s*$/;

function define(target: object, name: string, value: unknown): void {
  Object.defineProperty(target, name, {
    value,
    writable: true,
    configurable: true,
    enumerable: false,
  });
}

export function installEventLoop(g: typeof globalThis, rec: Recorder): void {
  const fnToString = Function.prototype.toString;
  const nativeCache = new WeakMap<object, boolean>();
  const learnerFn = (fn: unknown): fn is AnyFn => {
    if (typeof fn !== "function") return false;
    let native = nativeCache.get(fn);
    if (native === undefined) {
      try {
        native = NATIVE.test(String(fnToString.call(fn)));
      } catch {
        native = true;
      }
      nativeCache.set(fn, native);
    }
    return !native;
  };
  /** The learner's call site, or null when the call should pass straight through. */
  const caller = () => (rec.off ? null : rec.learnerCaller());

  // --- Timers ---------------------------------------------------------------
  const timerTasks = new Map<unknown, number>();
  const intervals = new Set<unknown>();
  const origSetTimeout = g.setTimeout as unknown as AnyFn | undefined;
  const origSetInterval = g.setInterval as unknown as AnyFn | undefined;
  const origClearTimeout = g.clearTimeout as unknown as AnyFn | undefined;
  const origClearInterval = g.clearInterval as unknown as AnyFn | undefined;

  if (typeof origSetTimeout === "function") {
    define(
      g,
      "setTimeout",
      function setTimeout(handler: unknown, ms?: unknown, ...args: unknown[]) {
        const where = learnerFn(handler) ? caller() : null;
        if (!where || !learnerFn(handler)) return origSetTimeout(handler, ms, ...args);
        const delay = Math.max(0, Number(ms) || 0);
        const id = rec.schedule({
          ...where,
          queue: "task",
          kind: "timeout",
          label: handler.name ? `setTimeout callback ${handler.name}` : "setTimeout callback",
          delay,
          due: rec.now() + delay,
        });

        const wrapped = function (this: unknown, ...a: unknown[]) {
          timerTasks.delete(timer);
          rec.start(id);
          try {
            return handler.apply(this, a);
          } finally {
            rec.end(id);
          }
        };
        const timer = origSetTimeout(wrapped, ms, ...args);
        timerTasks.set(timer, id);
        return timer;
      },
    );
  }
  if (typeof origSetInterval === "function") {
    define(
      g,
      "setInterval",
      function setInterval(handler: unknown, ms?: unknown, ...args: unknown[]) {
        const where = learnerFn(handler) ? caller() : null;
        if (!where || !learnerFn(handler)) return origSetInterval(handler, ms, ...args);
        const delay = Math.max(1, Number(ms) || 0);
        const id = rec.schedule({
          ...where,
          queue: "task",
          kind: "interval",
          label: handler.name ? `setInterval callback ${handler.name}` : "setInterval callback",
          delay,
          due: rec.now() + delay,
        });

        const wrapped = function (this: unknown, ...a: unknown[]) {
          rec.start(id);
          try {
            return handler.apply(this, a);
          } finally {
            rec.end(id);
            if (intervals.has(timer)) rec.reschedule(id);
          }
        };
        const timer = origSetInterval(wrapped, ms, ...args);
        timerTasks.set(timer, id);
        intervals.add(timer);
        return timer;
      },
    );
  }
  const clearer = (orig: AnyFn) =>
    function clear(timer: unknown) {
      const id = timerTasks.get(timer);
      if (id !== undefined) {
        timerTasks.delete(timer);
        intervals.delete(timer);
        rec.cancel(id);
      }
      return orig(timer);
    };
  if (typeof origClearTimeout === "function") define(g, "clearTimeout", clearer(origClearTimeout));
  if (typeof origClearInterval === "function")
    define(g, "clearInterval", clearer(origClearInterval));

  // --- queueMicrotask -------------------------------------------------------
  const origQueue = (g as { queueMicrotask?: AnyFn }).queueMicrotask;
  if (typeof origQueue === "function") {
    define(g, "queueMicrotask", function queueMicrotask(callback: unknown) {
      const where = learnerFn(callback) ? caller() : null;
      if (!where || !learnerFn(callback)) return origQueue.call(g, callback);
      const id = rec.schedule({
        ...where,
        queue: "microtask",
        kind: "microtask",
        label: "queueMicrotask callback",
      });
      rec.enqueue(id);
      return origQueue.call(g, function () {
        rec.start(id);
        try {
          return callback();
        } finally {
          rec.end(id);
        }
      });
    });
  }

  // --- Promises -------------------------------------------------------------
  const P = g.Promise;
  if (typeof P !== "function") return;
  const proto = P.prototype;
  const origThen = proto.then as (this: unknown, a?: unknown, b?: unknown) => Promise<unknown>;
  const origFinally = proto.finally as (this: unknown, f?: unknown) => Promise<unknown>;
  const origResolve = P.resolve as (this: unknown, v?: unknown) => Promise<unknown>;
  const origReject = P.reject as (this: unknown, v?: unknown) => Promise<unknown>;
  const settled = new WeakSet<object>();
  const waiting = new WeakMap<object, number[]>();
  const isPromise = (value: unknown): value is Promise<unknown> => {
    try {
      return (typeof value === "object" || typeof value === "function") && value instanceof P;
    } catch {
      return false;
    }
  };
  const settle = (promise: object) => {
    if (settled.has(promise)) return;
    settled.add(promise);
    const list = waiting.get(promise);
    if (!list) return;
    waiting.delete(promise);
    for (const id of list) rec.enqueue(id);
  };
  const watch = (promise: object, id: number) => {
    if (settled.has(promise)) {
      rec.enqueue(id);
      return;
    }
    const list = waiting.get(promise);
    if (list) list.push(id);
    else waiting.set(promise, [id]);
  };
  rec.isPromise = isPromise;
  rec.watchPromise = (value, id) => {
    if (!isPromise(value)) return false;
    watch(value, id);
    return true;
  };

  const identity = (value: unknown) => value;
  const thrower = (reason: unknown) => {
    throw reason;
  };

  define(proto, "then", function then(this: unknown, onFulfilled?: unknown, onRejected?: unknown) {
    const where =
      isPromise(this) && (learnerFn(onFulfilled) || learnerFn(onRejected)) ? caller() : null;
    if (!where) return origThen.call(this, onFulfilled, onRejected);
    const kind = typeof onFulfilled === "function" ? "then" : "catch";
    const id = rec.schedule({ ...where, queue: "microtask", kind, label: `.${kind} callback` });

    const reaction = (handler: unknown, fallback: AnyFn) =>
      function (value: unknown) {
        rec.start(id);
        let ok = false;
        let result: unknown;
        try {
          result = typeof handler === "function" ? (handler as AnyFn)(value) : fallback(value);
          ok = true;
          return result;
        } finally {
          // The promise `then` returned settles as this job ends, unless the callback returned
          // a thenable (then it follows that thenable and settles later).
          if (!ok || !mayBeThenable(result)) settle(derived);
          rec.end(id);
        }
      };
    watch(this as object, id);
    const derived: object = origThen.call(
      this,
      reaction(onFulfilled, identity),
      reaction(onRejected, thrower),
    );
    return derived;
  });

  if (typeof origFinally === "function") {
    define(proto, "finally", function (this: unknown, onFinally?: unknown) {
      const where = isPromise(this) && learnerFn(onFinally) ? caller() : null;
      if (!where || !learnerFn(onFinally)) return origFinally.call(this, onFinally);
      const id = rec.schedule({
        ...where,
        queue: "microtask",
        kind: "finally",
        label: ".finally callback",
      });
      watch(this as object, id);
      return origFinally.call(this, function () {
        rec.start(id);
        try {
          return onFinally();
        } finally {
          rec.end(id);
        }
      });
    });
  }

  define(P, "resolve", function resolve(this: unknown, value?: unknown) {
    const promise = origResolve.call(this, value);
    if (promise !== value && !mayBeThenable(value) && isPromise(promise)) settle(promise);
    return promise;
  });
  define(P, "reject", function reject(this: unknown, reason?: unknown) {
    const promise = origReject.call(this, reason);
    if (isPromise(promise)) settle(promise);
    return promise;
  });
}
