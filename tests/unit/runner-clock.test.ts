// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  captureRealTimers,
  createClock,
  createFakeDate,
  createMacrotask,
  FakeClock,
  RealClock,
  type ClockOptions,
} from "@/lib/runner/sandbox/clock";
import { FAKE_CLOCK_EPOCH } from "@/lib/runner/constants";
import { installSeededRandom, mulberry32 } from "@/lib/runner/sandbox/random";

function options(onError = vi.fn()): ClockOptions {
  const real = captureRealTimers(globalThis);
  return { real, macrotask: createMacrotask(globalThis, real), onError };
}

/** A fresh object to install timer globals on, so the test runner's own timers stay real. */
function fakeGlobal() {
  return { Date, performance: { now: () => 0 } } as unknown as typeof globalThis &
    Record<string, (...a: unknown[]) => unknown>;
}

describe("fake clock", () => {
  it("fires timers in time order, then call order, until no one-shot work is left", async () => {
    const clock = new FakeClock(options());
    const g = fakeGlobal();
    clock.install(g);
    const log: string[] = [];
    g.setTimeout(() => log.push("b@200"), 200);
    g.setTimeout(() => log.push("a@100"), 100);
    g.setTimeout(() => log.push("c@200"), 200);
    g.setTimeout(
      (x: unknown) => {
        log.push(`d@300 ${String(x)}`);
        g.setTimeout(() => log.push("e@1300"), 1000);
      },
      300,
      "arg",
    );
    const cancelled = g.setTimeout(() => log.push("never"), 50) as unknown as number;
    g.clearTimeout(cancelled);
    expect(clock.pending()).toBe(4);
    const { capped } = await clock.settle(() => false);
    expect(capped).toBe(false);
    expect(log).toEqual(["a@100", "b@200", "c@200", "d@300 arg", "e@1300"]);
    expect(clock.elapsed()).toBe(1300);
    expect(clock.dateNow()).toBe(FAKE_CLOCK_EPOCH + 1300);
  });

  it("runs intervals and frames only while time passes for other reasons", async () => {
    const clock = new FakeClock(options());
    const g = fakeGlobal();
    clock.install(g);
    const ticks: number[] = [];
    const id = g.setInterval(() => ticks.push(clock.elapsed()), 100);
    const frames: number[] = [];
    g.requestAnimationFrame((t: unknown) => frames.push(t as number));
    await clock.settle(() => false);
    expect(ticks).toEqual([]);
    g.setTimeout(() => g.clearInterval(id), 350);
    await clock.settle(() => false);
    expect(ticks).toEqual([100, 200, 300]);
    expect(frames).toEqual([16]);
    const loop = () => frames.push(clock.elapsed()) && g.requestAnimationFrame(loop);
    g.requestAnimationFrame(loop);
    await clock.advance(50);
    expect(frames.slice(1)).toEqual([352, 368, 384, 400]);
    expect(clock.elapsed()).toBe(400);
    g.cancelAnimationFrame(0);
  });

  it("caps runaway timer chains", async () => {
    const clock = new FakeClock(options());
    const g = fakeGlobal();
    clock.install(g);
    const again = () => g.setTimeout(again, 1);
    again();
    const { capped } = await clock.settle(() => false);
    expect(capped).toBe(true);
    expect(clock.fired).toBeGreaterThanOrEqual(10_000);
  });

  it("waits for a promise while time passes", async () => {
    const clock = new FakeClock(options());
    const g = fakeGlobal();
    clock.install(g);
    const done = new Promise((resolve) =>
      g.setInterval(() => clock.elapsed() >= 500 && resolve("ok"), 100),
    );
    await expect(clock.waitFor(done, 1000)).resolves.toBe(true);
    expect(clock.elapsed()).toBe(500);
    await expect(clock.waitFor(new Promise(() => {}), 30)).resolves.toBe(false);
  });

  it("reports errors thrown by callbacks and refuses string handlers", async () => {
    const onError = vi.fn();
    const clock = new FakeClock(options(onError));
    const g = fakeGlobal();
    clock.install(g);
    g.setTimeout(() => {
      throw new Error("boom");
    }, 10);
    await clock.settle(() => false);
    expect(onError).toHaveBeenCalledWith(new Error("boom"));
    expect(() => g.setTimeout("alert(1)", 10)).toThrow(/does not run code written in a string/);
  });

  it("fakes Date and performance.now", () => {
    const clock = new FakeClock(options(), Date.UTC(2020, 0, 1));
    const g = { Date, performance: { now: () => 123 } } as unknown as typeof globalThis;
    clock.install(g);
    const FakeDate = g.Date;
    expect(FakeDate.now()).toBe(Date.UTC(2020, 0, 1));
    expect(new FakeDate().toISOString()).toBe("2020-01-01T00:00:00.000Z");
    expect(new FakeDate(0).getTime()).toBe(0);
    expect(new FakeDate(2021, 5, 1).getFullYear()).toBe(2021);
    expect(new FakeDate() instanceof Date).toBe(true);
    expect((FakeDate as unknown as () => string)()).toBe(new Date(Date.UTC(2020, 0, 1)).toString());
    expect(FakeDate.UTC(2000, 0)).toBe(Date.UTC(2000, 0));
    expect(FakeDate.parse("2000-01-01T00:00:00Z")).toBe(946684800000);
    expect(FakeDate.name).toBe("Date");
    expect(g.performance.now()).toBe(0);
    class Stamp extends FakeDate {
      label() {
        return "stamp";
      }
    }
    const stamp = new Stamp();
    expect(stamp.label()).toBe("stamp");
    expect(stamp.getTime()).toBe(Date.UTC(2020, 0, 1));
    expect(createFakeDate(Date, () => 5).now()).toBe(5);
  });
});

