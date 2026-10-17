import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { FlashcardDeck } from "@/components/studio/FlashcardDeck";
import { EMPTY_STUDIO, STUDIO_STORAGE_KEY } from "@/lib/studio/data";
import { resetStudioCache } from "@/lib/studio/store";

const card = {
  id: "one-card",
  title: "One card",
  track: "one",
  level: "beginner" as const,
  summary: "A card",
  tags: [],
  code: "console.log(1);",
  output: "1",
  recall: { prompt: "What happens?", answer: "One is printed." },
  bug: {
    code: "console.log(2);",
    prompt: "Why two?",
    options: ["A", "B"],
    answer: 0,
    explanation: "It prints the literal two.",
  },
};
const tracks = [{ id: "one", title: "One topic" }];
describe("flashcard decks", () => {
  beforeEach(() => {
    localStorage.clear();
    resetStudioCache();
  });
  it("moves focus to the card so reveal and assessment shortcuts work after starting", () => {
    render(<FlashcardDeck concepts={[card]} tracks={tracks} />);
    fireEvent.click(screen.getByRole("button", { name: "Start deck" }));
    expect(screen.getByRole("heading", { name: "One card" })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { code: "Space", key: " " });
    expect(screen.getByRole("button", { name: "Recalled it (2)" })).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement!, { key: "2" });
    expect(screen.getByRole("heading", { name: "Deck complete" })).toBeInTheDocument();
  });
  it("repeats an Again card once and records self-assessments only after reveal", () => {
    render(<FlashcardDeck concepts={[card]} tracks={tracks} />);
    fireEvent.click(screen.getByRole("button", { name: "Start deck" }));
    expect(screen.queryByRole("button", { name: "Recalled it (2)" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reveal answer" }));
    fireEvent.click(screen.getByRole("button", { name: "Need another look (1)" }));
    expect(screen.getByRole("status")).toHaveTextContent("Card 2 of 2 · Second look");
    fireEvent.click(screen.getByRole("button", { name: "Reveal answer" }));
    fireEvent.click(screen.getByRole("button", { name: "Need another look (1)" }));
    expect(screen.getByRole("heading", { name: "Deck complete" })).toBeInTheDocument();
    const data = JSON.parse(localStorage.getItem(STUDIO_STORAGE_KEY)!);
    expect(data.attempts.map((a: { outcome: string }) => a.outcome)).toEqual([
      "revisit",
      "revisit",
    ]);
  });
  it("records recalled output as self-assessed recall, never checked prediction accuracy", () => {
    render(<FlashcardDeck concepts={[card]} tracks={tracks} />);
    fireEvent.change(screen.getByRole("combobox", { name: "Card style" }), {
      target: { value: "predict" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Start deck" }));
    expect(screen.getByText("console.log(1);")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reveal answer" }));
    fireEvent.click(screen.getByRole("button", { name: "Recalled it (2)" }));
    expect(JSON.parse(localStorage.getItem(STUDIO_STORAGE_KEY)!).attempts[0]).toMatchObject({
      modeId: "recall",
      outcome: "completed",
    });
  });
  it("does not start a deck with no matching bookmarks", () => {
    localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(EMPTY_STUDIO));
    render(<FlashcardDeck concepts={[card]} tracks={tracks} />);
    fireEvent.change(screen.getByRole("combobox", { name: "Deck focus" }), {
      target: { value: "bookmarked" },
    });
    expect(screen.getByRole("button", { name: "Start deck" })).toBeDisabled();
  });
});
