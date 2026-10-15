/**
 * Review pass (agent A): the preview sandbox follows its mount point. A preview that unmounts
 * and mounts again (the project finish screen, then "Back to the steps") must not keep adding
 * frames to the detached element, and Reset removes the old frame so nothing shows under the
 * empty state.
 */
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RunRequest, RunResult } from "@/lib/runner/types";

interface FakeBox {
  container: HTMLElement | undefined;
  disposed: boolean;
}
const boxes: FakeBox[] = [];

vi.mock("@/lib/runner/lazy", () => {
  class RunCancelledError extends Error {}
  return {
    RunCancelledError,
    preloadRunnerOnInteraction: () => {},
    createLazySandbox: (mode: string, options: { container?: HTMLElement }) => {
      const box: FakeBox = { container: options.container, disposed: false };
      boxes.push(box);
      return {
        mode,
        run: async (): Promise<RunResult> =>
          ({ console: [], errors: [], ok: true }) as unknown as RunResult,
        eval: async () => ({}),
        dispose: () => {
          box.disposed = true;
        },
      };
    },
    createDebouncedRunner: () => ({ cancel: () => {}, schedule: async () => null }),
  };
});
vi.mock("@/lib/checker/explain-client", () => ({ preloadExplainer: async () => {} }));
vi.mock("@/lib/checker/lazy", () => ({ preloadChecker: async () => {} }));
vi.mock("@/lib/checker/request", () => ({ forPreview: (r: RunRequest) => r }));

const { usePreviewRunner } = await import("@/lib/workspace/use-runner");
const request = { id: "r1", files: {}, mode: "dom" } as unknown as RunRequest;

beforeEach(() => {
  boxes.length = 0;
});

describe("usePreviewRunner frame lifecycle", () => {
  it("starts a new sandbox in the new element when the preview mounts again", async () => {
    const { result } = renderHook(() => usePreviewRunner("dom"));
    const first = document.createElement("div");
    act(() => result.current.attachFrame(first));
    await act(async () => void (await result.current.run(request)));
    expect(boxes).toHaveLength(1);
    expect(boxes[0]!.container).toBe(first);

    // Finish screen: the preview unmounts. Back to the steps: a new element mounts.
    const second = document.createElement("div");
    act(() => {
      result.current.attachFrame(null);
      result.current.attachFrame(second);
    });
    expect(boxes[0]!.disposed).toBe(true);
    expect(result.current.state.status).toBe("idle");
    await act(async () => void (await result.current.run(request)));
    expect(boxes).toHaveLength(2);
    expect(boxes[1]!.container).toBe(second);
  });

  it("keeps the sandbox when the same element is attached again (strict mode)", async () => {
    const { result } = renderHook(() => usePreviewRunner("dom"));
    const el = document.createElement("div");
    act(() => result.current.attachFrame(el));
    await act(async () => void (await result.current.run(request)));
    act(() => {
      result.current.attachFrame(null);
      result.current.attachFrame(el);
    });
    expect(boxes[0]!.disposed).toBe(false);
    expect(result.current.state.status).toBe("done");
  });

  it("reset removes the old frame and returns to the empty state", async () => {
    const { result } = renderHook(() => usePreviewRunner("canvas"));
    act(() => result.current.attachFrame(document.createElement("div")));
    await act(async () => void (await result.current.run(request)));
    expect(result.current.state.status).toBe("done");
    act(() => result.current.reset());
    expect(boxes[0]!.disposed).toBe(true);
    expect(result.current.state.status).toBe("idle");
    await act(async () => void (await result.current.run(request)));
    expect(boxes).toHaveLength(2);
  });
});
