import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FocusTimer, SessionRunner } from "@/components/studio/SessionRunner";
import type { StudioAttempt, StudioConcept, StudioModeId } from "@/lib/studio/types";

// Test queue bookkeeping independently of the 12 activity implementations.
vi.mock("@/components/studio/ConceptPlayer", () => ({
  ConceptPlayer: ({
    concept,
    initialMode,
    onModeChange,
    onActivityResult,
  }: {
    concept: StudioConcept;
    initialMode: StudioModeId;
    onModeChange: (mode: StudioModeId) => void;
    onActivityResult: (mode: StudioModeId, outcome: StudioAttempt["outcome"]) => void;
  }) => (
    <section>
      <h2>{concept.title}</h2>
      <label>
        Current mode
        <select
          value={initialMode}
          onChange={(event) => onModeChange(event.target.value as StudioModeId)}
        >
          <option value="quiz">Quiz</option>
          <option value="recall">Recall</option>
        </select>
      </label>
      <button onClick={() => onActivityResult(initialMode, "correct")}>Record correct</button>
      <button onClick={() => onActivityResult(initialMode, "completed")}>
        Record self-assessment
      </button>
      <button onClick={() => onActivityResult(initialMode, "revisit")}>Record revisit</button>
      <button onClick={() => onActivityResult(initialMode, "incorrect")}>Record incorrect</button>
    </section>
  ),
}));

const concept = { id: "sample", title: "A binding" } as StudioConcept;

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
});

describe("studio session results", () => {
  it("credits only the completed mode when the same concept appears twice", () => {
    render(
      <SessionRunner
        entries={[
          { concept, modeId: "quiz" },
          { concept, modeId: "recall" },
        ]}
      />,
    );
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Record correct" }));
    fireEvent.click(screen.getByRole("button", { name: /Next activity/ }));
    fireEvent.click(screen.getByRole("button", { name: "Finish session" }));
    const rows = within(screen.getByRole("list", { name: "Session results" })).getAllByRole(
      "listitem",
    );
    expect(rows[0]).toHaveTextContent("Concept check");
    expect(rows[0]).toHaveTextContent("Checked correct");
    expect(rows[1]).toHaveTextContent("Flashcards");
    expect(rows[1]).toHaveTextContent("Visited");
    expect(rows[1]).not.toHaveTextContent("Checked correct");
    expect(screen.getByText(/completed 1 through/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "A little more connected." })).toHaveFocus();
  });

  it("keeps identical queue entries independent", () => {
    render(
      <SessionRunner
        entries={[
          { concept, modeId: "quiz" },
          { concept, modeId: "quiz" },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Record correct" }));
    fireEvent.click(screen.getByRole("button", { name: "Finish session now" }));
    const rows = within(screen.getByRole("list", { name: "Session results" })).getAllByRole(
      "listitem",
    );
    expect(rows[0]).toHaveTextContent("Checked correct");
    expect(rows[1]).toHaveTextContent("Not visited");
  });

  it("shows the actual mode and preserves a self-assessed review request", () => {
    render(<SessionRunner entries={[{ concept, modeId: "quiz" }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Record correct" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Current mode" }), {
      target: { value: "recall" },
    });
    expect(screen.getByText("Planned: Concept check")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Record revisit" }));
    fireEvent.click(screen.getByRole("button", { name: "Finish session" }));
    const result = screen.getByRole("listitem");
    expect(result).toHaveTextContent("Flashcards");
    expect(result).toHaveTextContent("Self-assessed: revisit");
    expect(result).not.toHaveTextContent("Checked correct");
    expect(screen.getByText(/completed 0 through/)).toBeInTheDocument();
  });

  it("remembers a changed mode when navigating back and distinguishes self-assessment", () => {
    render(
      <SessionRunner
        entries={[
          { concept, modeId: "quiz" },
          { concept, modeId: "recall" },
        ]}
      />,
    );
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "recall" } });
    fireEvent.click(screen.getByRole("button", { name: "Record self-assessment" }));
    fireEvent.click(screen.getByRole("button", { name: /Next activity/ }));
    expect(document.activeElement).toHaveTextContent("Activity 2 of 2");
    fireEvent.click(screen.getByRole("button", { name: /Previous activity/ }));
    expect(screen.getByRole("combobox")).toHaveValue("recall");
    fireEvent.click(screen.getByRole("button", { name: "Finish session now" }));
    expect(screen.getByText("Self-assessed")).toBeInTheDocument();
    expect(screen.getByText(/completed 1 through/)).toBeInTheDocument();
  });

  it("offers a way out of an empty queue", () => {
    render(<SessionRunner entries={[]} />);
    expect(screen.getByRole("heading", { name: "Your session is empty" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Build a study session" })).toHaveAttribute(
      "href",
      "/studio?tab=planner",
    );
  });
});

describe("studio focus timer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-02T12:00:00Z"));
  });

  it("pauses, resumes from the remaining time, and resets", () => {
    render(<FocusTimer />);
    fireEvent.click(screen.getByRole("button", { name: "Start timer" }));
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(screen.getByRole("timer")).toHaveTextContent("14:50");
    fireEvent.click(screen.getByRole("button", { name: "Pause timer" }));
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.getByRole("timer")).toHaveTextContent("14:50");
    fireEvent.click(screen.getByRole("button", { name: "Start timer" }));
    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(screen.getByRole("timer")).toHaveTextContent("14:48");
    fireEvent.click(screen.getByRole("button", { name: "Reset timer" }));
    expect(screen.getByRole("timer")).toHaveTextContent("15:00");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("expires using wall time even when interval callbacks were delayed", () => {
    render(<FocusTimer />);
    fireEvent.click(screen.getByRole("button", { name: "Start timer" }));
    vi.setSystemTime(new Date("2026-10-02T12:16:00Z"));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByRole("timer")).toHaveTextContent("0:00");
    expect(screen.getByRole("status")).toHaveTextContent("Time for a break");
    expect(screen.getByRole("button", { name: "Start timer" })).toBeDisabled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cleans up its interval on unmount", () => {
    const { unmount } = render(<FocusTimer />);
    fireEvent.click(screen.getByRole("button", { name: "Start timer" }));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
