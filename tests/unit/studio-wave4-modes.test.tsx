import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StudioActivity } from "@/components/studio/ConceptPlayer";
import {
  canRebuildOutput,
  isRebuiltOutputCorrect,
  outputPieceLabel,
  outputPieces,
} from "@/components/studio/activities/Wave4Checks";
import { STUDIO_MODES } from "@/lib/studio/modes";
import type { StudioConcept, StudioModeId } from "@/lib/studio/types";

const concept: StudioConcept = {
  id: "sample",
  title: "Names and values",
  track: "Foundations",
  level: "beginner",
  summary: "Name a value.",
  tags: ["const"],
  lessonHref: "/learn",
  explanation: ["A name refers to a value.", "Reading the name produces that value."],
  analogy: {
    story: "A label on a box.",
    mapping: ["The label is the name."],
    boundary: "A label is not the contents.",
  },
  code: "const value = 3;\nconsole.log(value);",
  output: "3",
  steps: [
    { title: "Bind", detail: "Store three." },
    { title: "Read", detail: "Print the value." },
  ],
  question: {
    code: "console.log(3);",
    prompt: "What prints?",
    options: ["3", "4"],
    answer: 0,
    explanation: "The value is three.",
  },
  bug: {
    code: "const value = 3;\nvalue = 4;",
    prompt: "What breaks?",
    options: ["Reassignment", "Printing"],
    answer: 0,
    explanation: "const cannot be reassigned.",
  },
  recall: { prompt: "What is a binding?", answer: "A name associated with a value." },
  teach: { prompt: "Explain a binding.", rubric: ["Names a value.", "Gives an example."] },
  interview: {
    prompt: "Explain const.",
    rubric: ["Mentions reassignment."],
    followUp: "What about objects?",
  },
  compare: {
    title: "Use let",
    code: "let value = 3;\nconsole.log(value);",
    explanation: "Both print three; let can be reassigned.",
  },
  build: {
    title: "Greeting",
    brief: "Store and print a greeting.",
    checklist: ["Stores a value.", "Prints it."],
    extension: "Change the greeting.",
  },
};

const newIds: StudioModeId[] = [
  "elimination",
  "quizdebugrelay",
  "outputrebuild",
  "confidencecheck",
  "questionduel",
  "hintladder",
  "readaloud",
  "codespotlight",
  "spacedrecall",
  "spokenrehearsal",
  "peerreview",
  "rubricscore",
  "requirements",
  "tradeoffmatrix",
  "decisionmemo",
  "invariants",
  "contracts",
  "changeexplain",
  "storyboard",
  "pseudocode",
  "fading",
  "teachyounger",
  "postmortem",
  "mutationplan",
];