describe("real clock", () => {
  it("tracks pending timeouts and settles once idle", async () => {
    const onError = vi.fn();
    const clock = createClock(false, options(onError)) as RealClock;
    expect(clock.fake).toBe(false);
    const g = fakeGlobal();
    clock.install(g);
    const log: string[] = [];
    g.setTimeout(() => log.push("a"), 20);
    const id = g.setTimeout(() => log.push("never"), 30);
    g.clearTimeout(id);
    g.setTimeout(() => {
      throw new Error("in timer");
    }, 5);
    expect(clock.pending()).toBe(2);
    const interval = g.setInterval(() => log.push("tick"), 5);
    const { capped } = await clock.settle(() => false);
    g.clearInterval(interval);
    expect(capped).toBe(false);
    expect(log).toContain("a");
    expect(log).not.toContain("never");
    expect(onError).toHaveBeenCalledWith(new Error("in timer"));
    expect(clock.elapsed()).toBeGreaterThan(15);
  });

  it("schedules internal work, waits, advances and caps settling", async () => {
    const clock = new RealClock(options());
    const done = vi.fn();
    const cancel = clock.schedule(10, done);
    expect(clock.pending()).toBe(1);
    cancel();
    expect(clock.pending()).toBe(0);
    clock.schedule(5, done);
    await clock.advance(20);
    expect(done).toHaveBeenCalledTimes(1);
    await expect(clock.waitFor(Promise.resolve(1), 100)).resolves.toBe(true);
    await expect(clock.waitFor(Promise.reject(new Error("x")), 100)).resolves.toBe(true);
    await expect(clock.waitFor(new Promise(() => {}), 10)).resolves.toBe(false);
    await expect(clock.settle(() => true, 40)).resolves.toEqual({ capped: true });
  });

  it("wraps requestAnimationFrame when the platform has one", async () => {
    const onError = vi.fn();
    const real = {
      ...captureRealTimers(globalThis),
      requestAnimationFrame: (cb: (t: number) => void) => setTimeout(() => cb(16), 1),
    };
    const clock = new RealClock({ real, macrotask: createMacrotask(globalThis, real), onError });
    const g = fakeGlobal();
    clock.install(g);
    await new Promise<void>((resolve) =>
      g.requestAnimationFrame(() => {
        resolve();
        throw new Error("frame");
      }),
    );
    await new Promise((r) => setTimeout(r, 5));
    expect(onError).toHaveBeenCalledWith(new Error("frame"));
  });

  it("falls back to setTimeout for macrotasks without MessageChannel", async () => {
    const real = captureRealTimers(globalThis);
    const tick = createMacrotask({} as typeof globalThis, real);
    await expect(tick()).resolves.toBeUndefined();
    const noPerf = captureRealTimers({
      ...globalThis,
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      performance: undefined,
    } as unknown as typeof globalThis);
    expect(noPerf.now()).toBeGreaterThan(1e12);
  });
});

describe("seeded random", () => {
  it("is repeatable per seed and stays in [0, 1)", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const c = mulberry32(43);
    const seqA = Array.from({ length: 1000 }, () => a());
    const seqB = Array.from({ length: 1000 }, () => b());
    expect(seqA).toEqual(seqB);
    expect(seqA.slice(0, 5)).not.toEqual(Array.from({ length: 5 }, () => c()));
    expect(seqA.every((x) => x >= 0 && x < 1)).toBe(true);
    const mean = seqA.reduce((s, x) => s + x, 0) / seqA.length;
    expect(mean).toBeGreaterThan(0.45);
    expect(mean).toBeLessThan(0.55);
  });

  it("replaces Math.random on a given Math object", () => {
    const math = Object.create(Math) as Math;
    installSeededRandom(math, 7);
    const first = math.random();
    installSeededRandom(math, 7);
    expect(math.random()).toBe(first);
  });
});
