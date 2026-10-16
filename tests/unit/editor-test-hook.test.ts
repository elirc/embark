import { describe, expect, it } from "vitest";
import { editorTestHookEnabled } from "@/lib/editor/test-hook";

describe("editorTestHookEnabled", () => {
  it("is on in development and test builds", () => {
    expect(editorTestHookEnabled("development", undefined)).toBe(true);
    expect(editorTestHookEnabled("test", undefined)).toBe(true);
  });

  it("is off in a normal production build", () => {
    expect(editorTestHookEnabled("production", undefined)).toBe(false);
    expect(editorTestHookEnabled("production", "")).toBe(false);
    expect(editorTestHookEnabled("production", "0")).toBe(false);
  });

  it("is on in a production build made with NEXT_PUBLIC_HOIST_DEV_HARNESS=1", () => {
    expect(editorTestHookEnabled("production", "1")).toBe(true);
  });
});
