/**
 * Content tooling pass 4: a project's concept examples run with the project's fixtures, seed
 * and storage (as the validator runs them), on the preview clock (`forPreview`).
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ExampleRunner, exampleRunRequest } from "@/components/workspace/ExampleRunner";
import type { RunRequest } from "@/lib/runner/types";

const run = vi.fn<(request: RunRequest) => Promise<null>>(async () => null);

vi.mock("@/lib/workspace/use-runner", () => ({
  usePreviewRunner: () => ({
    state: { status: "idle", console: [], errors: [], result: null, runCount: 0 },
    attachFrame: () => {},
    run,
    schedule: run,
    replay: () => {},
    reset: () => {},
  }),
}));

vi.mock("@/lib/editor/LazyCodeEditor", () => ({
  LazyCodeEditor: ({ label }: { label: string }) => <div aria-label={label} />,
}));

vi.mock("@/lib/settings/use-settings", () => ({ useReducedMotion: () => true }));

const fixtures = [{ method: "GET" as const, url: "/tides/*", status: 200, body: { tides: [] } }];

describe("ExampleRunner request", () => {
  it("carries the project's fixtures, seed, helpers and storage, never a fake clock on a page", () => {
    const request = exampleRunRequest(
      { "index.html": "<p></p>", "main.js": 'fetch("/tides/x");' },
      "dom",
      undefined,
      { fixtures, seed: 7, fakeClock: true, helpers: ["hoist/api"], storage: { seen: "1" } },
      false,
    );
    expect(request).toMatchObject({
      mode: "dom",
      entry: "index.html",
      fixtures,
      seed: 7,
      fakeClock: false,
      helpers: ["hoist/api"],
      storage: { seen: "1" },
      animate: false,
    });
    // Console examples keep the fake clock, as every console preview does (`forPreview`).
    expect(
      exampleRunRequest(
        { "main.js": "" },
        "console",
        undefined,
        { fakeClock: true, seed: 1 },
        true,
      ),
    ).toMatchObject({ fakeClock: true, seed: 1, entry: "main.js" });
    // Without settings nothing is added, as before.
    const plain = exampleRunRequest({ "main.js": "" }, "console", "main.js", {}, true);
    expect(plain).not.toHaveProperty("fixtures");
    expect(plain).not.toHaveProperty("seed");
    expect(plain).not.toHaveProperty("storage");
  });

  it("passes the settings to the preview runner when Run is pressed", async () => {
    run.mockClear();
    render(
      <ExampleRunner
        files={{ "index.html": "<p></p>", "main.js": 'fetch("/tides/x");' }}
        mode="dom"
        fixtures={fixtures}
        seed={7}
        fakeClock
        storage={{ seen: "1" }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Run" }));
    expect(run).toHaveBeenCalledTimes(1);
    const request = run.mock.calls[0]![0];
    expect(request).toMatchObject({
      mode: "dom",
      fixtures,
      seed: 7,
      fakeClock: false,
      storage: { seen: "1" },
      animate: false,
    });
    expect(request.id.startsWith("example-")).toBe(true);
  });
});
