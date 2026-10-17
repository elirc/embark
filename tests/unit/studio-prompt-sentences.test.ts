/**
 * Follow-up pass (audit studio-15): the recall, teaching and interview prompts that the Studio
 * authoring templates build from a concept's title read as sentences. The titles are imperatives
 * ("Gate a transition"), noun phrases or whole sentences, so lowercasing one into a template gave
 * "What rule governs gate a transition?" and lost capitals ("lastindex", "ui").
 */
import { describe, expect, it } from "vitest";
import { asSentence, named } from "@/content/studio/authoring";
import { STUDIO_CONCEPTS } from "@/content/studio";

/** A sentence: starts with a capital (or an opening quote), ends with ? or ., no doubled stops. */
function readsAsSentence(text: string) {
  return (
    /^[“"A-Z]/.test(text) && /[?.]$/.test(text) && !/[.?]\s*[.?]$/.test(text) && !/\.\?/.test(text)
  );
}

describe("Studio template prompts", () => {
  it("helpers: titles are quoted with their case kept, authored text becomes a sentence", () => {
    expect(named("Sticky matching starts exactly at lastIndex")).toBe(
      "“Sticky matching starts exactly at lastIndex”",
    );
    expect(asSentence("verify the real tab sequence")).toBe("Verify the real tab sequence.");
    expect(asSentence("Use URLSearchParams.getAll on a real URL.")).toBe(
      "Use URLSearchParams.getAll on a real URL.",
    );
  });

  it("every recall, teach and interview prompt reads as a sentence", () => {
    const bad: string[] = [];
    for (const c of STUDIO_CONCEPTS) {
      for (const text of [
        c.recall.prompt,
        c.teach.prompt,
        c.interview.prompt,
        c.interview.followUp,
      ]) {
        if (!readsAsSentence(text.trim())) bad.push(`${c.id}: ${text}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("no template lowercases a title into a prompt", () => {
    const bad: string[] = [];
    for (const c of STUDIO_CONCEPTS) {
      const lowered = c.title.toLowerCase();
      if (lowered === c.title) continue;
      for (const text of [c.recall.prompt, c.teach.prompt, c.interview.prompt, c.question.prompt]) {
        // A hand-written prompt may use the title in running text; a template quotes it whole.
        if (text.includes(`${lowered}?`) || text.includes(` ${lowered} `)) {
          if (!text.includes(named(c.title))) bad.push(`${c.id}: ${text}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("the teaching prompt names the concept by its title", () => {
    for (const c of STUDIO_CONCEPTS) expect(c.teach.prompt).toContain(named(c.title));
  });
});
