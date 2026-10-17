/**
 * Follow-up pass (UI leftovers):
 * - the challenge solver tells TestResults when a failed submit's verdict already shows the first
 *   failure's message, so it is not said twice; a run's verdict only counts, so details keep it;
 * - error-card stack frames link to the editor ("Go to main.js line N") in the challenge solver
 *   and in the landing tutorial (only once its real editor is there);
 * - the Plan section's no-provider-page copy gives a way to act: a mailto link with a contact
 *   address, the export and deletion tools without one.
 */
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useEffect, type MutableRefObject } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChallengeCaseResult, ChallengeResult } from "@/lib/checker/challenge";
import type { Challenge } from "@/lib/content/schemas";
import type { CodeEditorHandle } from "@/lib/editor/CodeEditor";
import type { RuntimeError } from "@/lib/runner/types";

const mocks = vi.hoisted(() => ({
  runChallenge: vi.fn(),
  revealLine: vi.fn(),
  previewErrors: [] as unknown[],
}));

vi.mock("@/lib/checker/lazy", () => ({
  runChallenge: mocks.runChallenge,
  runTask: vi.fn(),
}));
vi.mock("@/lib/workspace/use-runner", () => ({
  useCheckSandboxes: () => () => ({}),
  usePreviewRunner: () => ({
    state: { errors: mocks.previewErrors, console: [], status: "error" },
    run: vi.fn(),
    schedule: vi.fn(),
  }),
}));
vi.mock("@/lib/workspace/use-saved-files", () => ({
  useSavedFiles: (_scope: string, _id: string, initial: Record<string, string>) => ({
    ready: true,
    files: initial,
    setFile: () => {},
  }),
}));
vi.mock("@/lib/progress/store", () => {
  const state = {
    load: async () => {},
    complete: async () => ({ xpAwarded: 0 }),
    completions: {},
  };
  return {
    itemKey: (type: string, id: string) => `${type}:${id}`,
    useProgress: (select: (s: typeof state) => unknown) => select(state),
  };
});
vi.mock("@/lib/settings/use-settings", () => ({
  useSettings: () => ({ editorFontSize: 14, tabWidth: 2 }),
  useReducedMotion: () => false,
}));
vi.mock("@/components/lessons/VisualizeButton", () => ({ VisualizeButton: () => null }));
vi.mock("@/lib/mdx/highlight-client", () => ({ HighlightedCode: () => null }));
vi.mock("@/components/workspace/Preview", () => ({ Preview: () => null }));
vi.mock("@/components/workspace/HintPanel", () => ({ HintPanel: () => null }));

/** A stand-in editor whose handle records `revealLine`, as CodeEditor's handle does. */
function FakeEditor({ handleRef }: { handleRef?: MutableRefObject<CodeEditorHandle | null> }) {
  useEffect(() => {
    if (!handleRef) return;
    handleRef.current = { revealLine: mocks.revealLine } as unknown as CodeEditorHandle;
    return () => {
      handleRef.current = null;
    };
  }, [handleRef]);
  return <div data-testid="fake-editor" />;
}

vi.mock("@/lib/editor/LazyCodeEditor", async () => {
  const skeleton = await import("@/lib/editor/EditorSkeleton");
  return { EditorSkeleton: skeleton.EditorSkeleton, LazyCodeEditor: FakeEditor };
});
// The landing tutorial loads its editor on the first sign of a visitor; here, on `start()`.
vi.mock("@/lib/landing/visitor", () => ({
  lazyActivation: (_target: unknown, _load: unknown, onLoaded: (c: unknown) => void) => ({
    start: () => onLoaded(FakeEditor),
    dispose: () => {},
  }),
}));

const { ChallengeSolver } = await import("@/components/challenges/ChallengeSolver");
const { TryIt } = await import("@/components/landing/TryIt");
const { MANAGE_NOT_CONFIGURED, PlanStatus } = await import("@/app/settings/PlanStatus");
const { SETTINGS_DATA_HREF } = await import("@/lib/contact");

const challenge = {
  id: "shout",
  track: "challenges",
  title: "Shout",
  difficulty: "easy",
  access: "free",
  concepts: ["strings"],
  statement: "",
  functionName: "shout",
  starter: "function shout(text) {\n  return text;\n}\n",
  visibleTests: [{ args: ["hi"], expected: "HI" }],
  hiddenTests: [{ args: [""], expected: "", label: "empty text" }],
  solution: "function shout(text) {\n  return text.toUpperCase();\n}\n",
  explanation: "",
  alternative: { code: "const shout = (t) => t.toUpperCase();", note: "Shorter." },
} as unknown as Challenge;