describe("24 new Studio modes", () => {
  it("registers each new mode once and renders meaningful content", () => {
    expect(STUDIO_MODES).toHaveLength(48);
    expect(new Set(STUDIO_MODES.map((mode) => mode.id)).size).toBe(48);
    for (const mode of newIds) {
      const view = render(<StudioActivity mode={mode} concept={concept} onResult={vi.fn()} />);
      expect(view.container.textContent?.trim().length).toBeGreaterThan(20);
      view.unmount();
    }
  });

  it("requires elimination and prevents reveal from awarding credit", () => {
    const onResult = vi.fn();
    render(<StudioActivity mode="elimination" concept={concept} onResult={onResult} />);
    expect(screen.getByText("console.log(3);")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "3" }));
    expect(screen.getByRole("button", { name: "Check answer" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Cross out 4" }));
    fireEvent.click(screen.getByRole("button", { name: "Check answer" }));
    expect(onResult).toHaveBeenCalledWith("correct");
    expect(screen.getByRole("button", { name: "Check answer" })).toBeDisabled();
  });

  it("records confidence before answer, and a reveal never scores", () => {
    const onResult = vi.fn();
    render(<StudioActivity mode="confidencecheck" concept={concept} onResult={onResult} />);
    expect(screen.queryByRole("radio", { name: "3" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "High" }));
    fireEvent.click(screen.getByRole("button", { name: "Reveal explanation" }));
    expect(onResult).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Check answer" })).toBeDisabled();
  });

  it("checks each relay stage against its own answer", () => {
    const onResult = vi.fn();
    render(<StudioActivity mode="quizdebugrelay" concept={concept} onResult={onResult} />);
    fireEvent.click(screen.getByRole("radio", { name: "4" }));
    fireEvent.click(screen.getByRole("button", { name: "Check round" }));
    expect(onResult).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Next round" }));
    expect(screen.getByLabelText("Buggy code")).toHaveTextContent("value = 4");
    fireEvent.click(screen.getByRole("radio", { name: "Reassignment" }));
    fireEvent.click(screen.getByRole("button", { name: "Check round" }));
    expect(onResult).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Next round" }));
    fireEvent.click(screen.getByRole("button", { name: "Record relay result" }));
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith("incorrect");
  });

  it("scores duplicate output by text and preserves tabs and repeated spaces", () => {
    expect(isRebuiltOutputCorrect(["1", " ", "1"], [2, 1, 0], "1 1")).toBe(true);
    const output = "a  b\t\tc\n";
    const tokens = outputPieces(output);
    expect(tokens.join("")).toBe(output);
    expect(outputPieceLabel("  ")).toBe("Space ×2");
    expect(outputPieceLabel("\t\t")).toBe("Tab ×2");
    expect(outputPieceLabel("\n")).toBe("Newline ×1");
    expect(
      isRebuiltOutputCorrect(
        tokens,
        tokens.map((_, i) => i),
        output,
      ),
    ).toBe(true);
    expect(isRebuiltOutputCorrect(tokens, tokens.map((_, i) => i).reverse(), output)).toBe(false);
  });

  it("offers no free check when the output has only one distinguishable piece", () => {
    expect(canRebuildOutput(outputPieces("3"))).toBe(false);
    expect(canRebuildOutput(outputPieces("22"))).toBe(false);
    expect(canRebuildOutput(outputPieces("true"))).toBe(true);
    const onResult = vi.fn();
    render(<StudioActivity mode="outputrebuild" concept={concept} onResult={onResult} />);
    expect(screen.getByText(/no order to rebuild/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Check output" })).toBeNull();
    expect(onResult).not.toHaveBeenCalled();
  });

  it("keeps a revealed relay round from awarding checked credit", () => {
    const onResult = vi.fn();
    render(<StudioActivity mode="quizdebugrelay" concept={concept} onResult={onResult} />);
    fireEvent.click(screen.getByRole("button", { name: "Reveal round" }));
    fireEvent.click(screen.getByRole("button", { name: "Next round" }));
    fireEvent.click(screen.getByRole("radio", { name: "Reassignment" }));
    fireEvent.click(screen.getByRole("button", { name: "Check round" }));
    expect(screen.getByRole("button", { name: "Check round" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next round" }));
    expect(onResult).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Record relay result" }));
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith("revisit");
  });

  it("persists a staged draft and locks self-assessment after recording", () => {
    const onDraftChange = vi.fn();
    const onResult = vi.fn();
    const first = render(
      <StudioActivity
        mode="requirements"
        concept={concept}
        onResult={onResult}
        onDraftChange={onDraftChange}
      />,
    );
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Who is the user?" } });
    const saved = onDraftChange.mock.lastCall?.[0];
    expect(JSON.parse(saved.text)).toEqual(["Who is the user?", "", ""]);
    first.unmount();
    render(
      <StudioActivity
        mode="requirements"
        concept={concept}
        onResult={onResult}
        draft={saved}
        onDraftChange={onDraftChange}
      />,
    );
    expect(screen.getByRole("textbox")).toHaveValue("Who is the user?");
    fireEvent.click(screen.getByRole("button", { name: "2. Assume" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Assume one learner." } });
    fireEvent.click(screen.getByRole("button", { name: "3. Accept" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "It prints once." } });
    fireEvent.click(screen.getByRole("button", { name: "Review my work" }));
    fireEvent.click(screen.getByRole("button", { name: "Record my self-assessment" }));
    expect(onResult).toHaveBeenCalledWith("revisit");
    expect(screen.getByRole("button", { name: "Record my self-assessment" })).toBeDisabled();
    screen.getAllByRole("checkbox").forEach((checkbox) => expect(checkbox).toBeDisabled());
  });

  it("keeps spoken rehearsal local and self-assessed", () => {
    const onResult = vi.fn();
    render(<StudioActivity mode="spokenrehearsal" concept={concept} onResult={onResult} />);
    expect(screen.getByText(/No microphone is used/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start rehearsal timer" }));
    fireEvent.click(screen.getByRole("button", { name: "I finished speaking" }));
    fireEvent.click(screen.getByRole("button", { name: "Record my self-assessment" }));
    expect(onResult).toHaveBeenCalledWith("revisit");
  });

  it("round-trips a full staged draft containing escaping characters", () => {
    const onDraftChange = vi.fn();
    const response = '\\"\n'.repeat(400);
    const first = render(
      <StudioActivity
        mode="contracts"
        concept={concept}
        onResult={vi.fn()}
        onDraftChange={onDraftChange}
      />,
    );
    for (const index of [1, 2, 3]) {
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${index}\\.`) }));
      fireEvent.change(screen.getByRole("textbox"), { target: { value: response } });
    }
    const saved = onDraftChange.mock.lastCall?.[0];
    expect(saved.text.length).toBeLessThanOrEqual(10000);
    expect(JSON.parse(saved.text)).toEqual([response, response, response]);
    first.unmount();
    render(<StudioActivity mode="contracts" concept={concept} onResult={vi.fn()} draft={saved} />);
    for (const index of [1, 2, 3]) {
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${index}\\.`) }));
      expect(screen.getByRole("textbox")).toHaveValue(response);
    }
  });

  it("requires a prediction for a one-line code spotlight and saves it", () => {
    const onDraftChange = vi.fn();
    const oneLine = { ...concept, code: "console.log(3);" };
    render(
      <StudioActivity
        mode="codespotlight"
        concept={oneLine}
        onResult={vi.fn()}
        onDraftChange={onDraftChange}
      />,
    );
    expect(screen.getByRole("button", { name: "Reveal next line" })).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "It prints three." } });
    fireEvent.click(screen.getByRole("button", { name: "Reveal next line" }));
    expect(onDraftChange.mock.lastCall?.[0].text).toBe('["It prints three."]');
    expect(screen.getByRole("button", { name: "Compare predictions with output" })).toBeEnabled();
  });
});
