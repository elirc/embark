/**
 * Timers for the sandbox: a tracking real clock and a deterministic fake clock.
 *
 * Both replace `setTimeout`, `setInterval`, `requestAnimationFrame` and their `clear*`/`cancel*`
 * partners so that:
 * - exceptions thrown in callbacks are reported with learner positions (`onError`);
 * - the runtime knows how much one-shot work is pending, to decide when a run has settled.
 *
 * Settling (when `done` is sent after the module body):
 * - Real clock: wait until no `setTimeout` is pending and nothing else is busy (a mock fetch in
 *   flight), checked twice in a row, for at most SETTLE_CAP_MS. Intervals and animation frames
 *   never hold a run open; they keep running in the live preview.
 * - Fake clock: time jumps. Timers fire in time order (intervals and frames included) for as
 *   long as one-shot work is pending, with real macrotask yields between firings so promise
 *   chains and response bodies resolve. Intervals and frames alone do not advance the clock;
 *   `advance(ms)` (a `wait` DOM event) does. Firings are capped at FAKE_CLOCK_MAX_FIRINGS.
 *
 * The fake clock also replaces `Date` (now and `new Date()` with no arguments) and
 * `performance.now`. It starts at FAKE_CLOCK_EPOCH.
 */
import { FAKE_CLOCK_EPOCH, FAKE_CLOCK_MAX_FIRINGS, SETTLE_CAP_MS } from "../constants";

type Callback = (...args: unknown[]) => unknown;

/** Real timer functions captured before any shim is installed. */
export interface RealTimers {
  setTimeout(cb: () => void, ms: number): unknown;
  clearTimeout(id: unknown): void;
  setInterval(cb: () => void, ms: number): unknown;
  clearInterval(id: unknown): void;
  requestAnimationFrame?(cb: (t: number) => void): unknown;
  cancelAnimationFrame?(id: unknown): void;
  now(): number;
}

export function captureRealTimers(g: typeof globalThis): RealTimers {
  const perf = g.performance;
  return {
    setTimeout: g.setTimeout.bind(g) as RealTimers["setTimeout"],
    clearTimeout: g.clearTimeout.bind(g) as RealTimers["clearTimeout"],
    setInterval: g.setInterval.bind(g) as RealTimers["setInterval"],
    clearInterval: g.clearInterval.bind(g) as RealTimers["clearInterval"],
    requestAnimationFrame:
      typeof g.requestAnimationFrame === "function" ? g.requestAnimationFrame.bind(g) : undefined,
    cancelAnimationFrame:
      typeof g.cancelAnimationFrame === "function"
        ? (g.cancelAnimationFrame.bind(g) as RealTimers["cancelAnimationFrame"])
        : undefined,
    now: perf && typeof perf.now === "function" ? perf.now.bind(perf) : () => Date.now(),
  };
}

/** Yield to the event loop: a real macrotask (MessageChannel when available, so no 4 ms clamp). */
export function createMacrotask(g: typeof globalThis, real: RealTimers): () => Promise<void> {
  if (typeof g.MessageChannel !== "function") {
    return () => new Promise<void>((resolve) => real.setTimeout(resolve, 0));
  }
  const channel = new g.MessageChannel();
  const queue: (() => void)[] = [];
  channel.port1.onmessage = () => queue.shift()?.();
  return () =>
    new Promise<void>((resolve) => {
      queue.push(resolve);
      channel.port2.postMessage(0);
    });
}

export interface ClockOptions {
  real: RealTimers;
  macrotask: () => Promise<void>;
  onError(error: unknown): void;
}

export interface Clock {
  readonly fake: boolean;
  /** Milliseconds since the run started (fake time for the fake clock). */
  elapsed(): number;
  /** One-shot timers still pending. */
  pending(): number;
  /** Replace the timer globals (and Date/performance for the fake clock). */
  install(g: typeof globalThis): void;
  /** Wait until the run is idle (see the module comment), for at most `capMs` real ms. */
  settle(isBusy: () => boolean, capMs?: number): Promise<{ capped: boolean }>;
  /**
   * Wait for `promise` for at most `capMs` real ms; true when it settled. Under the fake clock,
   * time passes while waiting: timers of every kind fire in order (a top-level `await` on a
   * timer, or a called async function, resolves instantly).
   */
  waitFor(promise: Promise<unknown>, capMs: number): Promise<boolean>;
  /** Let `ms` pass: fake time jumps; real time waits. */
  advance(ms: number): Promise<void>;
  /** Internal one-shot work (mock fetch latency) that counts as pending. Returns a canceller. */
  schedule(ms: number, cb: () => void): () => void;
}

function toCallback(handler: unknown, name: string): Callback {
  if (typeof handler === "function") return handler as Callback;
  throw new TypeError(
    `${name} needs a function to call, like ${name}(() => { ... }, 1000). Hoist does not run code written in a string.`,
  );
}

function defineGlobal(g: typeof globalThis, name: string, value: unknown): void {
  Object.defineProperty(g, name, { value, writable: true, configurable: true, enumerable: false });
}

