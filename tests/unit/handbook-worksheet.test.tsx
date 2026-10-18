/**
 * The exercise worksheet's client parts (components/handbook/Worksheet.tsx) and the storage
 * notice (components/handbook/ReadingProgress.tsx): what a keyboard user and a reader whose
 * browser refuses to save meet.
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  WorksheetNotes,
  WorksheetReflections,
  WorksheetRubric,
} from "@/components/handbook/Worksheet";
import { resetHandbookCache } from "@/lib/handbook/progress";

const SLUG = "07-practice/01-bisect-a-regression";

beforeEach(() => {
  localStorage.clear();
  resetHandbookCache();
});

describe("the rubric", () => {
  it("keeps focus in the row when Clear score removes itself", () => {
    render(
      <WorksheetRubric
        slug={SLUG}
        heading={{ id: "self-review-rubric", text: "Self-review rubric" }}
        levels={[
          { score: 0, label: "not yet", heading: "0 — not yet" },
          { score: 1, label: "working", heading: "1 — working" },
          { score: 2, label: "senior", heading: "2 — senior" },
        ]}
        rows={[
          {
            key: "r1",
            criterion: "Bisect",
            cells: [
              { score: 0, content: "Guessed" },
              { score: 1, content: "Bisected" },
              { score: 2, content: "Automated" },
            ],
          },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("radio", { name: /^2 — senior/ }));
    const clear = screen.getByRole("button", { name: /Clear score/ });
    clear.focus();
    fireEvent.click(clear);
    expect(screen.queryByRole("button", { name: /Clear score/ })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: /^0 — not yet/ }));
    expect(screen.getByTestId("rubric-total")).toHaveTextContent("Self-review score: 0 of 2");
  });
});

describe("the storage notice", () => {
  it("is fixed in view when a reflection cannot be saved, and the answer stays", () => {
    vi.useFakeTimers();
    try {
      render(
        <WorksheetReflections
          slug={SLUG}
          heading={{ id: "reflection-questions", text: "Reflection questions" }}
          questions={[{ key: "q1", content: "What did you learn?" }]}
        >
          <WorksheetNotes slug={SLUG} />
        </WorksheetReflections>,
      );
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("full", "QuotaExceededError");
      });
      const answer = screen.getByRole("textbox", { name: "What did you learn?" });
      fireEvent.change(answer, { target: { value: "Bisect early" } });
      act(() => vi.advanceTimersByTime(1000));
      expect(answer).toHaveValue("Bisect early");
      // The notice sits in the notes box, below every answer: it is fixed to the window so the
      // reader sees it while typing at the top.
      const alert = screen.getByRole("alert");
      expect(alert).toHaveTextContent("did not save your latest change");
      expect(alert.className.split(" ")).toContain("fixed");
    } finally {
      vi.useRealTimers();
    }
  });
});
