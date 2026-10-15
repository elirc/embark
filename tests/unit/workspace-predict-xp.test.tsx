/**
 * Review pass (agent A): a wrong prediction shows the real output and completes the section with
 * no XP. Coming back (a reload) and typing the output just shown must not earn the XP after all.
 */
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PredictExercise } from "@/components/exercises/PredictExercise";
import type { ExerciseOf } from "@/lib/content/schemas";
import { getCompletion, resetGuestStoreForTests } from "@/lib/progress/local";
import { resetProgressStoreForTests, useProgress } from "@/lib/progress/store";
import { createVmSandbox } from "../fixtures/sandbox/vm-sandbox";

vi.mock("@/lib/workspace/use-runner", () => ({
  usePreviewRunner: () => ({
    state: { status: "idle", console: [], errors: [], result: null, runCount: 0 },
    attachFrame: () => {},
    run: async () => null,
    schedule: async () => null,
    replay: () => {},
    reset: () => {},
  }),
}));
vi.mock("@/lib/settings/use-settings", () => ({ useReducedMotion: () => true }));

const exercise = {
  type: "predict",
  id: "predict-xp",
  prompt: "What does it print?",
  hints: ["One.", "Two.", "Three."],
  mode: "console",
  starter: { "main.js": "console.log(1 + 2);\n" },
  solution: { "main.js": "console.log(1 + 2);\n" },
  answer: "3",
  answerMode: "type",
  checks: [],
} as unknown as ExerciseOf<"predict">;
const itemId = "t/l/predict-xp";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetGuestStoreForTests();
  resetProgressStoreForTests();
});

async function predict(text: string) {
  const user = userEvent.setup();
  const view = render(
    <PredictExercise
      exercise={exercise}
      itemId={itemId}
      checkSandbox={createVmSandbox}
      onCompleted={vi.fn()}
    />,
  );
  await user.type(screen.getByTestId("prediction"), text);
  await user.click(screen.getByRole("button", { name: "Run it" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Run it" })).toBeDisabled());
  return view;
}

describe("PredictExercise XP", () => {
  it("a right prediction after a wrong one (on a later visit) earns nothing", async () => {
    await useProgress.getState().reload();
    const first = await predict("12");
    await waitFor(async () => expect(await getCompletion("exercise", itemId)).toBeDefined());
    expect((await getCompletion("exercise", itemId))!.xp).toBe(0);
    first.unmount();

    // Later visit: the form is open again (practice), but the XP stays forfeited.
    await predict("3");
    await screen.findByText("Your prediction was right.");
    const completion = await getCompletion("exercise", itemId);
    expect(completion!.xp).toBe(0);
    expect(completion!.solutionRevealed).toBe(true);
  });

  it("a right first prediction earns the exercise XP", async () => {
    await useProgress.getState().reload();
    await predict("3");
    await waitFor(async () =>
      expect((await getCompletion("exercise", itemId))?.xp ?? 0).toBeGreaterThan(0),
    );
  });
});
