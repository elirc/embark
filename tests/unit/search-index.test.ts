// @vitest-environment node
/**
 * The search index (SPEC 5.14) built from the fixture content tree, loaded the way the client
 * loads it, and queried with grouping.
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
import MiniSearch from "minisearch";
import { afterEach, describe, expect, it } from "vitest";
import { buildContent, type RegistryEntry } from "@/lib/content/core";
import { discoverContent } from "@/lib/content/discover";
import { buildSearchDocs, buildSearchIndex, excerpt, markdownHeadings } from "@/lib/search/build";
import {
  flattenGroups,
  groupResults,
  loadSearchIndex,
  resetSearchIndexForTests,
  searchGrouped,
} from "@/lib/search/client";
import { SEARCH_OPTIONS, type SearchDoc } from "@/lib/search/options";

const FIXTURE_ROOT = path.join(process.cwd(), "tests/fixtures/content");

async function fixtureContent() {
  const { entries } = discoverContent(FIXTURE_ROOT);
  const modules: RegistryEntry[] = await Promise.all(
    entries.map(async (e) => ({
      ...e,
      module: await import(/* @vite-ignore */ pathToFileURL(path.join(FIXTURE_ROOT, e.file)).href),
    })),
  );
  const { content, issues } = buildContent(modules, FIXTURE_ROOT);
  expect(issues.filter((i) => i.severity === "error")).toEqual([]);
  return content;
}

afterEach(() => resetSearchIndexForTests());

describe("search index build", () => {
  it("makes one document per lesson, project, challenge, term and cheat sheet", async () => {
    const docs = buildSearchDocs(await fixtureContent());
    expect(docs.map((d) => d.type).sort()).toEqual(
      ["challenge", "cheatsheet", "lesson", "project", "term"].sort(),
    );
    const byType = Object.fromEntries(docs.map((d) => [d.type, d])) as Record<string, SearchDoc>;
    expect(byType.lesson!.href).toBe("/lessons/sample-track/greetings");
    expect(byType.project!.href).toBe("/projects/star-trail");
    expect(byType.challenge!.href).toBe("/challenges/sum-pair");
    expect(byType.term!.href).toBe("/reference/variable");
    expect(byType.cheatsheet!.href).toBe("/reference/sample-track-sheet");
    for (const d of docs) {
      expect(d.id.startsWith(`${d.type}:`)).toBe(true);
      expect(d.excerpt.length).toBeLessThanOrEqual(110);
    }
  });

  it("stores only the fields the result list shows", async () => {
    const docs = buildSearchDocs(await fixtureContent());
    const json = buildSearchIndex(docs);
    const index = MiniSearch.loadJSON<SearchDoc>(json, SEARCH_OPTIONS);
    const [hit] = index.search(docs[0]!.title);
    expect(Object.keys(hit!).sort()).toEqual(
      [
        // Milestone 11: lessons, projects and challenges also store `access` (Pro badge).
        ...(docs[0]!.access ? ["access"] : []),
        "excerpt",
        "href",
        "id",
        "match",
        "meta",
        "queryTerms",
        "score",
        "terms",
        "title",
        "type",
      ].sort(),
    );
    // Full texts are indexed, not stored.
    const stored = JSON.parse(json).storedFields as Record<string, Record<string, unknown>>;
    for (const fields of Object.values(stored)) expect(fields).not.toHaveProperty("text");
  });

  it("finds headings, excerpts and hyphenated words", () => {
    expect(markdownHeadings("# One\ntext\n```js\n# not a heading\n```\n## Two `code`\n")).toEqual([
      "One",
      "Two code",
    ]);
    expect(excerpt("word ".repeat(60))).toMatch(/…$/);
  });
});

