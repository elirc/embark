/**
 * Review pass (agent A): answering a quiz question stores a completion, which remounts the
 * question in its answered state. The learner's own (wrong) choice must stay selected, not be
 * cleared a moment after they press "Check answer".
 */
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QuizView } from "@/components/lessons/QuizView";
import type { Question } from "@/lib/content/schemas";
import { getCompletion, resetGuestStoreForTests } from "@/lib/progress/local";
import { resetProgressStoreForTests, useProgress } from "@/lib/progress/store";

const question = (id: string): Question => ({
  id,
  prompt: `Question ${id}`,
  multi: false,
  correct: ["right"],
  options: [
    { id: "right", text: "Right option", explanation: "Because." },
    { id: "wrong", text: "Wrong option", explanation: "Not this." },
  ],
});

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetGuestStoreForTests();
  resetProgressStoreForTests();
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
    cb(0);
    return 0;
  });
});

describe("QuizView", () => {
  it("keeps the learner's wrong choice selected after answering", async () => {
    await useProgress.getState().load();
    const user = userEvent.setup();
    render(
      <QuizView
        lessonRef="t/l"
        items={[
          { question: question("q1"), prompt: "Question q1" },
          { question: question("q2"), prompt: "Question q2" },
        ]}
        onFinished={vi.fn()}
      />,
    );
    await user.click(screen.getByRole("radio", { name: /Wrong option/ }));
    await user.click(screen.getByRole("button", { name: "Check answer" }));
    await waitFor(async () => expect(await getCompletion("quiz", "t/l/q1")).toBeDefined());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Next question" })).toBeEnabled(),
    );
    expect(screen.getByRole("radio", { name: /Wrong option/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /Right option/ })).not.toBeChecked();
  });
});

describe("QuizView with no questions", () => {
  it("offers the recap instead of crashing", async () => {
    const onFinished = vi.fn();
    render(<QuizView lessonRef="t/empty" items={[]} onFinished={onFinished} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "See your recap" }));
    expect(onFinished).toHaveBeenCalled();
  });
});
