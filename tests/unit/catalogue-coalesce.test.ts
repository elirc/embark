import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { coalesce } from "@/components/catalogue/coalesce";

describe("coalesce (one URL write per pause, not per keystroke)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("applies only the latest value once things are quiet", () => {
    const apply = vi.fn();
    const writer = coalesce<string>(apply, 300);
    for (const q of ["s", "st", "str", "stri"]) {
      writer.push(q);
      vi.advanceTimersByTime(100);
    }
    expect(apply).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledWith("stri");
  });

  it("flush applies a pending value at once, and only once", () => {
    const apply = vi.fn();
    const writer = coalesce<string>(apply, 300);
    writer.push("a");
    writer.flush();
    expect(apply).toHaveBeenCalledWith("a");
    vi.advanceTimersByTime(1000);
    writer.flush();
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it("cancel drops a pending value", () => {
    const apply = vi.fn();
    const writer = coalesce<string>(apply, 300);
    writer.push("a");
    writer.cancel();
    vi.advanceTimersByTime(1000);
    expect(apply).not.toHaveBeenCalled();
  });
});
