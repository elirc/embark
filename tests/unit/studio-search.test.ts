import MiniSearch from "minisearch";
import { describe, expect, it } from "vitest";
import { STUDIO_CONCEPTS } from "@/content/studio";
import { PRACTICE_FAMILIES } from "@/lib/practice/metadata";
import { buildSearchIndex } from "@/lib/search/build";
import { groupResults } from "@/lib/search/client";
import { SEARCH_OPTIONS, type SearchDoc } from "@/lib/search/options";
import { buildStudioSearchDocs } from "@/lib/search/studio";

describe("new learning material in global search", () => {
  it("indexes concepts and families once, with real discoverable routes", () => {
    const docs = buildStudioSearchDocs(STUDIO_CONCEPTS, PRACTICE_FAMILIES);
    expect(docs).toHaveLength(STUDIO_CONCEPTS.length + PRACTICE_FAMILIES.length);
    expect(new Set(docs.map((doc) => doc.id)).size).toBe(docs.length);
    for (const doc of docs) expect(doc.excerpt.length).toBeLessThanOrEqual(90);
    const index = MiniSearch.loadJSON<SearchDoc>(buildSearchIndex(docs), SEARCH_OPTIONS);
    const concept = STUDIO_CONCEPTS[0]!;
    expect(
      groupResults(index.search(concept.title)).some(
        (group) =>
          group.type === "studio" && group.hits.some((hit) => hit.href === `/studio/${concept.id}`),
      ),
    ).toBe(true);
    expect(
      groupResults(index.search("binary search insertion")).some(
        (group) =>
          group.type === "practice" &&
          group.hits.some((hit) => hit.href === "/practice/practice-lower-bound-001"),
      ),
    ).toBe(true);
  });
});
