/**
 * Follow-up pass to the UI audit: the items whose fix lived in files no area owner held. The
 * challenge results table (long values, the Details toggle, the repeated sentence, the narrow
 * card layout), the editor's explicit height, the skeleton that stands in for it, the keyboard
 * note on read-only editors and the difficulty badge's empty dots.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DifficultyBadge } from "@/components/challenges/badges";
import { TestResults } from "@/components/challenges/TestResults";
import type { ChallengeCaseResult } from "@/lib/checker/challenge";
import CodeEditor from "@/lib/editor/CodeEditor";
import { EditorSkeleton } from "@/lib/editor/EditorSkeleton";
import { StaticCodeEditor } from "@/lib/editor/StaticCodeEditor";

const str = (value: string) => ({ type: "string", value }) as ChallengeCaseResult["expected"];

function failing(label: string, actual: string, expected: string): ChallengeCaseResult {
  return {
    label,
    hidden: false,
    args: [str(label)],
    expected: str(expected),
    actual: str(actual),
    pass: false,
    message: `${label} returned "${actual}".`,
    console: [],
  };
}

const LONG = "The quick brown fox jumps over the lazy dog, again and again and again";

describe("TestResults", () => {
  const cases = [failing("first", LONG, LONG.toUpperCase()), failing("second", "b", "B")];

  it("wraps long values at spaces first and sets no minimum width", () => {
    render(<TestResults cases={cases} files={{}} caption="Visible tests" />);
    const table = screen.getByTestId("test-table");
    expect(table.className).not.toMatch(/min-w-/);
    for (const id of ["test-input", "test-expected", "test-actual"]) {
      const cell = screen.getAllByTestId(id)[0]!;
      expect(cell.className).toContain("[overflow-wrap:anywhere]");
      expect(cell.className).not.toContain("break-all");
    }
    // The results box is a container: narrower than 32rem, each test becomes a card.
    expect(screen.getByRole("region", { name: "Visible tests" }).className).toContain("@container");
    expect(table.className).toContain("@max-lg:block");
  });

  it("gives the Details toggle a cell of its own, outside the Actual value", () => {
    render(<TestResults cases={cases} files={{}} caption="Visible tests" />);
    const rows = screen.getAllByTestId("test-row");
    const toggle = within(rows[1]!).getByRole("button", { name: "Details" });
    expect(within(rows[1]!).getByTestId("test-actual")).not.toContainElement(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById(toggle.getAttribute("aria-controls")!)).toBeInTheDocument();
  });

  it("opens the first failure with its message when nothing above shows it (Run)", () => {
    render(<TestResults cases={cases} files={{}} caption="Visible tests" />);
    const details = screen.getAllByTestId("test-details");
    expect(details).toHaveLength(1);
    expect(details[0]).toHaveTextContent(`first returned "${LONG}".`);
  });

  it("does not repeat the message the verdict already shows above (Submit)", () => {
    render(<TestResults cases={cases} files={{}} caption="Visible tests" messageShownAbove />);
    // Nothing more to show for that failure: its details stay closed.
    expect(screen.queryAllByTestId("test-details")).toHaveLength(0);
    const rows = screen.getAllByTestId("test-row");
    fireEvent.click(within(rows[0]!).getByRole("button", { name: "Details" }));
    expect(screen.getByTestId("test-details")).not.toHaveTextContent("returned");
    // Another failure's details still carry its message.
    fireEvent.click(within(rows[1]!).getByRole("button", { name: "Details" }));
    expect(screen.getAllByTestId("test-details")[1]).toHaveTextContent('second returned "b".');
  });

  it("still opens the first failure on Submit when it printed something", () => {
    const printed: ChallengeCaseResult = {
      ...cases[0]!,
      console: [{ level: "log", args: [str("hi")] }],
    };
    render(
      <TestResults
        cases={[printed, cases[1]!]}
        files={{}}
        caption="Visible tests"
        messageShownAbove
      />,
    );
    const details = screen.getByTestId("test-details");
    expect(details).toHaveTextContent("It printed:");
    expect(details).not.toHaveTextContent("returned");
  });
});

describe("editor height", () => {
  it("an explicit height is the editing area's height, not flex-1's content height", () => {
    render(
      <CodeEditor
        files={{ "main.js": "let a = 1;" }}
        activeFile="main.js"
        label="Code"
        height="10rem"
      />,
    );
    const editor = screen.getByTestId("code-editor");
    const host = editor.firstElementChild as HTMLElement;
    expect(host.style.height).toBe("10rem");
    expect(host.className).not.toContain("flex-1");
    expect(host.className).toContain("shrink-0");
    expect(editor.style.height).toBe("");
  });

  it("the default still fills the parent", () => {
    render(<CodeEditor files={{ "main.js": "" }} activeFile="main.js" label="Code" />);
    const editor = screen.getByTestId("code-editor");
    expect(editor).toHaveStyle({ height: "100%" });
    expect((editor.firstElementChild as HTMLElement).className).toContain("flex-1");
  });

  it("the static first paint follows the same rule", () => {
    const { container } = render(
      <StaticCodeEditor code="x" label="Code" height="9rem" noteId="n" />,
    );
    const box = container.querySelector("[data-testid=static-editor] > div") as HTMLElement;
    expect(box.style.height).toBe("9rem");
    expect(box.className).not.toContain("flex-1");
  });
});

describe("keyboard note", () => {
  it("shows under an editable editor and not under a read-only one", () => {
    const { unmount } = render(
      <CodeEditor files={{ "main.js": "" }} activeFile="main.js" label="Code" />,
    );
    expect(screen.getByText("Press Escape then Tab to leave the editor.")).toBeInTheDocument();
    unmount();
    render(<CodeEditor files={{ "main.js": "" }} activeFile="main.js" label="Code" readOnly />);
    expect(screen.queryByText("Press Escape then Tab to leave the editor.")).toBeNull();
  });

  it("the static editor drops the note and its description when read-only", () => {
    const { unmount } = render(<StaticCodeEditor code="x" label="Code" height="100%" noteId="n" />);
    expect(screen.getByRole("textbox", { name: "Code" })).toHaveAttribute("aria-describedby", "n");
    unmount();
    render(<StaticCodeEditor code="x" label="Code" height="100%" noteId="n" readOnly />);
    const box = screen.getByRole("textbox", { name: "Code" });
    expect(box).not.toHaveAttribute("aria-describedby");
    expect(box).toHaveAttribute("aria-readonly", "true");
    expect(screen.queryByText("Press Escape then Tab to leave the editor.")).toBeNull();
  });
});

describe("EditorSkeleton", () => {
  it("takes the editor's explicit height, with or without the code", () => {
    const { container, unmount } = render(<EditorSkeleton code={"a\nb"} height="10rem" />);
    const box = container.querySelector("[data-testid=editor-skeleton] > div") as HTMLElement;
    expect(box.style.height).toBe("10rem");
    expect(box.className).not.toContain("flex-1");
    unmount();
    const lines = render(<EditorSkeleton height="14rem" />);
    const linesBox = lines.container.querySelector(
      "[data-testid=editor-skeleton] > div",
    ) as HTMLElement;
    expect(linesBox.style.height).toBe("14rem");
    expect(linesBox.className).not.toContain("flex-1");
  });

  it("fills the parent by default, like the editor", () => {
    const { container } = render(<EditorSkeleton code="a" />);
    const skeleton = container.querySelector("[data-testid=editor-skeleton]") as HTMLElement;
    expect(skeleton).toHaveStyle({ height: "100%" });
    expect((skeleton.firstElementChild as HTMLElement).className).toContain("flex-1");
  });
});

describe("DifficultyBadge", () => {
  it("draws the empty dots in the control border colour, not the faint border colour", () => {
    const { container } = render(<DifficultyBadge difficulty="easy" />);
    const dots = [...container.querySelectorAll("[aria-hidden] > span")];
    expect(dots.map((d) => d.className.includes("bg-accent-text"))).toEqual([true, false, false]);
    for (const dot of dots.slice(1)) {
      expect(dot.className).toContain("bg-control-border");
      expect(dot.className).not.toMatch(/\bbg-border\b/);
    }
  });
});
