/**
 * Review follow-ups (agent A): the streak card says what makes a day count, matching the item
 * types lib/progress counts (it used to name only tasks, exercises and review cards).
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { STREAK_ACTIVITIES, StreakCard } from "@/components/dashboard/Widgets";
import { STREAK_ITEM_TYPES } from "@/lib/progress/local";

const WORDS: Record<string, string> = {
  task: "task",
  exercise: "exercise",
  quiz: "quiz answer",
  challenge: "challenge",
  review: "review card",
  lesson: "lesson",
  project: "project",
};

describe("streak copy", () => {
  it("names every item type that counts toward a streak", () => {
    for (const type of STREAK_ITEM_TYPES) {
      expect(WORDS[type], `no wording for ${type}`).toBeDefined();
      expect(STREAK_ACTIVITIES).toContain(WORDS[type]);
    }
  });

  it("shows it on the card before a streak starts", () => {
    render(
      <StreakCard streak={{ current: 0, longest: 0, freezes: 0, activeToday: false } as never} />,
    );
    expect(screen.getByTestId("streak-card")).toHaveTextContent(
      `Finish ${STREAK_ACTIVITIES} to start a streak.`,
    );
  });
});
