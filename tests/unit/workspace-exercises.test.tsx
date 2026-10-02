/**
 * Component tests for the exercise types the sample lesson does not use yet (order, choice) and
 * the hint panel, with fixture exercises. The ordering puzzle is solved with the keyboard only;
 * its checks run in the Node `vm` test sandbox.
 */
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { practiceLesson } from "@/app/dev/exercises/fixture";
import { ChoiceExercise } from "@/components/exercises/ChoiceExercise";
import { OrderExercise } from "@/components/exercises/OrderExercise";
import { HintPanel } from "@/components/workspace/HintPanel";
import type { ExerciseOf } from "@/lib/content/schemas";
import { resetGuestStoreForTests, getCompletion } from "@/lib/progress/local";
import { resetProgressStoreForTests } from "@/lib/progress/store";
import { createVmSandbox } from "../fixtures/sandbox/vm-sandbox";

const exercises = practiceLesson.sections.flatMap((s) =>
  s.kind === "exercise" ? [s.exercise] : [],
);
const order = exercises.find((e) => e.type === "order") as ExerciseOf<"order">;
const choice = exercises.find((e) => e.type === "choice") as ExerciseOf<"choice">;

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetGuestStoreForTests();
  resetProgressStoreForTests();
  // requestAnimationFrame runs focus moves; jsdom has it, keep it synchronous-ish.
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
    cb(0);
    return 0;
  });
});

function lineTexts() {
  return screen.getAllByTestId("order-line").map((el) => el.textContent ?? "");
}

describe("OrderExercise", () => {
  it("is solved with the keyboard: set aside, pick up, move, drop and indent", async () => {
    const user = userEvent.setup();
    const onCompleted = vi.fn();
    render(
      <OrderExercise
        exercise={order}
        itemId="dev/practice/order"
        checkSandbox={createVmSandbox}
        onCompleted={onCompleted}
      />,
    );
    const program = order.accepted[0]!;
    const distractor = order.lines.findIndex((_, i) => !program.includes(i));

    // Set the distractor aside with its button (Enter on a focused button).
    screen.getByRole("button", { name: `Set "${order.lines[distractor]!.trim()}" aside` }).focus();
    await user.keyboard("{Enter}");
    expect(
      within(screen.getByRole("heading", { name: "Set aside" }).parentElement!).getByTestId(
        "order-line",
      ),
    ).toHaveTextContent(order.lines[distractor]!.trim());

    // Move each line into place: Space picks up, arrows move, Space drops.
    for (const [target, line] of program.entries()) {
      const text = order.lines[line]!.trim();
      const current = lineTexts().findIndex((t) => t.endsWith(text));
      if (current === target) continue;
      const button = screen
        .getAllByTestId("order-line")
        .find((el) => el.textContent?.endsWith(text))!;
      button.focus();
      await user.keyboard(" ");
      expect(button).toHaveAttribute("aria-pressed", "true");
      const key = current > target ? "{ArrowUp}" : "{ArrowDown}";
      await user.keyboard(key.repeat(Math.abs(current - target)));
      await user.keyboard(" ");
      expect(screen.getByText(/^Dropped/)).toBeInTheDocument();
    }
    program.forEach((line, i) => expect(lineTexts()[i]).toContain(order.lines[line]!.trim()));

    // Indent the body line: pick up, Tab, drop.
    const body = program.find((line) => order.lines[line]!.startsWith(" "))!;
    const bodyButton = screen
      .getAllByTestId("order-line")
      .find((el) => el.textContent?.endsWith(order.lines[body]!.trim()))!;
    bodyButton.focus();
    await user.keyboard(" ");
    await user.keyboard("{Tab}");
    await user.keyboard(" ");
    expect(bodyButton).toHaveTextContent("indent 1");

    screen.getByRole("button", { name: "Check" }).focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByTestId("exercise-complete")).toBeInTheDocument(), {
      timeout: 10_000,
    });
    expect(onCompleted).toHaveBeenCalled();
    expect(await getCompletion("exercise", "dev/practice/order")).toMatchObject({ xp: 10 });
  });

  it("explains a wrong order without giving it away", async () => {
    const user = userEvent.setup();
    render(
      <OrderExercise
        exercise={order}
        itemId="dev/practice/order-2"
        checkSandbox={createVmSandbox}
        onCompleted={() => {}}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Check" }));
    await waitFor(() => expect(screen.getByTestId("first-failure")).toHaveTextContent(/Found:/));
    expect(screen.queryByTestId("exercise-complete")).toBeNull();
  });
});

