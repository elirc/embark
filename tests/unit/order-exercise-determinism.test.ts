/**
 * Follow-up: order exercises take the same `seed` and `fakeClock` as the other runnable
 * exercise types, and every check run of the assembled program carries them, so a puzzle built
 * on `setTimeout` (the async track's `robot-steps`) no longer depends on the sandbox's speed.
 */
import { describe, expect, it } from "vitest";
import { exerciseRequest, orderFiles, runExercise } from "@/lib/checker/exercise";
import { ExerciseSchema, OrderExerciseSchema, type ExerciseOf } from "@/lib/content/schemas";
import type { RunRequest } from "@/lib/runner/types";
import lesson from "@/content/tracks/async/lessons/timers-and-callbacks/lesson";
import { FakeSandbox } from "../fixtures/sandbox/fake-sandbox";

const base = {
  type: "order",
  id: "tick",
  prompt: "Order the lines.",
  hints: ["a", "b", "c"],
  lines: ['setTimeout(() => console.log("b"), 100);', 'console.log("a");'],
  accepted: [[0, 1]],
  checks: [{ type: "output", mode: "equals", expected: "a\nb", message: "Print a, then b." }],
};

const order = (input: object) => {
  const parsed = ExerciseSchema.parse({ ...base, ...input });
  if (parsed.type !== "order") throw new Error("not order");
  return parsed;
};

describe("order exercise schema: seed and fakeClock", () => {
  it("accepts both, optional, with the code exercise's defaults (none)", () => {
    const plain = order({});
    expect(plain.seed).toBeUndefined();
    expect(plain.fakeClock).toBeUndefined();
    const set = order({ seed: 42, fakeClock: true });
    expect(set.seed).toBe(42);
    expect(set.fakeClock).toBe(true);
  });

  it("rejects the same bad values the code exercise rejects", () => {
    expect(OrderExerciseSchema.safeParse({ ...base, seed: 1.5 }).success).toBe(false);
    expect(OrderExerciseSchema.safeParse({ ...base, fakeClock: "yes" }).success).toBe(false);
    const code = {
      type: "code",
      id: "c",
      prompt: "p",
      hints: ["a", "b", "c"],
      mode: "console",
      starter: { "main.js": "" },
      solution: { "main.js": "" },
      checks: base.checks,
    };
    expect(ExerciseSchema.safeParse({ ...code, seed: 1.5 }).success).toBe(false);
    expect(ExerciseSchema.safeParse({ ...code, fakeClock: "yes" }).success).toBe(false);
  });
});

describe("order exercise requests", () => {
  it("exerciseRequest forwards seed and fakeClock", () => {
    const ex = order({ seed: 7, fakeClock: true });
    const req = exerciseRequest(ex, orderFiles(ex, [0, 1]));
    expect(req).toMatchObject({ mode: "console", entry: "main.js", seed: 7, fakeClock: true });
    const plain = exerciseRequest(order({}), { "main.js": "" });
    expect(plain).not.toHaveProperty("seed");
    expect(plain).not.toHaveProperty("fakeClock");
  });

  it("every check run of the assembled program carries them", async () => {
    const runs: RunRequest[] = [];
    const sandbox = new FakeSandbox("console", (req) => {
      runs.push(req);
      return { console: [] };
    });
    await runExercise(sandbox, order({ seed: 3, fakeClock: true }), {
      kind: "order",
      order: [0, 1],
    });
    expect(runs.length).toBeGreaterThan(0);
    for (const run of runs) expect(run).toMatchObject({ seed: 3, fakeClock: true });
  });
});

describe("content: order exercises with timers run on the fake clock", () => {
  it("robot-steps sets fakeClock: true", () => {
    const found = lesson.sections.find(
      (s) => s.kind === "exercise" && s.exercise.id === "robot-steps",
    );
    expect(found?.kind).toBe("exercise");
    if (found?.kind !== "exercise") return;
    const parsed = ExerciseSchema.parse(found.exercise) as ExerciseOf<"order">;
    expect(parsed.type).toBe("order");
    expect(parsed.fakeClock).toBe(true);
    expect(parsed.lines.join("\n")).toContain("setTimeout");
  });
});
