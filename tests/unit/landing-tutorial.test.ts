// @vitest-environment node
/**
 * The landing page's mini tutorial (lib/landing/tutorial.ts): every task passes on its
 * reference solution and fails on its starting code with its own friendly message. Code is
 * really executed (the Node `vm` test sandbox records the pen calls), and a FakeSandbox with
 * canned pen calls pins the feedback wording.
 */
import { describe, expect, it } from "vitest";
import { buildRequest } from "@/lib/checker/request";
import { runTask } from "@/lib/checker/run";
import { CheckSchema } from "@/lib/content/schemas";
import {
  parseTutorialSave,
  TUTORIAL_STARTER,
  TUTORIAL_TASKS,
  tutorialFiles,
  tutorialStartingCode,
} from "@/lib/landing/tutorial";
import { FakeSandbox, pen } from "../fixtures/sandbox/fake-sandbox";
import { createVmSandbox } from "../fixtures/sandbox/vm-sandbox";

const request = (code: string) => buildRequest(tutorialFiles(code), { mode: "canvas" });

describe("landing tutorial tasks", () => {
  it("has three tasks, each with checks, three hints and a solution", () => {
    expect(TUTORIAL_TASKS).toHaveLength(3);
    for (const task of TUTORIAL_TASKS) {
      expect(task.checks.length).toBeGreaterThan(0);
      for (const check of task.checks) {
        expect(check.type).toBe("helperCalls");
        // Written already normalised so the landing page does not need zod at load.
        expect(CheckSchema.parse(check)).toEqual(check);
        expect(check.message.length).toBeGreaterThan(20);
      }
      expect(task.hints).toHaveLength(3);
      expect(task.solution).toContain('from "hoist/pen"');
    }
    expect(new Set(TUTORIAL_TASKS.map((t) => t.id)).size).toBe(3);
  });

  it("starts from code that already draws, and each task starts where the last ended", () => {
    expect(tutorialStartingCode(0)).toBe(TUTORIAL_STARTER);
    expect(tutorialStartingCode(1)).toBe(TUTORIAL_TASKS[0]!.solution);
    expect(tutorialStartingCode(2)).toBe(TUTORIAL_TASKS[1]!.solution);
  });

  TUTORIAL_TASKS.forEach((task, index) => {
    it(`task ${index + 1} (${task.id}) passes on its reference solution`, async () => {
      const result = await runTask(createVmSandbox("canvas"), request(task.solution), task.checks);
      expect(result.firstFailure?.message).toBeUndefined();
      expect(result.pass).toBe(true);
    });

    it(`task ${index + 1} (${task.id}) fails on its starting code with its message`, async () => {
      const result = await runTask(
        createVmSandbox("canvas"),
        request(tutorialStartingCode(index)),
        task.checks,
      );
      expect(result.pass).toBe(false);
      const authored = task.checks[result.firstFailure!.checkIndex]!.message;
      expect(result.firstFailure!.message.startsWith(authored)).toBe(true);
      expect(result.firstFailure!.message).toMatch(/Found:/);
    });

    it(`task ${index + 1} (${task.id}) still passes on every later solution`, async () => {
      for (const later of TUTORIAL_TASKS.slice(index)) {
        const result = await runTask(
          createVmSandbox("canvas"),
          request(later.solution),
          task.checks,
        );
        expect(result.pass).toBe(true);
      }
    });
  });

  it("describes the learner's own calls when a task is not done yet (FakeSandbox)", async () => {
    const box = new FakeSandbox("canvas", () => ({
      helperCalls: [pen("turn", 90), pen("move", 60)],
    }));
    const result = await runTask(box, request(TUTORIAL_STARTER), TUTORIAL_TASKS[0]!.checks);
    expect(result.pass).toBe(false);
    expect(result.firstFailure!.message).toContain("move(60)");

    const square = new FakeSandbox("canvas", () => ({
      helperCalls: [
        pen("turn", 90),
        pen("move", 100),
        pen("turn", 90),
        pen("move", 100),
        pen("turn", 45),
        pen("move", 100),
        pen("turn", 90),
        pen("move", 100),
      ],
    }));
    const notClosed = await runTask(square, request(""), TUTORIAL_TASKS[1]!.checks);
    expect(notClosed.pass).toBe(false);
    expect(notClosed.firstFailure!.message).toMatch(/closed square/);
  });

  it("a wrong colour order (colour after drawing) fails task 3", async () => {
    const code = `${TUTORIAL_TASKS[1]!.solution}color("tomato");\nwidth(6);\n`;
    const result = await runTask(
      createVmSandbox("canvas"),
      request(code),
      TUTORIAL_TASKS[2]!.checks,
    );
    expect(result.pass).toBe(false);
    expect(result.firstFailure!.message).toMatch(/above the lines that draw/);
  });
});

describe("tutorial save", () => {
  it("parses a valid save and rejects malformed ones", () => {
    expect(parseTutorialSave(JSON.stringify({ done: 2, code: "x" }))).toEqual({
      done: 2,
      code: "x",
    });
    expect(parseTutorialSave(null)).toBeNull();
    expect(parseTutorialSave("{")).toBeNull();
    expect(parseTutorialSave(JSON.stringify({ done: 4, code: "x" }))).toBeNull();
    expect(parseTutorialSave(JSON.stringify({ done: 1.5, code: "x" }))).toBeNull();
    expect(parseTutorialSave(JSON.stringify({ done: 1 }))).toBeNull();
    expect(parseTutorialSave(JSON.stringify({ done: 1, code: "x".repeat(20_001) }))).toBeNull();
  });
});