describe("ChoiceExercise", () => {
  it("explains a wrong pick, then passes with the exact set, by keyboard", async () => {
    const user = userEvent.setup();
    const onCompleted = vi.fn();
    render(
      <ChoiceExercise
        exercise={choice}
        itemId="dev/practice/choice"
        checkSandbox={createVmSandbox}
        onCompleted={onCompleted}
        questionPrompt={<p>{choice.question.prompt}</p>}
      />,
    );
    const wrong = choice.question.options.find((o) => !choice.question.correct.includes(o.id))!;
    const box = (text: string) => screen.getByRole("checkbox", { name: text.replace(/`/g, "") });
    box(wrong.text).focus();
    await user.keyboard(" ");
    screen.getByRole("button", { name: "Check answer" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByText(wrong.explanation)).toBeInTheDocument();
    expect(screen.getByText(/Not quite/)).toBeInTheDocument();

    box(wrong.text).focus();
    await user.keyboard(" ");
    for (const id of choice.question.correct) {
      box(choice.question.options.find((o) => o.id === id)!.text).focus();
      await user.keyboard(" ");
    }
    screen.getByRole("button", { name: "Check answer" }).focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByTestId("exercise-complete")).toBeInTheDocument());
    expect(onCompleted).toHaveBeenCalled();
    // Every option explains itself once answered.
    expect(screen.getAllByTestId("option-explanation")).toHaveLength(
      choice.question.options.length,
    );
  });
});

describe("HintPanel", () => {
  it("reveals hints one at a time, grows prominent after three failures, and confirms the solution", async () => {
    const user = userEvent.setup();
    const onShowSolution = vi.fn();
    const { rerender } = render(
      <HintPanel
        hints={["First nudge.", "See [argument](/reference/argument).", "move(__);"]}
        failedAttempts={0}
        solutionShown={false}
        onShowSolution={onShowSolution}
        resetKey="a"
      />,
    );
    expect(screen.queryAllByTestId("hint")).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: /Show a hint/ }));
    expect(screen.getAllByTestId("hint")).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: /Show the next hint/ }));
    expect(screen.getByRole("link", { name: "argument" })).toHaveAttribute(
      "href",
      "/reference/argument",
    );
    expect(screen.getByRole("button", { name: /Show the next hint/ })).toHaveAttribute(
      "data-prominent",
      "false",
    );
    rerender(
      <HintPanel
        hints={["First nudge.", "See [argument](/reference/argument).", "move(__);"]}
        failedAttempts={3}
        solutionShown={false}
        onShowSolution={onShowSolution}
        resetKey="a"
      />,
    );
    expect(screen.getByRole("button", { name: /Show the next hint/ })).toHaveAttribute(
      "data-prominent",
      "true",
    );
    expect(screen.getByText(/Stuck\?/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Show the next hint/ }));
    expect(screen.getAllByTestId("hint")[2]!.querySelector("pre")).not.toBeNull();
    expect(screen.queryByRole("button", { name: /hint/ })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Show solution" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent(/half the XP/);
    await act(async () => {
      await user.click(within(dialog).getByRole("button", { name: "Show solution" }));
    });
    expect(onShowSolution).toHaveBeenCalledTimes(1);

    // A different task starts over.
    rerender(
      <HintPanel hints={["x", "y", "z"]} failedAttempts={0} solutionShown={false} resetKey="b" />,
    );
    expect(screen.queryAllByTestId("hint")).toHaveLength(0);
  });
});
