/**
 * The landing editor's lazy load (lib/landing/visitor.ts): the first sign of a visitor loads it,
 * and a failed load puts the listeners back so a later movement, scroll or touch retries it.
 */
import { describe, expect, it, vi } from "vitest";
import { lazyActivation, onFirstVisitor, VISITOR_EVENTS } from "@/lib/landing/visitor";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("onFirstVisitor", () => {
  it("fires once, on whichever visitor event comes first", () => {
    const target = new EventTarget();
    const onVisitor = vi.fn();
    onFirstVisitor(target, onVisitor);
    target.dispatchEvent(new Event("wheel"));
    target.dispatchEvent(new Event("pointermove"));
    expect(onVisitor).toHaveBeenCalledTimes(1);
  });

  it("listens for movement, presses, keys, focus, touch and scrolling", () => {
    expect([...VISITOR_EVENTS].sort()).toEqual(
      ["focusin", "keydown", "pointerdown", "pointermove", "touchstart", "wheel"].sort(),
    );
    for (const type of VISITOR_EVENTS) {
      const target = new EventTarget();
      const onVisitor = vi.fn();
      onFirstVisitor(target, onVisitor);
      target.dispatchEvent(new Event(type));
      expect(onVisitor, type).toHaveBeenCalledTimes(1);
    }
  });

  it("does nothing once disarmed", () => {
    const target = new EventTarget();
    const onVisitor = vi.fn();
    const disarm = onFirstVisitor(target, onVisitor);
    disarm();
    target.dispatchEvent(new Event("pointermove"));
    expect(onVisitor).not.toHaveBeenCalled();
  });
});

describe("lazyActivation", () => {
  it("loads on the first visitor event and hands the result over once", async () => {
    const target = new EventTarget();
    const load = vi.fn(() => Promise.resolve("editor"));
    const onLoaded = vi.fn();
    lazyActivation(target, load, onLoaded);
    expect(load).not.toHaveBeenCalled();
    target.dispatchEvent(new Event("pointermove"));
    target.dispatchEvent(new Event("pointermove"));
    await flush();
    expect(load).toHaveBeenCalledTimes(1);
    expect(onLoaded).toHaveBeenCalledWith("editor");
    target.dispatchEvent(new Event("wheel"));
    await flush();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("re-arms the visitor listeners after a failed load, so a later movement retries", async () => {
    const target = new EventTarget();
    const load = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce("editor");
    const onLoaded = vi.fn();
    lazyActivation(target, load, onLoaded);
    target.dispatchEvent(new Event("pointermove"));
    await flush();
    expect(load).toHaveBeenCalledTimes(1);
    expect(onLoaded).not.toHaveBeenCalled();
    // A scroll or touch later on tries again, without a click on the editor.
    target.dispatchEvent(new Event("touchstart"));
    await flush();
    expect(load).toHaveBeenCalledTimes(2);
    expect(onLoaded).toHaveBeenCalledWith("editor");
  });

  it("does not stack loads: start() and visitor events while loading are ignored", async () => {
    const target = new EventTarget();
    const pending = deferred<string>();
    const load = vi.fn(() => pending.promise);
    const onLoaded = vi.fn();
    const activation = lazyActivation(target, load, onLoaded);
    activation.start();
    activation.start();
    target.dispatchEvent(new Event("pointermove"));
    expect(load).toHaveBeenCalledTimes(1);
    pending.reject(new Error("chunk failed"));
    await flush();
    // start() (a click on the editor) also retries after a failure.
    load.mockResolvedValueOnce("editor");
    activation.start();
    await flush();
    expect(load).toHaveBeenCalledTimes(2);
    expect(onLoaded).toHaveBeenCalledWith("editor");
  });

  it("ignores a load that finishes after dispose, and stops listening", async () => {
    const target = new EventTarget();
    const pending = deferred<string>();
    const load = vi.fn(() => pending.promise);
    const onLoaded = vi.fn();
    const activation = lazyActivation(target, load, onLoaded);
    target.dispatchEvent(new Event("pointermove"));
    activation.dispose();
    pending.resolve("editor");
    await flush();
    expect(onLoaded).not.toHaveBeenCalled();

    const idle = lazyActivation(target, load, onLoaded);
    idle.dispose();
    target.dispatchEvent(new Event("pointermove"));
    idle.start();
    expect(load).toHaveBeenCalledTimes(1);
  });
});
