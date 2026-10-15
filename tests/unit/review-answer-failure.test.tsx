/**
 * Review pass (agent A): when an answer cannot be stored (IndexedDB failure, or the card left
 * the deck in another tab) the card is already locked, so the session must still offer "Next",
 * say the answer was not saved, and not count XP for it.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ReviewSession, type ReviewCardContent } from "@/components/review/ReviewSession";
import type { Question } from "@/lib/content/schemas";
import type { ReviewCard } from "@/lib/progress/review";

const card: ReviewCard = {
  cardId: "first-steps/printing/q1",
  lessonId: "first-steps/printing",
  kind: "quiz",
  box: 1,
  dueOn: "2026-10-01",
};

vi.mock("@/lib/challenges/today", () => ({ useLocalToday: () => "2026-10-02" }));
vi.mock("@/lib/workspace/use-runner", () => ({ useCheckSandboxes: () => () => null }));
vi.mock("@/lib/progress/review", () => ({
  DEFAULT_SESSION_SIZE: 15,
  getDueCards: async () => [card],
  getAllCards: async () => [card],
  answerCard: async () => {
    throw new Error("review card not found");
  },
}));

const question = {
  id: "q1",
  prompt: "Which prints?",
  multi: false,
  correct: ["a"],
  options: [
    { id: "a", text: "console.log", explanation: "Yes." },
    { id: "b", text: "print", explanation: "No." },
  ],
} as Question;

describe("ReviewSession answer failure", () => {
  it("still moves on, says the answer was not saved, and counts no XP", async () => {
    const user = userEvent.setup();
    const loadCards = async (): Promise<Record<string, ReviewCardContent>> => ({
      [card.cardId]: { kind: "quiz", lessonId: card.lessonId, question, prompt: "Which prints?" },
    });
    render(<ReviewSession loadCards={loadCards} lessons={{}} allowTodayOverride={false} />);
    await user.click(await screen.findByRole("radio", { name: /console\.log/ }));
    await user.click(screen.getByRole("button", { name: "Check answer" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be saved");
    await user.click(screen.getByTestId("next-card"));
    expect(await screen.findByTestId("summary-xp")).toHaveTextContent("+0");
    expect(screen.getByTestId("summary-correct")).toHaveTextContent("1");
  });
});
