/**
 * Review pass (agent A): dragging a program line onto the "Set aside" list sets it aside. It
 * used to move the line to the end of the program instead.
 */
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { practiceLesson } from "@/app/dev/exercises/fixture";
import { OrderExercise } from "@/components/exercises/OrderExercise";
import type { ExerciseOf } from "@/lib/content/schemas";
import { resetGuestStoreForTests } from "@/lib/progress/local";
import { resetProgressStoreForTests } from "@/lib/progress/store";
import { createVmSandbox } from "../fixtures/sandbox/vm-sandbox";

const order = practiceLesson.sections
  .flatMap((s) => (s.kind === "exercise" ? [s.exercise] : []))
  .find((e) => e.type === "order") as ExerciseOf<"order">;

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetGuestStoreForTests();
  resetProgressStoreForTests();
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
    cb(0);
    return 0;
  });
});

const dataTransfer = () => ({ setData: () => {}, getData: () => "", effectAllowed: "" });
const setAsideList = () =>
  screen.getByRole("heading", { name: "Set aside" }).parentElement!.querySelector("ul")!;

describe("OrderExercise drag and drop", () => {
  it("drops a program line onto the set-aside list to set it aside", () => {
    render(
      <OrderExercise
        exercise={order}
        itemId="dev/practice/order-drag"
        checkSandbox={createVmSandbox}
        onCompleted={vi.fn()}
      />,
    );
    const program = order.accepted[0]!;
    const distractor = order.lines.findIndex((_, i) => !program.includes(i));
    fireEvent.click(
      screen.getByRole("button", { name: `Set "${order.lines[distractor]!.trim()}" aside` }),
    );
    const before = within(setAsideList()).getAllByTestId("order-line").length;

    const moved = order.lines[program[0]!]!.trim();
    const source = document.querySelector<HTMLElement>(`li[data-line="${program[0]}"]`)!;
    const target = setAsideList().querySelector("li")!;
    fireEvent.dragStart(source, { dataTransfer: dataTransfer() });
    fireEvent.dragOver(target, { dataTransfer: dataTransfer() });
    fireEvent.drop(target, { dataTransfer: dataTransfer() });

    const aside = within(setAsideList()).getAllByTestId("order-line");
    expect(aside).toHaveLength(before + 1);
    expect(aside.some((el) => el.textContent?.endsWith(moved))).toBe(true);
  });
});