// ---------------------------------------------------------------------------
// Real clock
// ---------------------------------------------------------------------------

export class RealClock implements Clock {
  readonly fake = false;
  private readonly start: number;
  private readonly pendingIds = new Set<unknown>();

  constructor(private readonly opts: ClockOptions) {
    this.start = opts.real.now();
  }

  elapsed(): number {
    return Math.max(0, this.opts.real.now() - this.start);
  }

  pending(): number {
    return this.pendingIds.size;
  }

  private guard(fn: Callback, args: unknown[]): () => void {
    return () => {
      try {
        fn(...args);
      } catch (error) {
        this.opts.onError(error);
      }
    };
  }

  install(g: typeof globalThis): void {
    const { real } = this.opts;
    defineGlobal(g, "setTimeout", (handler: unknown, ms?: number, ...args: unknown[]) => {
      const fn = toCallback(handler, "setTimeout");
      const run = this.guard(fn, args);
      const id = real.setTimeout(
        () => {
          this.pendingIds.delete(id);
          run();
        },
        Number(ms) || 0,
      );
      this.pendingIds.add(id);
      return id;
    });
    const clear = (id: unknown) => {
      this.pendingIds.delete(id);
      real.clearTimeout(id);
    };
    defineGlobal(g, "clearTimeout", clear);
    defineGlobal(g, "setInterval", (handler: unknown, ms?: number, ...args: unknown[]) => {
      const fn = toCallback(handler, "setInterval");
      return real.setInterval(this.guard(fn, args), Number(ms) || 0);
    });
    defineGlobal(g, "clearInterval", clear);
    if (real.requestAnimationFrame) {
      const raf = real.requestAnimationFrame;
      defineGlobal(g, "requestAnimationFrame", (handler: unknown) => {
        const fn = toCallback(handler, "requestAnimationFrame");
        return raf((t: number) => this.guard(fn, [t])());
      });
    }
  }

  async settle(isBusy: () => boolean, capMs = SETTLE_CAP_MS): Promise<{ capped: boolean }> {
    const deadline = this.opts.real.now() + capMs;
    let quiet = 0;
    while (this.opts.real.now() < deadline) {
      await this.opts.macrotask();
      if (this.pendingIds.size === 0 && !isBusy()) {
        if (++quiet >= 2) return { capped: false };
      } else {
        quiet = 0;
        await new Promise<void>((r) => this.opts.real.setTimeout(r, 10));
      }
    }
    return { capped: true };
  }

  advance(ms: number): Promise<void> {
    return new Promise((resolve) =>
      this.opts.real.setTimeout(resolve, Math.min(Math.max(0, ms), 10_000)),
    );
  }

  waitFor(promise: Promise<unknown>, capMs: number): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      const timer = this.opts.real.setTimeout(() => resolve(false), Math.max(0, capMs));
      const done = () => {
        this.opts.real.clearTimeout(timer);
        resolve(true);
      };
      promise.then(done, done);
    });
  }

  schedule(ms: number, cb: () => void): () => void {
    const id = this.opts.real.setTimeout(() => {
      this.pendingIds.delete(id);
      cb();
    }, ms);
    this.pendingIds.add(id);
    return () => {
      this.pendingIds.delete(id);
      this.opts.real.clearTimeout(id);
    };
  }
}

// ---------------------------------------------------------------------------
// Fake clock
// ---------------------------------------------------------------------------

interface FakeTimer {
  id: number;
  at: number;
  seq: number;
  kind: "timeout" | "interval" | "frame";
  every: number;
  fn: Callback;
  args: unknown[];
}

const FRAME_MS = 16;

export class FakeClock implements Clock {
  readonly fake = true;
  private now = 0;
  private seq = 0;
  private nextId = 1;
  private readonly timers = new Map<number, FakeTimer>();
  /** Total callbacks fired; used by tests and to cap runaway timer chains. */
  fired = 0;

  constructor(
    private readonly opts: ClockOptions,
    readonly epoch = FAKE_CLOCK_EPOCH,
  ) {}

  elapsed(): number {
    return this.now;
  }

  /** Current fake wall-clock time in epoch milliseconds. */
  dateNow(): number {
    return this.epoch + this.now;
  }

  pending(): number {
    let n = 0;
    for (const t of this.timers.values()) if (t.kind === "timeout") n++;
    return n;
  }

  add(kind: FakeTimer["kind"], fn: Callback, ms: number, args: unknown[]): number {
    const id = this.nextId++;
    const delay = Math.max(0, Number(ms) || 0);
    const at =
      kind === "frame" ? Math.floor(this.now / FRAME_MS) * FRAME_MS + FRAME_MS : this.now + delay;
    this.timers.set(id, {
      id,
      at,
      seq: this.seq++,
      kind,
      every: kind === "interval" ? Math.max(1, delay) : 0,
      fn,
      args,
    });
    return id;
  }

  clear(id: unknown): void {
    this.timers.delete(Number(id));
  }

