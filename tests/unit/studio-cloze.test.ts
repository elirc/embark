import { describe, expect, it } from "vitest";
import { makeClozeSlots } from "@/components/studio/activities/MoreModes";
import { STUDIO_CONCEPTS } from "@/content/studio";

describe("studio code cloze selection", () => {
  it("picks declaration syntax and identifiers from a worked example", () => {
    expect(
      makeClozeSlots("const value = 3;\nconsole.log(value);").map((slot) => slot.answer),
    ).toEqual(["const", "value"]);
  });

  it("never masks a token inside comments or quoted strings", () => {
    const code = '// const fake = "hidden"\nconst actual = "const pretend";';
    const slots = makeClozeSlots(code);
    expect(slots.map((slot) => slot.answer)).toEqual(["const", "actual"]);
    expect(slots.every((slot) => code.slice(slot.start, slot.end) === slot.answer)).toBe(true);
  });

  it("returns an empty puzzle when the source has no code tokens", () => {
    expect(makeClozeSlots("// just a comment")).toEqual([]);
  });

  it("builds valid token slots for every authored concept", () => {
    for (const concept of STUDIO_CONCEPTS) {
      const slots = makeClozeSlots(concept.code);
      expect(slots.length, concept.id).toBeGreaterThan(0);
      expect(slots.length, concept.id).toBeLessThanOrEqual(2);
      for (const slot of slots) {
        expect(concept.code.slice(slot.start, slot.end), concept.id).toBe(slot.answer);
      }
    }
  });
});