const str = (value: string) => ({ type: "string", value }) as ChallengeCaseResult["expected"];
const MESSAGE = 'shout("hi") returned "hi", not "HI".';

function failingCase(overrides: Partial<ChallengeCaseResult> = {}): ChallengeCaseResult {
  return {
    label: 'shout("hi")',
    hidden: false,
    args: [str("hi")],
    expected: str("HI"),
    actual: str("hi"),
    pass: false,
    message: MESSAGE,
    console: [],
    ...overrides,
  };
}

const hiddenPass: ChallengeCaseResult = {
  label: "empty text",
  hidden: true,
  args: [str("")],
  expected: str(""),
  actual: str(""),
  pass: true,
  message: 'shout("") returned "".',
  console: [],
};

const result = (cases: ChallengeCaseResult[], error?: RuntimeError): ChallengeResult => ({
  pass: false,
  cases,
  console: [],
  ...(error ? { error } : {}),
});

function renderSolver() {
  return render(
    <ChallengeSolver
      challenge={challenge}
      statement={null}
      explanation={null}
      track={{ title: "Challenges", href: "/challenges" }}
    />,
  );
}

async function press(testId: "run-tests" | "submit") {
  await act(async () => {
    fireEvent.click(screen.getByTestId(testId));
  });
}

const occurrences = (text: string, part: string) => text.split(part).length - 1;

function openTrace(container: HTMLElement) {
  const details = within(container).getByTestId("error-trace") as HTMLDetailsElement;
  details.open = true;
  fireEvent(details, new Event("toggle"));
}

beforeEach(() => {
  mocks.runChallenge.mockReset();
  mocks.revealLine.mockReset();
  mocks.previewErrors = [];
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
    cb(0);
    return 0;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ChallengeSolver: the first failure's message is said once", () => {
  it("a failed submit shows it in the verdict and not again in the test's details", async () => {
    mocks.runChallenge.mockResolvedValue(result([failingCase(), hiddenPass]));
    renderSolver();
    await press("submit");
    expect(screen.getByTestId("first-failure")).toHaveTextContent(MESSAGE);
    expect(occurrences(screen.getByTestId("challenge-solver").textContent!, MESSAGE)).toBe(1);
    // Nothing more to show, so the details stay closed; opened, they do not repeat it either.
    const details = screen.getByRole("button", { name: "Details" });
    expect(details).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(details);
    expect(screen.getByTestId("test-details")).not.toHaveTextContent(MESSAGE);
    expect(occurrences(screen.getByTestId("challenge-solver").textContent!, MESSAGE)).toBe(1);
  });

  it("a run's verdict only counts, so the details still give the message", async () => {
    mocks.runChallenge.mockResolvedValue(result([failingCase()]));
    renderSolver();
    await press("run-tests");
    expect(screen.getByTestId("verdict-text")).toHaveTextContent("0 of 1 visible tests pass.");
    expect(screen.getByTestId("verdict-text")).not.toHaveTextContent(MESSAGE);
    expect(screen.getByTestId("test-details")).toHaveTextContent(MESSAGE);
  });

  it("a submit whose tests could not run keeps the message in the details", async () => {
    const syntax: RuntimeError = {
      kind: "syntax",
      name: "SyntaxError",
      message: "Unexpected token '}'",
      file: "main.js",
      line: 2,
    };
    const message = "Your code has a syntax error, so this test did not run.";
    mocks.runChallenge.mockResolvedValue(
      result([failingCase({ actual: undefined, error: syntax, message })], syntax),
    );
    renderSolver();
    await press("submit");
    expect(screen.getByTestId("verdict-text")).toHaveTextContent(
      "The tests could not run: fix the error below first.",
    );
    expect(screen.getByTestId("test-details")).toHaveTextContent(message);
  });
});

const thrown: RuntimeError = {
  kind: "runtime",
  name: "TypeError",
  message: "Cannot read properties of undefined (reading 'toUpperCase')",
  file: "main.js",
  line: 2,
  column: 15,
  stack:
    "TypeError: Cannot read properties of undefined (reading 'toUpperCase')\n    at helper (main.js:2:15)\n    at shout (main.js:5:10)",
};