describe("search queries", () => {
  const DOCS: SearchDoc[] = [
    {
      id: "term:template-literal",
      type: "term",
      title: "Template literal",
      text: "A string between backticks with ${} interpolation.",
      keywords: "template literal",
      excerpt: "A string between backticks",
      meta: "Glossary",
      href: "/reference/template-literal",
    },
    {
      id: "lesson:first-steps/strings",
      type: "lesson",
      title: "Strings and template literals",
      text: "Join text and use template literals.",
      keywords: "strings template-literals",
      excerpt: "Join text",
      meta: "First steps · lesson",
      href: "/lessons/first-steps/strings",
    },
    {
      id: "challenge:make-slug",
      type: "challenge",
      title: "Make a slug",
      text: "Use a template literal to build a slug.",
      keywords: "strings template literals",
      excerpt: "Build a slug",
      meta: "First steps · Medium",
      href: "/challenges/make-slug",
    },
    {
      id: "cheatsheet:first-steps",
      type: "cheatsheet",
      title: "First steps cheat sheet",
      text: "Template literals Strings",
      keywords: "First steps",
      excerpt: "Template literals, Strings",
      meta: "First steps · cheat sheet",
      href: "/reference/first-steps",
    },
    {
      id: "project:recipe-card",
      type: "project",
      title: "Recipe card",
      text: "Tidy notes into a card.",
      keywords: "strings",
      excerpt: "Tidy notes",
      meta: "First steps · project",
      href: "/projects/recipe-card",
    },
  ];

  const index = () => MiniSearch.loadJSON<SearchDoc>(buildSearchIndex(DOCS), SEARCH_OPTIONS);

  it("groups results by type in a fixed order", () => {
    const groups = searchGrouped(index(), "template literal");
    expect(groups.map((g) => g.label)).toEqual([
      "Lessons",
      "Challenges",
      "Glossary",
      "Cheat sheets",
    ]);
    expect(groups.find((g) => g.type === "term")!.hits[0]).toMatchObject({
      title: "Template literal",
      href: "/reference/template-literal",
      meta: "Glossary",
    });
    expect(flattenGroups(groups).map((h) => h.type)).toEqual([
      "lesson",
      "challenge",
      "term",
      "cheatsheet",
    ]);
  });

  it("matches prefixes, forgives typos in longer words, and returns nothing for an empty query", () => {
    expect(flattenGroups(searchGrouped(index(), "templ")).length).toBeGreaterThan(0);
    expect(flattenGroups(searchGrouped(index(), "tempalte")).length).toBeGreaterThan(0);
    expect(searchGrouped(index(), "   ")).toEqual([]);
    expect(searchGrouped(index(), "zebra")).toEqual([]);
  });

  it("lists handbook pages last, under their own label, routed to /handbook", () => {
    const handbook: SearchDoc = {
      id: "handbook:02-design/03-template-literals-in-apis",
      type: "handbook",
      title: "Template literals in APIs",
      text: "When a template literal builds a URL or a query, escape what goes in.",
      keywords: "Design",
      excerpt: "When a template literal builds a URL",
      meta: "Design · handbook chapter",
      href: "/handbook/02-design/03-template-literals-in-apis",
    };
    const withHandbook = MiniSearch.loadJSON<SearchDoc>(
      buildSearchIndex([...DOCS, handbook]),
      SEARCH_OPTIONS,
    );
    const groups = searchGrouped(withHandbook, "template literal");
    expect(groups.at(-1)).toMatchObject({ type: "handbook", label: "Handbook" });
    expect(groups.at(-1)!.hits[0]).toMatchObject({
      title: "Template literals in APIs",
      meta: "Design · handbook chapter",
      href: "/handbook/02-design/03-template-literals-in-apis",
    });
    expect(Object.keys(groups.at(-1)!.hits[0]!)).not.toContain("access");
  });

  it("caps each group", () => {
    const results = Array.from({ length: 10 }, (_, i) => ({
      id: `term:${i}`,
      score: 10 - i,
      terms: [],
      queryTerms: [],
      match: {},
      type: "term",
      title: `T${i}`,
      excerpt: "",
      meta: "",
      href: `/reference/${i}`,
    }));
    expect(groupResults(results, 3)[0]!.hits.map((h) => h.title)).toEqual(["T0", "T1", "T2"]);
  });

  it("loads the index once and can retry after a failure", async () => {
    const json = buildSearchIndex(DOCS);
    let calls = 0;
    const failing = (async () => {
      calls++;
      return new Response("nope", { status: 500 });
    }) as unknown as typeof fetch;
    await expect(loadSearchIndex(failing)).rejects.toThrow(/could not be loaded/);
    const ok = (async () => {
      calls++;
      return new Response(json, { status: 200 });
    }) as unknown as typeof fetch;
    const first = await loadSearchIndex(ok);
    const second = await loadSearchIndex(ok);
    expect(first).toBe(second);
    expect(calls).toBe(2);
    expect(first.search("slug")[0]!.href).toBe("/challenges/make-slug");
  });
});
