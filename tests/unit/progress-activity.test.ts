/** Active minutes for the daily goal (lib/progress/activity.ts, SPEC 5.15). */
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACTIVE_MINUTE_MS, useActivityMinutes } from "@/lib/progress/activity";
import { listActivity, resetGuestStoreForTests } from "@/lib/progress/local";

beforeEach(() => {
  resetGuestStoreForTests({ memory: true });
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

const minutes = async () => (await listActivity()).reduce((sum, d) => sum + d.minutes, 0);

/** Half a minute, an input event, then the other half. */
const minuteWith = async (event?: Event) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ACTIVE_MINUTE_MS / 2);
    if (event) window.dispatchEvent(event);
    await vi.advanceTimersByTimeAsync(ACTIVE_MINUTE_MS / 2);
  });
};

describe("useActivityMinutes", () => {
  it("counts a minute only when there was input during it", async () => {
    const { unmount } = renderHook(() => useActivityMinutes());
    await minuteWith();
    expect(await minutes()).toBe(0);
    await minuteWith(new KeyboardEvent("keydown", { key: "a" }));
    expect(await minutes()).toBe(1);
    await minuteWith(new Event("pointerdown"));
    expect(await minutes()).toBe(2);
    unmount();
    await minuteWith(new KeyboardEvent("keydown", { key: "b" }));
    expect(await minutes()).toBe(2);
  });
});
