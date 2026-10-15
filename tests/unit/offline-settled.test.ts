/**
 * Milestone 12, performance round 2: the service worker registers only once the page has settled
 * (components/offline/OfflineUi.tsx `whenSettled`): after `load`, at least `REGISTER_AFTER_MS`
 * after navigation, then in an idle period. Cancelling before then registers nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REGISTER_AFTER_MS, whenSettled } from "@/components/offline/OfflineUi";

describe("whenSettled", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(performance, "now").mockReturnValue(1000);
    window.requestIdleCallback = ((cb: IdleRequestCallback) =>
      setTimeout(
        () => cb({ didTimeout: false, timeRemaining: () => 50 }),
        1,
      ) as unknown as number) as typeof window.requestIdleCallback;
    window.cancelIdleCallback = ((id: number) =>
      clearTimeout(id)) as typeof window.cancelIdleCallback;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("waits for the delay after navigation, then for an idle period", () => {
    const callback = vi.fn();
    whenSettled(callback); // jsdom's document is already complete
    vi.advanceTimersByTime(REGISTER_AFTER_MS - 1000 - 1);
    expect(callback).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it("registers nothing when cancelled first", () => {
    const callback = vi.fn();
    const cancel = whenSettled(callback);
    vi.advanceTimersByTime(1000);
    cancel();
    vi.advanceTimersByTime(REGISTER_AFTER_MS * 2);
    expect(callback).not.toHaveBeenCalled();
  });
});
