/**
 * Lesson UI review pass: regressions in the lesson player's exercises and visualizer.
 *  - A Check verdict is hidden once the code changes or runs again (it described older code).
 *  - After a pass, Check steps down to secondary so Continue is the only primary action, and
 *    "Show solution" is no longer offered.
 *  - Answered questions keep the learner's pick visible (no disabled grey) and tag it.
 *  - Small copy and layout rules: the idle completed line takes no space, the event-loop log
 *    starts sentences with a capital, the last visualizer step drops "yet", recap concept chips
 *    use display titles, the scrubber has a 24 px hit area.
 */
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useReducer } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BlanksExercise } from "@/components/exercises/BlanksExercise";
import { CodeExercise } from "@/components/exercises/CodeExercise";
import { QuestionView } from "@/components/exercises/QuestionView";
import { CompletedLine } from "@/components/exercises/shared";
import { RecapCard } from "@/components/lessons/RecapCard";
import { Controls } from "@/components/visualizer/Controls";
import { sentence } from "@/components/visualizer/EventLoopView";
import { initialPlayer, playerReducer } from "@/components/visualizer/player";
import { VariablesPanel } from "@/components/visualizer/VariablesPanel";
import type { ExerciseOf, Question } from "@/lib/content/schemas";
import { resetGuestStoreForTests } from "@/lib/progress/local";
import { resetProgressStoreForTests } from "@/lib/progress/store";
import type { TraceStep } from "@/lib/tracer/types";
import { createVmSandbox } from "../fixtures/sandbox/vm-sandbox";

vi.mock("@/lib/workspace/use-runner", () => ({
  usePreviewRunner: () => ({
    state: { status: "idle", console: [], errors: [], result: null, runCount: 0 },
    attachFrame: () => {},
    run: async () => null,
    schedule: async () => null,
    replay: () => {},
    reset: () => {},
  }),
}));

vi.mock("@/lib/editor/LazyCodeEditor", () => ({
  EditorSkeleton: () => <div />,
  LazyCodeEditor: ({ onChange }: { onChange(path: string, text: string): void }) => (
    <>
      <button onClick={() => onChange("main.js", 'console.log("ready");')}>type wrong</button>
      <button onClick={() => onChange("main.js", 'console.log("Ready");')}>type right</button>
    </>
  ),
}));

vi.mock("@/lib/settings/use-settings", () => ({ useReducedMotion: () => true }));

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetGuestStoreForTests();
  resetProgressStoreForTests();
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
    cb(0);
    return 0;
  });
});

const code = {
  type: "code",
  id: "say-ready",
  prompt: "Print Ready.",
  hints: ["One.", "Two.", "Three."],
  mode: "console",
  starter: { "main.js": "// start\n" },
  solution: { "main.js": 'console.log("Ready");\n' },
  checks: [{ type: "output", mode: "equals", expected: "Ready", message: "Print Ready." }],
} as unknown as ExerciseOf<"code">;

const blanks = {
  type: "blanks",
  id: "fill-ready",
  prompt: "Fill it in.",
  hints: ["One.", "Two.", "Three."],
  mode: "console",
  starter: { "main.js": 'console.log("{{word}}");\n' },
  solution: { "main.js": 'console.log("Ready");\n' },
  blanks: [{ id: "word", answer: "Ready" }],
  checks: [{ type: "output", mode: "equals", expected: "Ready", message: "Print Ready." }],
} as unknown as ExerciseOf<"blanks">;

const isPrimary = (el: HTMLElement) => el.className.includes("bg-accent");

describe("CodeExercise", () => {
  it("hides a stale verdict after an edit or a Run, and steps Check down after a pass", async () => {
    const user = userEvent.setup();
    render(
      <CodeExercise
        exercise={code}
        itemId="t/l/say-ready"
        checkSandbox={createVmSandbox}
        onCompleted={() => {}}
      />,
    );
    const check = await screen.findByRole("button", { name: "Check" });
    await waitFor(() => expect(check).toBeEnabled());
    expect(isPrimary(check)).toBe(true);
    expect(screen.getByRole("button", { name: "Show solution" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "type wrong" }));
    await user.click(check);
    await waitFor(() => expect(screen.getByTestId("first-failure")).toBeInTheDocument(), {
      timeout: 10_000,
    });
    // Editing the code hides the verdict about the old code.
    await user.click(screen.getByRole("button", { name: "type right" }));
    expect(screen.queryByTestId("first-failure")).toBeNull();

    await user.click(screen.getByRole("button", { name: "type wrong" }));
    await user.click(check);
    await waitFor(() => expect(screen.getByTestId("first-failure")).toBeInTheDocument(), {
      timeout: 10_000,
    });
    // So does running it again.
    await user.click(screen.getByRole("button", { name: "Run" }));
    expect(screen.queryByTestId("first-failure")).toBeNull();

    await user.click(screen.getByRole("button", { name: "type right" }));
    await user.click(check);
    await waitFor(() => expect(screen.getByTestId("exercise-complete")).toBeInTheDocument(), {
      timeout: 10_000,
    });
    expect(isPrimary(screen.getByRole("button", { name: "Check" }))).toBe(false);
    expect(screen.queryByRole("button", { name: "Show solution" })).toBeNull();
    // Same label and style as the example runner's Reset; the name still says what it resets.
    expect(screen.getByRole("button", { name: "Reset code" })).toHaveTextContent(/^Reset$/);
  });
});

