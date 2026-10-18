import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConceptPlayer, StudioActivity } from "@/components/studio/ConceptPlayer";
import type { StudioConcept } from "@/lib/studio/types";

const { replace, store } = vi.hoisted(() => ({
  replace: vi.fn(),
  store: {
    ready: true,
    storageError: false,
    data: {
      version: 1,
      bookmarks: [] as string[],
      notes: {} as Record<string, string>,
      collections: [],
      drafts: {},
      attempts: [],
      ratings: {},
      feedback: {},
      preferredMode: "walkthrough",
      lastVisited: null,
    },
    recordAttempt: vi.fn(),
    setNote: vi.fn(),
    setDraft: vi.fn(),
    toggleBookmark: vi.fn(),
    setRating: vi.fn(),
    setFeedback: vi.fn(),
    setPreferredMode: vi.fn(),
    visit: vi.fn(),
  },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/lib/studio/store", () => ({ useStudio: () => store }));

const concept: StudioConcept = {
  id: "sample",
  title: "A stable binding",
  track: "Foundations",
  level: "beginner",
  summary: "Name a value and use it.",
  tags: ["const"],
  lessonHref: "/lessons/first-steps/printing",
  explanation: ["A binding gives a value a name.", "Read the name to use the value."],
  analogy: {
    story: "A label on a box.",
    mapping: ["The label is the binding.", "The contents are the value."],
    boundary: "Objects can still change internally.",
  },
  code: "const value = 3;\nconsole.log(value);",
  output: "3",
  steps: [
    { title: "Bind", detail: "Associate the name with three." },
    { title: "Read", detail: "Look up the value and print it." },
  ],
  question: {
    prompt: "What does this program print?",
    options: ["3", "value"],
    answer: 0,
    explanation: "The identifier resolves to the number.",
  },
  bug: {
    code: "const value = 3;\nvalue = 4;",
    prompt: "Why does reassignment fail?",
    options: ["The binding is constant.", "Numbers cannot change."],
    answer: 0,
    explanation: "Use let if the binding needs reassignment.",
  },
  recall: {
    prompt: "When should you choose const?",
    answer: "When you do not reassign the binding.",
  },
  teach: {
    prompt: "Explain a binding to a friend.",
    rubric: ["Names a value.", "Mentions reassignment."],
  },
  interview: {
    prompt: "Explain const and let.",
    rubric: ["Distinguishes reassignment.", "Gives an example."],
    followUp: "Can a const object be mutated?",
  },
  compare: {
    title: "Binding choices",
    code: "let value = 3;\nconsole.log(value);",
    explanation: "Both print three; only let permits reassignment.",
  },
  build: {
    title: "Named greeting",
    brief: "Store a greeting and print it.",
    checklist: ["Declare the greeting.", "Print the greeting."],
    extension: "Add a second greeting.",
  },
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("checked studio activities", () => {
  it("checks missing code tokens, supports correction, and keeps reveal uncredited", async () => {
    const onResult = vi.fn();
    const user = userEvent.setup();
    const { unmount } = render(
      <StudioActivity mode="cloze" concept={concept} onResult={onResult} />,
    );
    const slots = screen.getAllByRole("textbox", { name: /Missing code token/ });
    slots[0].focus();
    await user.keyboard("wrong{Tab}");
    expect(slots[1]).toHaveFocus();
    fireEvent.change(slots[1], { target: { value: "value" } });
    fireEvent.click(screen.getByRole("button", { name: "Check missing tokens" }));
    expect(onResult).toHaveBeenLastCalledWith("incorrect");
    expect(screen.getByRole("status")).toHaveTextContent("Some tokens differ");
    fireEvent.change(slots[0], { target: { value: "const" } });
    fireEvent.click(screen.getByRole("button", { name: "Check missing tokens" }));
    expect(onResult).toHaveBeenLastCalledWith("correct");
    expect(screen.getByRole("button", { name: "Check missing tokens" })).toBeDisabled();
    unmount();

    onResult.mockClear();
    render(<StudioActivity mode="cloze" concept={concept} onResult={onResult} />);
    fireEvent.click(screen.getByRole("button", { name: "Reveal reference" }));
    expect(screen.getByLabelText("Reference answer").textContent).toBe(concept.code);
    expect(onResult).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Check missing tokens" })).toBeDisabled();
  });

  it("checks predictions, allows correction, and normalizes surrounding whitespace", () => {
    const onResult = vi.fn();
    render(<StudioActivity mode="predict" concept={concept} onResult={onResult} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: "Check prediction" }));
    expect(onResult).toHaveBeenLastCalledWith("incorrect");
    expect(screen.getByRole("status")).toHaveTextContent("Not quite");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: " 3\n" } });
    fireEvent.click(screen.getByRole("button", { name: "Check prediction" }));
    expect(onResult).toHaveBeenLastCalledWith("correct");
    expect(screen.getByRole("button", { name: "Check prediction" })).toBeDisabled();
  });

  it("reveals output without reporting a correct attempt", () => {
    const onResult = vi.fn();
    render(<StudioActivity mode="predict" concept={concept} onResult={onResult} />);
    fireEvent.click(screen.getByRole("button", { name: "Reveal answer" }));
    expect(screen.getByText("Expected output")).toBeInTheDocument();
    expect(onResult).not.toHaveBeenCalled();
  });

  it("requires a quiz choice and explains an incorrect answer", () => {
    const onResult = vi.fn();
    render(<StudioActivity mode="quiz" concept={concept} onResult={onResult} />);
    expect(screen.getByRole("button", { name: "Check answer" })).toBeDisabled();
    fireEvent.click(screen.getByRole("radio", { name: "value" }));
    fireEvent.click(screen.getByRole("button", { name: "Check answer" }));
    expect(onResult).toHaveBeenCalledWith("incorrect");
    expect(screen.getByRole("status")).toHaveTextContent(concept.question.explanation);
  });

  it("checks the debugging diagnosis and displays the repair", () => {
    const onResult = vi.fn();
    render(<StudioActivity mode="debug" concept={concept} onResult={onResult} />);
    expect(screen.getByLabelText("Investigate this code")).toHaveTextContent("value = 4");
    fireEvent.click(screen.getByRole("radio", { name: "The binding is constant." }));
    fireEvent.click(screen.getByRole("button", { name: "Check answer" }));
    expect(onResult).toHaveBeenCalledWith("correct");
    expect(screen.getByRole("status")).toHaveTextContent(concept.bug.explanation);
  });

  it("lets a keyboard user reconstruct the reference and records the match", async () => {
    const onResult = vi.fn();
    const user = userEvent.setup();
    render(<StudioActivity mode="order" concept={concept} onResult={onResult} />);
    fireEvent.click(screen.getByRole("button", { name: "Check reconstruction" }));
    expect(onResult).toHaveBeenLastCalledWith("incorrect");
    screen.getByRole("button", { name: "Move line 1 down" }).focus();
    await user.keyboard("{Enter}");
    fireEvent.click(screen.getByRole("button", { name: "Check reconstruction" }));
    expect(onResult).toHaveBeenLastCalledWith("correct");
    expect(screen.getByText(/Matched. You reconstructed/)).toBeInTheDocument();
  });

  it("splits a one-line example into statements so reconstruction does not start solved", () => {
    const onResult = vi.fn();
    const oneLine = { ...concept, code: "const value = 3; console.log(value);" };
    render(<StudioActivity mode="order" concept={oneLine} onResult={onResult} />);
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      expect.stringContaining("console.log(value);"),
      expect.stringContaining("const value = 3;"),
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Check reconstruction" }));
    expect(onResult).toHaveBeenLastCalledWith("incorrect");
  });

  it("offers no free check for a single-statement example", () => {
    const onResult = vi.fn();
    render(
      <StudioActivity
        mode="order"
        concept={{ ...concept, code: "console.log((2 + 3) * 4);" }}
        onResult={onResult}
      />,
    );
    expect(screen.getByText(/single statement, so there is nothing to reorder/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Check reconstruction" })).toBeNull();
    expect(onResult).not.toHaveBeenCalled();
  });
});

describe("self-assessed studio activities", () => {
  it("stages prediction, reasoning, and edge-case prompts before Socratic review", () => {
    const onResult = vi.fn();
    render(<StudioActivity mode="socratic" concept={concept} onResult={onResult} />);
    const next = screen.getByRole("button", { name: "Next question" });
    expect(next).toBeDisabled();
    const draft = screen.getByRole("textbox", { name: "Your running explanation" });
    fireEvent.change(draft, { target: { value: "It prints the number three." } });
    fireEvent.click(next);
    // The first step is quoted with its case kept (learner-UI test pass).
    expect(screen.getByText(/why does the step “Bind” matter/)).toBeInTheDocument();
    expect(next).toBeEnabled();
    fireEvent.change(draft, {
      target: { value: "It prints the number three. The binding stores three and log reads it." },
    });
    fireEvent.click(next);
    expect(screen.getByText(/small change or edge case/i)).toBeInTheDocument();
    fireEvent.change(draft, {
      target: {
        value:
          "It prints the number three. The binding stores three and log reads it. Using four would print four.",
      },
    });
    expect(screen.getByText("Review your three answers")).toBeInTheDocument();
    expect(onResult).not.toHaveBeenCalled();
    screen.getAllByRole("checkbox").forEach((box) => fireEvent.click(box));
    fireEvent.click(screen.getByRole("button", { name: "Record my self-assessment" }));
    expect(onResult).toHaveBeenCalledWith("completed");
  });

  it("lets a returning learner review their saved Socratic answers without adding filler", () => {
    const text = "It prints three. The binding holds three. Using four would print four.";
    render(
      <StudioActivity
        mode="socratic"
        concept={concept}
        onResult={vi.fn()}
        draft={{ text, checks: [0, 1, 2] }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Next question" }));
    fireEvent.click(screen.getByRole("button", { name: "Next question" }));
    expect(screen.getByText("Review your three answers")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Your running explanation" })).toHaveValue(text);
    expect(screen.getAllByRole("checkbox").every((box) => (box as HTMLInputElement).checked)).toBe(
      true,
    );
  });

  it("clears a visible writing draft when it is removed from external storage", () => {
    const { rerender } = render(
      <StudioActivity
        mode="transfer"
        concept={concept}
        onResult={vi.fn()}
        draft={{ text: "A saved transfer plan", checks: [] }}
      />,
    );
    expect(screen.getByRole("textbox")).toHaveValue("A saved transfer plan");
    rerender(<StudioActivity mode="transfer" concept={concept} onResult={vi.fn()} />);
    expect(screen.getByRole("textbox")).toHaveValue("");
  });

  it("makes concept mapping an explained, self-assessed activity", () => {
    const onResult = vi.fn();
    render(<StudioActivity mode="connections" concept={concept} onResult={onResult} />);
    const inspect = screen.getByRole("button", { name: "Inspect the reference mapping" });
    expect(inspect).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox"), {
      target: {
        value:
          "The label maps to value, while contents map to three. The metaphor misses mutation.",
      },
    });
    fireEvent.click(inspect);
    expect(screen.getByText(/Objects can still change internally/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Record my self-assessment" }));
    expect(onResult).toHaveBeenCalledWith("revisit");
  });

  it("requires a written transfer plan and tests before self-review", () => {
    const onResult = vi.fn();
    render(<StudioActivity mode="transfer" concept={concept} onResult={onResult} />);
    expect(screen.getByText(concept.build.extension)).toBeInTheDocument();
    const review = screen.getByRole("button", { name: "Review the transfer plan" });
    expect(review).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox"), {
      target: {
        value:
          "Add a second greeting; input 'Hi' and 'Bye' prints both. Empty string prints an empty line.",
      },
    });
    fireEvent.click(review);
    expect(screen.getByText(concept.build.checklist[0])).toBeInTheDocument();
    screen.getAllByRole("checkbox").forEach((box) => fireEvent.click(box));
    fireEvent.click(screen.getByRole("button", { name: "Record my self-assessment" }));
    expect(onResult).toHaveBeenCalledWith("completed");
  });

  it("walks through ideas before recording study completion", () => {
    const onResult = vi.fn();
    render(<StudioActivity mode="walkthrough" concept={concept} onResult={onResult} />);
    expect(screen.queryByRole("button", { name: "Mark as studied" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next idea" }));
    expect(screen.getByText(concept.explanation[1])).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mark as studied" }));
    expect(onResult).toHaveBeenCalledWith("completed");
  });

  it("reveals an analogy's mapping and its limits", () => {
    render(<StudioActivity mode="analogy" concept={concept} onResult={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Connect it to the code" }));
    expect(screen.getByText(concept.analogy.mapping[0])).toBeInTheDocument();
    expect(screen.getByText(concept.analogy.boundary)).toBeInTheDocument();
  });

  it("lets visual learners inspect individual sequence steps", () => {
    render(<StudioActivity mode="visual" concept={concept} onResult={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Step 2: Read" }));
    expect(screen.getByText(concept.steps[1].detail)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mark as studied" })).toBeInTheDocument();
  });

  it("records recall as a self-assessment, even for a confident learner", () => {
    const onResult = vi.fn();
    render(<StudioActivity mode="recall" concept={concept} onResult={onResult} />);
    fireEvent.click(screen.getByRole("button", { name: "Reveal the answer" }));
    expect(onResult).not.toHaveBeenCalled();
    // The used reveal button goes away, leaving the self-assessment as the only actions.
    expect(screen.queryByRole("button", { name: "Reveal the answer" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Recalled it" }));
    expect(onResult).toHaveBeenCalledWith("completed");
    expect(screen.getByRole("status")).toHaveTextContent("Self-assessment recorded");
  });

  it.each(["Need another look", "Almost there"])(
    "preserves a recall review request: %s",
    (grade) => {
      const onResult = vi.fn();
      render(<StudioActivity mode="recall" concept={concept} onResult={onResult} />);
      fireEvent.click(screen.getByRole("button", { name: "Reveal the answer" }));
      fireEvent.click(screen.getByRole("button", { name: grade }));
      expect(onResult).toHaveBeenCalledWith("revisit");
    },
  );

  it.each(["teach", "interview"] as const)(
    "requires a %s draft and offers a rubric without automatic scoring",
    (mode) => {
      const onResult = vi.fn();
      render(<StudioActivity mode={mode} concept={concept} onResult={onResult} />);
      expect(screen.getByRole("button", { name: "Review against the checklist" })).toBeDisabled();
      fireEvent.change(screen.getByRole("textbox"), {
        target: { value: "A binding names a value." },
      });
      fireEvent.click(screen.getByRole("button", { name: "Review against the checklist" }));
      fireEvent.click(screen.getAllByRole("checkbox")[0]);
      expect(screen.getByText(/1 of 2 ideas covered/)).toBeInTheDocument();
      if (mode === "interview")
        expect(screen.getByText(concept.interview.followUp)).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Record my self-assessment" }));
      expect(onResult).toHaveBeenCalledWith("completed");
    },
  );

  it("asks learners to compare approaches before showing the explanation", () => {
    render(<StudioActivity mode="compare" concept={concept} onResult={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Compare with the explanation" })).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "One allows reassignment." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Compare with the explanation" }));
    expect(screen.getByText(concept.compare.explanation)).toBeInTheDocument();
  });

  it("requires all build criteria and opens the playground alongside the brief", () => {
    const onResult = vi.fn();
    render(<StudioActivity mode="build" concept={concept} onResult={onResult} />);
    expect(screen.getByRole("link", { name: /Open playground/ })).toHaveAttribute(
      "target",
      "_blank",
    );
    expect(
      screen.queryByRole("button", { name: "Record my completed build" }),
    ).not.toBeInTheDocument();
    screen.getAllByRole("checkbox").forEach((checkbox) => fireEvent.click(checkbox));
    fireEvent.click(screen.getByRole("button", { name: "Record my completed build" }));
    expect(onResult).toHaveBeenCalledWith("completed");
  });
});

describe("expanded studio activities", () => {
  it("uses a stable, concept-specific shuffle for authored steps", () => {
    const longer = {
      ...concept,
      steps: [
        ...concept.steps,
        { title: "Third", detail: "A third effect." },
        { title: "Fourth", detail: "A fourth effect." },
      ],
    };
    const optionDetails = () =>
      Array.from(screen.getAllByRole("combobox")[0].querySelectorAll("option"))
        .slice(1)
        .map((option) => option.textContent);
    const first = render(<StudioActivity mode="stepmatch" concept={longer} onResult={vi.fn()} />);
    const initial = optionDetails();
    expect(initial).not.toEqual(longer.steps.map((step) => step.detail));
    expect(initial).not.toEqual(longer.steps.map((step) => step.detail).reverse());
    first.unmount();
    const second = render(<StudioActivity mode="stepmatch" concept={longer} onResult={vi.fn()} />);
    expect(optionDetails()).toEqual(initial);
    second.unmount();
    render(
      <StudioActivity mode="stepmatch" concept={{ ...longer, id: "another" }} onResult={vi.fn()} />,
    );
    expect(optionDetails()).not.toEqual(initial);
  });

  it("checks step matching, allows correction, and does not credit a reveal", () => {
    const onResult = vi.fn();
    const { unmount } = render(
      <StudioActivity mode="stepmatch" concept={concept} onResult={onResult} />,
    );
    const selects = screen.getAllByRole("combobox");
    fireEvent.change(selects[0], { target: { value: "1" } });
    fireEvent.change(selects[1], { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Check matches" }));
    expect(onResult).toHaveBeenLastCalledWith("incorrect");
    fireEvent.change(selects[0], { target: { value: "0" } });
    fireEvent.change(selects[1], { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Check matches" }));
    expect(onResult).toHaveBeenLastCalledWith("correct");
    unmount();
    onResult.mockClear();
    render(<StudioActivity mode="stepmatch" concept={concept} onResult={onResult} />);
    fireEvent.click(screen.getByRole("button", { name: "Reveal step mapping" }));
    expect(onResult).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Check matches" })).toBeDisabled();
  });

  it("checks reasoning order with keyboard-accessible move controls", () => {
    const onResult = vi.fn();
    render(<StudioActivity mode="reasonorder" concept={concept} onResult={onResult} />);
    fireEvent.click(screen.getByRole("button", { name: "Check reasoning order" }));
    expect(onResult).toHaveBeenLastCalledWith("incorrect");
    fireEvent.click(screen.getByRole("button", { name: "Move reasoning step 2 up" }));
    fireEvent.click(screen.getByRole("button", { name: "Check reasoning order" }));
    expect(onResult).toHaveBeenLastCalledWith("correct");
  });

  it("keeps original code line numbers when blank lines are hidden for annotation", () => {
    render(
      <StudioActivity
        mode="annotate"
        concept={{ ...concept, code: "\nconst x = 1;\n\nconsole.log(x);" }}
        onResult={vi.fn()}
      />,
    );
    expect(screen.getByRole("radio", { name: "2. const x = 1;" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "4. console.log(x);" })).toBeInTheDocument();
  });

  it("resumes a closed-book draft and locks its recorded self-assessment", async () => {
    const onDraftChange = vi.fn();
    const onResult = vi.fn();
    const { unmount } = render(
      <StudioActivity
        mode="summary"
        concept={concept}
        onResult={onResult}
        onDraftChange={onDraftChange}
      />,
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Your closed-book summary" }), {
      target: { value: "A binding gives a value a name." },
    });
    expect(onDraftChange).toHaveBeenLastCalledWith({
      text: "A binding gives a value a name.",
      checks: [],
    });
    unmount();
    render(
      <StudioActivity
        mode="summary"
        concept={concept}
        onResult={onResult}
        draft={onDraftChange.mock.lastCall?.[0]}
      />,
    );
    expect(screen.getByRole("textbox", { name: "Your closed-book summary" })).toHaveValue(
      "A binding gives a value a name.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Compare with source" }));
    expect(onResult).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Record my self-assessment" }));
    expect(onResult).toHaveBeenCalledWith("revisit");
    expect(screen.getByText("Marked for another look.")).toBeInTheDocument();
    screen.getAllByRole("checkbox").forEach((checkbox) => expect(checkbox).toBeDisabled());
    expect(screen.getByRole("button", { name: "Record my self-assessment" })).toBeDisabled();
    await userEvent.setup().click(screen.getAllByRole("checkbox")[0]);
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Marked for another look.")).toBeInTheDocument();
  });

  it.each(["annotate", "counterexample", "testcase", "debugjournal", "decision"] as const)(
    "provides a saved written scaffold for %s",
    (mode) => {
      const onDraftChange = vi.fn();
      render(
        <StudioActivity
          mode={mode}
          concept={concept}
          onResult={vi.fn()}
          onDraftChange={onDraftChange}
        />,
      );
      const field = screen.getByRole("textbox");
      fireEvent.change(field, { target: { value: "My reasoned response" } });
      expect(onDraftChange).toHaveBeenLastCalledWith({ text: "My reasoned response", checks: [] });
    },
  );
});

describe("studio session shell", () => {
  it("keeps embedded mode changes in the session and clears transient answers", () => {
    render(<ConceptPlayer concept={concept} initialMode="predict" embedded />);
    fireEvent.change(screen.getByRole("textbox", { name: /What appears/ }), {
      target: { value: "wrong" },
    });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "quiz" } });
    expect(screen.getByRole("heading", { name: "Concept check" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "predict" } });
    expect(screen.getByRole("textbox", { name: /What appears/ })).toHaveValue("");
    expect(replace).not.toHaveBeenCalled();
  });

  it("reports embedded outcomes and modes to the session without adding a second page heading", () => {
    const onModeChange = vi.fn();
    const onActivityResult = vi.fn();
    render(
      <ConceptPlayer
        concept={concept}
        initialMode="quiz"
        embedded
        onModeChange={onModeChange}
        onActivityResult={onActivityResult}
      />,
    );
    expect(screen.getByRole("heading", { name: concept.title })).toHaveProperty("tagName", "H2");
    fireEvent.click(screen.getByRole("radio", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: "Check answer" }));
    expect(onActivityResult).toHaveBeenCalledWith("quiz", "correct");
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "recall" } });
    expect(onModeChange).toHaveBeenCalledWith("recall");
  });

  it("updates the standalone URL and records mode preferences", () => {
    render(<ConceptPlayer concept={concept} />);
    // Learner-UI test pass: the rating heading was "How was concept check?" for every title.
    expect(screen.getByRole("heading", { name: "How did “Step by step” go?" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "recall" } });
    expect(replace).toHaveBeenCalledWith("/studio/sample?mode=recall", { scroll: false });
    expect(store.setPreferredMode).toHaveBeenCalledWith("recall");
  });

  it("connects notes, bookmarks, ratings, and feedback to persistence", () => {
    render(<ConceptPlayer concept={concept} />);
    fireEvent.change(screen.getByRole("textbox", { name: /Connections, questions/ }), {
      target: { value: "A useful connection" },
    });
    expect(store.setNote).toHaveBeenCalledWith("sample", "A useful connection");
    fireEvent.click(screen.getByRole("button", { name: /Save concept/ }));
    expect(store.toggleBookmark).toHaveBeenCalledWith("sample");
    fireEvent.click(screen.getByRole("button", { name: "Keep" }));
    expect(store.setRating).toHaveBeenCalledWith("walkthrough", "keep");
    fireEvent.change(screen.getByRole("textbox", { name: /What would make/ }), {
      target: { value: "More examples" },
    });
    expect(store.setFeedback).toHaveBeenCalledWith("walkthrough", "More examples");
  });

  it("saves writing and checklist drafts by concept and mode", () => {
    render(<ConceptPlayer concept={concept} initialMode="transfer" />);
    fireEvent.change(screen.getByRole("textbox", { name: /Plan the change/ }), {
      target: { value: "Plan a changed greeting and test empty input." },
    });
    expect(store.setDraft).toHaveBeenCalledWith("sample", "transfer", {
      text: "Plan a changed greeting and test empty input.",
      checks: [],
    });
    fireEvent.click(screen.getByRole("button", { name: "Review the transfer plan" }));
    fireEvent.click(screen.getAllByRole("checkbox")[0]);
    expect(store.setDraft).toHaveBeenLastCalledWith("sample", "transfer", {
      text: "Plan a changed greeting and test empty input.",
      checks: [0],
    });
  });

  it("resets answers when the concept changes", () => {
    const { rerender } = render(<ConceptPlayer concept={concept} initialMode="predict" />);
    fireEvent.change(screen.getByRole("textbox", { name: /What appears/ }), {
      target: { value: "3" },
    });
    rerender(<ConceptPlayer concept={{ ...concept, id: "second" }} initialMode="predict" />);
    expect(screen.getByRole("textbox", { name: /What appears/ })).toHaveValue("");
  });

  it("keeps the mode selector focused when its route prop updates", () => {
    const { rerender } = render(<ConceptPlayer concept={concept} initialMode="predict" />);
    const selector = screen.getByRole("combobox");
    selector.focus();
    fireEvent.change(selector, { target: { value: "quiz" } });
    rerender(<ConceptPlayer concept={concept} initialMode="quiz" />);
    expect(screen.getByRole("combobox")).toHaveFocus();
    expect(screen.getByRole("heading", { name: "Concept check" })).toBeInTheDocument();
    rerender(<ConceptPlayer concept={concept} initialMode="predict" />);
    expect(screen.getByRole("textbox", { name: /What appears/ })).toHaveValue("");
  });
});
