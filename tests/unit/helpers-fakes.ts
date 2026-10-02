/** Test doubles for the helper-library tests: a recording 2D context and a recording sink. */
import { vi } from "vitest";
import { setRecordSink } from "@/lib/helpers/record";

export type CtxCall = [string, ...unknown[]];

/** A CanvasRenderingContext2D stand-in: every method call and property write is recorded. */
export function fakeContext() {
  const calls: CtxCall[] = [];
  const props: Record<string | symbol, unknown> = {};
  const ctx = new Proxy(props, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return (...args: unknown[]) => {
        calls.push([String(prop), ...args]);
      };
    },
    set(target, prop, value) {
      target[prop] = value;
      calls.push([`=${String(prop)}`, value]);
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls, names: () => calls.map((c) => c[0]) };
}

/** Make every canvas in jsdom return the fake context. */
export function stubCanvas() {
  const fake = fakeContext();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => fake.ctx as never);
  return fake;
}

/** Capture helper calls: `[helper, fn, ...args]`. */
export function recordCalls() {
  const calls: [string, string, ...unknown[]][] = [];
  setRecordSink((helper, fn, args) => calls.push([helper, fn, ...args]));
  return calls;
}