describe("BlanksExercise", () => {
  it("hides a stale verdict once a blank changes, and steps Check down after a pass", async () => {
    const user = userEvent.setup();
    render(
      <BlanksExercise
        exercise={blanks}
        itemId="t/l/fill-ready"
        checkSandbox={createVmSandbox}
        onCompleted={() => {}}
      />,
    );
    const box = screen.getByRole("textbox", { name: "Blank 1 of 1" });
    await user.type(box, "ready");
    await user.click(screen.getByRole("button", { name: "Check" }));
    await waitFor(() => expect(screen.getByTestId("first-failure")).toBeInTheDocument(), {
      timeout: 10_000,
    });
    await user.clear(box);
    expect(screen.queryByTestId("first-failure")).toBeNull();
    await user.type(box, "Ready");
    await user.click(screen.getByRole("button", { name: "Check" }));
    await waitFor(() => expect(screen.getByTestId("exercise-complete")).toBeInTheDocument(), {
      timeout: 10_000,
    });
    expect(isPrimary(screen.getByRole("button", { name: "Check" }))).toBe(false);
    expect(screen.queryByRole("button", { name: "Show solution" })).toBeNull();
  });
});

describe("QuestionView", () => {
  const question: Question = {
    id: "q",
    prompt: "Pick one",
    multi: false,
    correct: ["right"],
    options: [
      { id: "right", text: "Right option", explanation: "Because." },
      { id: "wrong", text: "Wrong option", explanation: "Not this." },
    ],
  };

  it("keeps the answered pick in full colour and tags it as the learner's answer", async () => {
    const user = userEvent.setup();
    render(
      <QuestionView
        question={question}
        prompt="Pick one"
        name="q"
        allowRetry={false}
        onAnswer={() => {}}
      />,
    );
    await user.click(screen.getByRole("radio", { name: /Wrong option/ }));
    await user.click(screen.getByRole("button", { name: "Check answer" }));
    const wrong = screen.getByRole("radio", { name: /Wrong option/ });
    const right = screen.getByRole("radio", { name: /Right option/ });
    // Not `disabled` (the browser would grey the pick out); locked through aria-disabled.
    expect(wrong).not.toBeDisabled();
    expect(wrong).toHaveAttribute("aria-disabled", "true");
    expect(wrong).toBeChecked();
    expect(wrong.closest("label")).toHaveTextContent(/Your answer/);
    expect(screen.getAllByTestId("your-answer")).toHaveLength(1);
    expect(right).toHaveAccessibleName(/Correct answer/);
    // A click on another option after answering changes nothing.
    await user.click(right);
    expect(wrong).toBeChecked();
    expect(right).not.toBeChecked();
  });
});

describe("small rules", () => {
  it("collapses the completed line until there is something to show", () => {
    const { rerender } = render(
      <CompletedLine completed={false} xpNotice={null} revealed={false} />,
    );
    expect(screen.getByTestId("completed-line").className).toContain("mb-0");
    rerender(<CompletedLine completed xpNotice={null} revealed={false} />);
    expect(screen.getByTestId("completed-line").className).not.toContain("mb-0");
  });

  it("starts event-loop log sentences with a capital, but keeps code as written", () => {
    expect(sentence("the script (main.js top-level code) is ready to run.")).toBe(
      "The script (main.js top-level code) is ready to run.",
    );
    expect(sentence("await (line 3) pauses the function.")).toBe(
      "await (line 3) pauses the function.",
    );
  });

  it("drops 'yet' from empty scopes on the last step", () => {
    const step = {
      step: 1,
      scopes: [{ kind: "global", name: "main.js", vars: [] }],
    } as unknown as TraceStep;
    const { rerender } = render(
      <VariablesPanel step={step} lookup={() => undefined} reducedMotion />,
    );
    expect(screen.getByText("Nothing declared here yet.")).toBeInTheDocument();
    rerender(<VariablesPanel step={step} lookup={() => undefined} reducedMotion finished />);
    expect(screen.getByText("Nothing declared here.")).toBeInTheDocument();
  });

  it("shows concept chips by their display title", () => {
    render(
      <RecapCard
        complete={false}
        concepts={[
          { slug: "console-log", title: "console.log" },
          { slug: "strings", title: "strings" },
        ]}
        terms={[]}
        next={null}
        project={null}
        track={{ href: "/tracks/t", title: "T" }}
        xp={0}
      />,
    );
    expect(screen.getByText("console.log")).toBeInTheDocument();
    expect(screen.queryByText("console log")).toBeNull();
  });

  it("styles the scrubber with a token track and an accent fill up to the current step", () => {
    function Harness() {
      const [state, dispatch] = useReducer(playerReducer, initialPlayer(5, 2));
      return <Controls state={state} dispatch={dispatch} lineOf={(i) => `line ${i}`} />;
    }
    render(<Harness />);
    const scrubber = screen.getByRole("slider", { name: "Step" });
    expect(scrubber).toHaveClass("hoist-scrubber");
    expect(scrubber.style.getPropertyValue("--fill")).toBe("50%");
  });
});