describe("ChallengeSolver: stack frames go to the editor", () => {
  it("a frame in main.js is a button that reveals its line in the editor", async () => {
    mocks.runChallenge.mockResolvedValue(
      result([failingCase({ actual: undefined, error: thrown, message: "It threw." }), hiddenPass]),
    );
    renderSolver();
    await press("submit");
    // The first failure threw, so its details open with the error card.
    const card = within(screen.getByTestId("test-details")).getByTestId("error-card");
    openTrace(card);
    expect(
      within(card)
        .getAllByTestId("error-trace-link")
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Go to main.js line 2", "Go to main.js line 5"]);
    fireEvent.click(within(card).getByRole("button", { name: "Go to main.js line 5" }));
    expect(mocks.revealLine).toHaveBeenCalledWith("main.js", 5, 10);
  });

  it("an error thrown while the code loaded links its frames too", async () => {
    mocks.runChallenge.mockResolvedValue(result([], thrown));
    renderSolver();
    await press("run-tests");
    const card = screen.getByTestId("error-card");
    openTrace(card);
    fireEvent.click(within(card).getByRole("button", { name: "Go to main.js line 2" }));
    expect(mocks.revealLine).toHaveBeenCalledWith("main.js", 2, 15);
  });
});

describe("TryIt: stack frames go to the editor once it is there", () => {
  it("plain text over the static editor, buttons that reveal the line in the real one", () => {
    mocks.previewErrors = [{ ...thrown, stack: "TypeError: boom\n    at main.js:3:7" }];
    render(
      <TryIt
        project={null}
        staticEditor={<div data-testid="static-editor" />}
        staticDrawing={{ content: null, description: "" }}
      />,
    );
    expect(screen.getByTestId("landing-editor")).toHaveAttribute("data-editor", "static");
    const card = screen.getByTestId("error-card");
    openTrace(card);
    expect(within(card).getByTestId("error-trace-frames")).toHaveTextContent("at main.js:3:7");
    expect(within(card).queryByTestId("error-trace-link")).toBeNull();

    // A visitor shows up: the real editor takes over and the frame becomes a link.
    act(() => {
      fireEvent.pointerDown(screen.getByTestId("static-editor"));
    });
    expect(screen.getByTestId("landing-editor")).toHaveAttribute("data-editor", "ready");
    expect(screen.getByTestId("fake-editor")).toBeInTheDocument();
    const after = screen.getByTestId("error-card");
    openTrace(after);
    fireEvent.click(within(after).getByRole("button", { name: "Go to main.js line 3" }));
    expect(mocks.revealLine).toHaveBeenCalledWith("main.js", 3, 7);
  });
});

describe("PlanStatus: Pro without a provider page says how to act", () => {
  it("with a contact address: a mailto link", () => {
    render(
      <PlanStatus plan="pro" billingEnabled manageAvailable={false} contact="help@hoist.example" />,
    );
    const copy = screen.getByTestId("manage-not-configured");
    expect(copy).toHaveTextContent(MANAGE_NOT_CONFIGURED);
    expect(copy).toHaveTextContent(
      "To change your payment details or cancel, email help@hoist.example and we will do it for you.",
    );
    expect(within(copy).getByRole("link", { name: "help@hoist.example" })).toHaveAttribute(
      "href",
      "mailto:help@hoist.example",
    );
    expect(copy).not.toHaveTextContent(/contact us/i);
    expect(within(copy).queryByRole("link", { name: "Your data" })).toBeNull();
    expect(within(copy).getByRole("link", { name: "Read the terms" })).toHaveAttribute(
      "href",
      "/terms",
    );
  });

  it("without one: the export and deletion tools in Settings, as the pricing FAQ says", () => {
    for (const contact of [undefined, null]) {
      const { unmount } = render(
        <PlanStatus plan="pro" billingEnabled manageAvailable={false} contact={contact} />,
      );
      const copy = screen.getByTestId("manage-not-configured");
      expect(copy).toHaveTextContent(MANAGE_NOT_CONFIGURED);
      expect(copy).toHaveTextContent(
        "export your data under Your data, then delete your account, which ends Pro at once along with everything Hoist stores for you.",
      );
      expect(within(copy).getByRole("link", { name: "Your data" })).toHaveAttribute(
        "href",
        SETTINGS_DATA_HREF,
      );
      expect(copy).not.toHaveTextContent(/contact us/i);
      expect(copy.querySelector('a[href^="mailto:"]')).toBeNull();
      unmount();
    }
  });
});
