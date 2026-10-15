/**
 * Review pass (agent A): "Reset code" and "Show solution" in a multi-file page exercise. The
 * editor's setDoc fires onChange once per file from the same render, so each scheduled preview
 * held only that file's change; the preview must end up with the complete new file set. Before
 * the editor has loaded, the buttons still replace the saved files.
 */
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useImperativeHandle, type Ref } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CodeExercise } from "@/components/exercises/CodeExercise";
import type { ExerciseOf } from "@/lib/content/schemas";
import { resetGuestStoreForTests } from "@/lib/progress/local";
import { resetProgressStoreForTests } from "@/lib/progress/store";
import type { RunRequest } from "@/lib/runner/types";

const scheduled: RunRequest[] = [];
const editorState = { mounted: true };

vi.mock("@/lib/workspace/use-runner", () => ({
  usePreviewRunner: () => ({
    state: { status: "idle", console: [], errors: [], result: null, runCount: 0 },
    attachFrame: () => {},
    run: async () => null,
    schedule: async (request: RunRequest) => {
      scheduled.push(request);
      return null;
    },
    replay: () => {},
    reset: () => {},
  }),
}));

interface FakeEditorProps {
  files: Record<string, string>;
  onChange(path: string, text: string): void;
  handleRef?: Ref<unknown>;
}

vi.mock("@/lib/editor/LazyCodeEditor", () => ({
  EditorSkeleton: () => <div />,
  LazyCodeEditor: ({ files, onChange, handleRef }: FakeEditorProps) => {
    // Like CodeEditor: setDoc reports every replaced file through onChange, synchronously.
    useImperativeHandle(handleRef, () =>
      editorState.mounted ? { setDoc: (p: string, t: string) => onChange(p, t) } : null,
    );
    return (
      <>
        <pre data-testid="fake-editor">{JSON.stringify(files)}</pre>
        <button onClick={() => onChange("index.html", "<p>mine</p>")}>edit html</button>
        <button onClick={() => onChange("main.js", "// mine")}>edit js</button>
      </>
    );
  },
}));

vi.mock("@/lib/settings/use-settings", () => ({ useReducedMotion: () => true }));

const exercise = {
  type: "code",
  id: "reset-preview",
  prompt: "Change the page.",
  hints: ["One.", "Two.", "Three."],
  mode: "dom",
  starter: { "index.html": "<p>start</p>", "main.js": "// start" },
  solution: { "index.html": "<p>done</p>", "main.js": "// done" },
  checks: [{ type: "noError" }],
} as unknown as ExerciseOf<"code">;

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetGuestStoreForTests();
  resetProgressStoreForTests();
  scheduled.length = 0;
  editorState.mounted = true;
});

function lastFiles() {
  return (scheduled.at(-1) as unknown as { files: Record<string, string> }).files;
}

describe("CodeExercise whole-file replacement", () => {
  it("previews the complete starter after Reset code", async () => {
    const user = userEvent.setup();
    render(
      <CodeExercise
        exercise={exercise}
        itemId="t/l/reset-preview"
        checkSandbox={vi.fn()}
        onCompleted={vi.fn()}
      />,
    );
    await screen.findByTestId("fake-editor");
    await user.click(screen.getByRole("button", { name: "edit html" }));
    await user.click(screen.getByRole("button", { name: "edit js" }));
    expect(lastFiles()["index.html"]).toBe("<p>mine</p>");
    await user.click(screen.getByRole("button", { name: "Reset code" }));
    expect(lastFiles()["index.html"]).toBe("<p>start</p>");
    expect(lastFiles()["main.js"]).toBe("// start");
  });

  it("replaces the saved files even before the editor is ready", async () => {
    editorState.mounted = false;
    const user = userEvent.setup();
    render(
      <CodeExercise
        exercise={exercise}
        itemId="t/l/reset-preview-2"
        checkSandbox={vi.fn()}
        onCompleted={vi.fn()}
      />,
    );
    await screen.findByTestId("fake-editor");
    await user.click(screen.getByRole("button", { name: /show the solution|show solution/i }));
    const confirm = await screen.findAllByRole("button", {
      name: /show the solution|show solution/i,
    });
    await user.click(confirm.at(-1)!);
    await waitFor(() =>
      expect(screen.getByTestId("fake-editor")).toHaveTextContent('"main.js":"// done"'),
    );
    expect(lastFiles()["index.html"]).toBe("<p>done</p>");
  });
});