  private earliest(): FakeTimer | undefined {
    let best: FakeTimer | undefined;
    for (const t of this.timers.values()) {
      if (!best || t.at < best.at || (t.at === best.at && t.seq < best.seq)) best = t;
    }
    return best;
  }

  private fire(timer: FakeTimer): void {
    this.now = Math.max(this.now, timer.at);
    if (timer.kind === "interval") {
      timer.at += timer.every;
      timer.seq = this.seq++;
    } else {
      this.timers.delete(timer.id);
    }
    this.fired++;
    try {
      timer.fn(...(timer.kind === "frame" ? [this.now] : timer.args));
    } catch (error) {
      this.opts.onError(error);
    }
  }

  install(g: typeof globalThis): void {
    defineGlobal(g, "setTimeout", (handler: unknown, ms?: number, ...args: unknown[]) =>
      this.add("timeout", toCallback(handler, "setTimeout"), Number(ms) || 0, args),
    );
    defineGlobal(g, "setInterval", (handler: unknown, ms?: number, ...args: unknown[]) =>
      this.add("interval", toCallback(handler, "setInterval"), Number(ms) || 0, args),
    );
    defineGlobal(g, "requestAnimationFrame", (handler: unknown) =>
      this.add("frame", toCallback(handler, "requestAnimationFrame"), 0, []),
    );
    const clear = (id: unknown) => this.clear(id);
    defineGlobal(g, "clearTimeout", clear);
    defineGlobal(g, "clearInterval", clear);
    defineGlobal(g, "cancelAnimationFrame", clear);
    defineGlobal(
      g,
      "Date",
      createFakeDate(g.Date, () => this.dateNow()),
    );
    if (g.performance) {
      Object.defineProperty(g.performance, "now", {
        value: () => this.now,
        writable: true,
        configurable: true,
      });
    }
  }

  private async flush(): Promise<void> {
    for (let i = 0; i < 3; i++) await this.opts.macrotask();
  }

  async settle(isBusy: () => boolean, capMs = SETTLE_CAP_MS): Promise<{ capped: boolean }> {
    const deadline = this.opts.real.now() + capMs;
    const limit = this.fired + FAKE_CLOCK_MAX_FIRINGS;
    for (;;) {
      await this.flush();
      if (this.pending() === 0) {
        if (!isBusy()) {
          await this.flush();
          if (this.pending() === 0 && !isBusy()) return { capped: false };
        } else if (this.opts.real.now() > deadline) {
          return { capped: true };
        } else {
          await new Promise<void>((r) => this.opts.real.setTimeout(r, 5));
        }
        continue;
      }
      if (this.fired >= limit || this.opts.real.now() > deadline) return { capped: true };
      const next = this.earliest();
      if (next) this.fire(next);
    }
  }

  async waitFor(promise: Promise<unknown>, capMs: number): Promise<boolean> {
    let settled = false;
    const mark = () => {
      settled = true;
    };
    promise.then(mark, mark);
    const deadline = this.opts.real.now() + Math.max(0, capMs);
    const limit = this.fired + FAKE_CLOCK_MAX_FIRINGS;
    for (;;) {
      await this.flush();
      if (settled) return true;
      if (this.opts.real.now() > deadline) return false;
      const next = this.earliest();
      if (next && this.fired < limit) this.fire(next);
      else await new Promise<void>((r) => this.opts.real.setTimeout(r, 5));
    }
  }

  async advance(ms: number): Promise<void> {
    const target = this.now + Math.max(0, Number(ms) || 0);
    let budget = FAKE_CLOCK_MAX_FIRINGS * 10;
    for (;;) {
      await this.opts.macrotask();
      const next = this.earliest();
      if (!next || next.at > target || budget-- <= 0) break;
      this.fire(next);
    }
    this.now = target;
    await this.flush();
  }

  schedule(ms: number, cb: () => void): () => void {
    const id = this.add("timeout", cb, ms, []);
    return () => this.clear(id);
  }
}

/** A `Date` whose "now" comes from `now()`; everything else is the real Date. */
export function createFakeDate(RealDate: DateConstructor, now: () => number): DateConstructor {
  function FakeDate(...args: unknown[]): unknown {
    if (!new.target) return new RealDate(now()).toString();
    const instance: Date =
      args.length === 0
        ? new RealDate(now())
        : new (RealDate as unknown as new (...a: unknown[]) => Date)(...args);
    if (new.target !== FakeDate) Object.setPrototypeOf(instance, new.target.prototype as object);
    return instance;
  }
  FakeDate.prototype = RealDate.prototype;
  Object.defineProperties(FakeDate, {
    now: { value: () => now(), writable: true, configurable: true },
    parse: { value: RealDate.parse, writable: true, configurable: true },
    UTC: { value: RealDate.UTC, writable: true, configurable: true },
    name: { value: "Date", configurable: true },
  });
  return FakeDate as unknown as DateConstructor;
}

export function createClock(fake: boolean, opts: ClockOptions): Clock {
  return fake ? new FakeClock(opts) : new RealClock(opts);
}
