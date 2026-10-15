import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { KnowledgeCheck } from "@/components/studio/KnowledgeCheck";
import { EMPTY_STUDIO, STUDIO_STORAGE_KEY } from "@/lib/studio/data";
import { resetStudioCache } from "@/lib/studio/store";
import type { StudioData } from "@/lib/studio/types";

const concepts = Array.from({ length: 6 }, (_, index) => ({
  id: `idea-${index}`,
  title: `Idea ${index}`,
  track: "one",
  level: "beginner" as const,
  summary: "An idea",
  tags: [],
  question: {
    prompt: `Choose the valid rule for idea ${index}`,
    options: ["Valid rule", "Invalid rule"],
    answer: 0,
    explanation: "The valid rule preserves the stated contract.",
  },
}));
const tracks = [{ id: "one", title: "Topic one" }];
function data(): StudioData {
  return JSON.parse(localStorage.getItem(STUDIO_STORAGE_KEY)!);
}

describe("knowledge checks", () => {
  beforeEach(() => {
    localStorage.clear();
    resetStudioCache();
  });
  it("shows the authored code context before accepting a code question answer", () => {
    render(
      <KnowledgeCheck
        concepts={concepts.map((c) => ({
          ...c,
          question: { ...c.question, code: "console.log(2 + 3);" },
        }))}
        tracks={tracks}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Start knowledge check" }));
    expect(screen.getByRole("figure")).toHaveTextContent("console.log(2 + 3);");
    expect(screen.getByRole("button", { name: "Check answer" })).toBeDisabled();
  });
  it("records checked answers once, keeps confidence separate, and offers targeted follow-up", () => {
    render(<KnowledgeCheck concepts={concepts} tracks={tracks} />);
    fireEvent.click(screen.getByRole("button", { name: "Start knowledge check" }));
    expect(screen.getByRole("button", { name: "Check answer" })).toBeDisabled();
    fireEvent.click(screen.getByRole("radio", { name: "Invalid rule" }));
    fireEvent.change(
      screen.getByRole("combobox", { name: "Confidence before checking (optional)" }),
      { target: { value: "3" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Check answer" }));
    expect(data().attempts).toHaveLength(1);
    expect(data().attempts[0]!.outcome).toBe("incorrect");
    expect(Object.values(data().confidence)).toEqual([3]);
    expect(screen.getByRole("radio", { name: "Invalid rule" })).toBeDisabled();
    for (let index = 1; index < 6; index++) {
      fireEvent.click(screen.getByRole("button", { name: "Next question" }));
      expect(screen.getByRole("button", { name: "Check answer" })).toBeDisabled();
      fireEvent.click(screen.getByRole("radio", { name: "Valid rule" }));
      fireEvent.click(screen.getByRole("button", { name: "Check answer" }));
    }
    fireEvent.click(screen.getByRole("button", { name: "See my results" }));
    expect(screen.getByText("5 / 6 correct")).toBeInTheDocument();
    expect(screen.getByText(/1 confident answers need another look/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Study the 1 gaps/ })).toHaveAttribute(
      "href",
      expect.stringContaining(encodeURIComponent(`${data().attempts[0]!.conceptId}:walkthrough`)),
    );
    expect(data().attempts).toHaveLength(6);
  });
  it("keeps completed answers after leaving while a new visit opens the setup", () => {
    const view = render(<KnowledgeCheck concepts={concepts} tracks={tracks} />);
    fireEvent.click(screen.getByRole("button", { name: "Start knowledge check" }));
    fireEvent.click(screen.getByRole("radio", { name: "Valid rule" }));
    fireEvent.click(screen.getByRole("button", { name: "Check answer" }));
    view.unmount();
    resetStudioCache();
    render(<KnowledgeCheck concepts={concepts} tracks={tracks} />);
    expect(
      screen.getByRole("heading", { name: "Set up your knowledge check" }),
    ).toBeInTheDocument();
    expect(data().attempts).toHaveLength(1);
    expect(data().confidence).toEqual({});
  });
  it("handles filters with no questions without starting an empty check", () => {
    localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(EMPTY_STUDIO));
    render(<KnowledgeCheck concepts={concepts} tracks={tracks} />);
    fireEvent.change(screen.getByRole("combobox", { name: "Check level" }), {
      target: { value: "advanced" },
    });
    expect(screen.getByRole("button", { name: "Start knowledge check" })).toBeDisabled();
    expect(screen.getByText(/Choose another topic or level/)).toBeInTheDocument();
  });
});
