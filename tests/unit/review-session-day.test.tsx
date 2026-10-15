/**
 * Review follow-ups (agent A): a session keeps the day it started on (midnight passing mid-session
 * used to reload the deck and restart it), and due cards whose content is unavailable (a Pro
 * lesson, a rewritten lesson) get their own message instead of "Nothing to review today".
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReviewSession, type ReviewCardContent } from "@/components/review/ReviewSession";
import type { Question } from "@/lib/content/schemas";
import type { ReviewCard } from "@/lib/progress/review";

const mk = (id: string): ReviewCard => ({
  cardId: `first-steps/printing/${id}`,
  lessonId: "first-steps/printing",
  kind: "quiz",
  box: 1,
  dueOn: "2026-10-01",
});
const cardsDue = [mk("q1"), mk("q2")];
const clock = { today: "2026-10-02" };
const answered: string[] = [];
const getDueCards = vi.fn(async () => cardsDue);

vi.mock("@/lib/challenges/today", () => ({ useLocalToday: () => clock.today }));
vi.mock("@/lib/workspace/use-runner", () => ({ useCheckSandboxes: () => () => null }));
vi.mock("@/lib/progress/review", () => ({
  DEFAULT_SESSION_SIZE: 15,
  getDueCards: () => getDueCards(),
  getAllCards: async () => cardsDue,
  answerCard: async (_id: string, _correct: boolean, day: string) => {
    answered.push(day);
  },
}));

const question = (id: string) =>
  ({
    id,
    prompt: "Which prints?",
    multi: false,
    correct: ["a"],
    options: [
      { id: "a", text: "console.log", explanation: "Yes." },
      { id: "b", text: "print", explanation: "No." },
    ],
  }) as Question;

const content = async (): Promise<Record<string, ReviewCardContent>> =>
  Object.fromEntries(
    cardsDue.map((c) => [
      c.cardId,
      { kind: "quiz", lessonId: c.lessonId, question: question(c.cardId), prompt: "Which?" },
    ]),
  );

beforeEach(() => {
  clock.today = "2026-10-02";
  answered.length = 0;
  getDueCards.mockClear();
});

describe("ReviewSession day and blocked cards", () => {
  it("keeps going when the day changes mid-session", async () => {
    const user = userEvent.setup();
    render(<ReviewSession loadCards={content} lessons={{}} allowTodayOverride={false} />);
    await user.click(await screen.findByRole("radio", { name: /console\.log/ }));
    // Midnight passes; the next render reads the new day.
    clock.today = "2026-10-03";
    await user.click(screen.getByRole("button", { name: "Check answer" }));
    await user.click(await screen.findByTestId("next-card"));
    expect(await screen.findByRole("heading", { name: "Card 2 of 2" })).toBeInTheDocument();
    expect(getDueCards).toHaveBeenCalledTimes(1);
    expect(answered).toEqual(["2026-10-02"]);
  });

  it("says when every due card comes from a lesson that cannot be shown", async () => {
    render(<ReviewSession loadCards={async () => ({})} lessons={{}} allowTodayOverride={false} />);
    expect(await screen.findByTestId("review-blocked")).toHaveTextContent("2 cards are due");
    expect(screen.queryByText("Nothing to review today")).toBeNull();
  });
});
