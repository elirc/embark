// @vitest-environment node
import { existsSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { getStudioConcept, STUDIO_CONCEPTS, STUDIO_TRACKS } from "@/content/studio";

function runExample(code: string): string {
  const lines: string[] = [];
  const context = vm.createContext({
    console: { log: (...values: unknown[]) => lines.push(values.map(String).join(" ")) },
    TextEncoder,
    TextDecoder,
    structuredClone,
  });
  new vm.Script(code).runInContext(context, { timeout: 5_000 });
  return lines.join("\n");
}

describe("Studio teaching catalog", () => {
  it("provides 600 unique concepts across sixty-six populated tracks", () => {
    expect(STUDIO_CONCEPTS).toHaveLength(600);
    expect(new Set(STUDIO_CONCEPTS.map((concept) => concept.id)).size).toBe(600);
    expect(new Set(STUDIO_CONCEPTS.map((concept) => concept.title)).size).toBe(600);
    expect(new Set(STUDIO_CONCEPTS.map((concept) => concept.build.title)).size).toBe(600);
    expect(STUDIO_TRACKS).toHaveLength(66);
    for (const [index, track] of STUDIO_TRACKS.entries()) {
      expect(STUDIO_CONCEPTS.filter((concept) => concept.track === track.id)).toHaveLength(
        index < 30 ? 8 : 10,
      );
    }
    expect(getStudioConcept("missing-concept")).toBeUndefined();
  });

  for (const concept of STUDIO_CONCEPTS) {
    describe(concept.id, () => {
      it("links to a real lesson and includes material for every learning mode", () => {
        expect(getStudioConcept(concept.id)).toBe(concept);
        expect(concept.id).toMatch(/^[a-z0-9-]+$/);
        const match = concept.lessonHref.match(/^\/lessons\/([a-z0-9-]+)\/([a-z0-9-]+)$/);
        expect(match).not.toBeNull();
        expect(
          existsSync(
            path.join(
              process.cwd(),
              "content/tracks",
              match![1],
              "lessons",
              match![2],
              "lesson.ts",
            ),
          ),
        ).toBe(true);
        expect(concept.explanation.length).toBeGreaterThanOrEqual(2);
        expect(concept.explanation.every((paragraph) => paragraph.length > 80)).toBe(true);
        expect(concept.analogy.mapping.length).toBeGreaterThanOrEqual(2);
        expect(concept.analogy.boundary.length).toBeGreaterThan(30);
        expect(concept.steps.length).toBeGreaterThanOrEqual(3);
        expect(concept.steps.length).toBeLessThanOrEqual(5);
        expect(new Set(concept.steps.map((step) => step.title)).size).toBe(concept.steps.length);
        expect(concept.recall.answer.length).toBeGreaterThan(15);
        expect(concept.teach.rubric.length).toBeGreaterThanOrEqual(3);
        expect(concept.interview.rubric.length).toBeGreaterThanOrEqual(2);
        expect(concept.interview.followUp.length).toBeGreaterThan(15);
        expect(concept.build.checklist.length).toBeGreaterThanOrEqual(3);
        expect(concept.build.extension.length).toBeGreaterThan(20);
        for (const question of [concept.question, concept.bug]) {
          expect(question.options).toHaveLength(4);
          expect(new Set(question.options).size).toBe(4);
          expect(Number.isInteger(question.answer)).toBe(true);
          expect(question.answer).toBeGreaterThanOrEqual(0);
          expect(question.answer).toBeLessThan(question.options.length);
          expect(question.explanation.length).toBeGreaterThan(30);
        }
        if (concept.question.code) expect(() => runExample(concept.question.code!)).not.toThrow();
      });

      it("executes the prediction example with exactly the authored output", () => {
        expect(runExample(concept.code)).toBe(concept.output);
      });

      it("runs the contrasting implementation without browser or timer dependencies", () => {
        expect(() => runExample(concept.compare.code)).not.toThrow();
      });

      it("presents syntactically valid bug code, including intentional runtime defects", () => {
        expect(() => new vm.Script(concept.bug.code)).not.toThrow();
      });
    });
  }

  it("varies correct-option positions instead of teaching a guessing pattern", () => {
    for (const kind of ["question", "bug"] as const) {
      const positions = new Set(STUDIO_CONCEPTS.map((concept) => concept[kind].answer));
      expect(positions).toEqual(new Set([0, 1, 2, 3]));
    }
  });
});
