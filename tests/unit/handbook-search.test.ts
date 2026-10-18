// @vitest-environment node
/**
 * Handbook search: the index builder over a fixture docs tree (documents, anchors, excerpts,
 * key takeaways, size), its agreement with the server-only loader, the client's ranking (a title
 * match beats a heading match, which beats a match in the text), filters, loading, highlighting,
 * and the handbook rows of the global palette index.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { buildHandbook } from "@/lib/handbook/loader";
import { githubSlug } from "@/lib/handbook/parse";
import {
  flattenHandbookResults,
  HandbookSearchUnavailable,
  highlightRuns,
  loadHandbookIndex,
  resetHandbookIndexForTests,
  searchHandbookIndex,
  type HandbookSearchIndex,
} from "@/lib/handbook/search";
import {
  bodySections,
  buildHandbookSearchDocs,
  firstWords,
  readableText,
  readHandbookSources,
  serializeHandbookIndex,
  type HandbookSearchSource,
} from "@/lib/handbook/search-build";
import {
  HANDBOOK_EXCERPT_WORDS,
  HANDBOOK_INDEX_VERSION,
  HANDBOOK_SEARCH_OPTIONS,
  handbookAnchor,
  type HandbookIndexFile,
  type HandbookSearchDoc,
} from "@/lib/handbook/search-options";
import { buildHandbookPaletteDocs } from "@/lib/search/build";
import MiniSearch from "minisearch";

const LONG_TEXT = Array.from({ length: 120 }, (_, i) => `word${i}`).join(" ");

const FILES: Record<string, string> = {
  "README.md": "# Engineering handbook\n\nThe home page.\n\n## Who this is for\n\nJuniors.\n",
  "00-how-to-use-this.md": "# How to use this material\n\nStudy deliberately.\n",
  "learning-studio.md": "# Product document\n\nNot a handbook page.\n",
  "01-foundations/01-zephyr-basics.md": [
    "# Zephyr basics",
    "",
    "> **Reading time:** 10 minutes",
    "> **Summary:** Everything about the gentle west wind.",
    "",
    "Intro text before any heading.",
    "",
    "## Why winds matter",
    "",
    "Air moves from high pressure to low pressure.",
    "",
    "### Pressure gradients",
    "",
    "```js",
    "# not a heading",
    "const zzz = 1;",
    "```",
    "",
    "## Try it",
    "",
    LONG_TEXT,
    "",
    "## Try it",
    "",
    "- Second exercise with **bold** and [a link](../02-design/01-boundaries.md).",
    "",
    "## Key takeaways",
    "",
    "- Winds follow pressure.",
    "- Gradients set the speed of the breeze.",
    "",
  ].join("\n"),
  "01-foundations/02-weather-fronts.md": [
    "# Weather fronts",
    "",
    "> **Summary:** Cold and warm fronts.",
    "",
    "## The zephyr pattern",
    "",
    "A heading match for the test word.",
    "",
  ].join("\n"),
  "02-design/01-boundaries.md": [
    "# Boundaries",
    "",
    "> **Summary:** Where one module ends.",
    "",
    "## Seams",
    "",
    "Modules meet at seams, like a zephyr meets a hill.",
    "",
  ].join("\n"),
  "07-practice/README.md": "# Practice\n\nGraded exercises.\n",
  "07-practice/01-bisect.md":
    "# Exercise: bisect a regression\n\n> **Time:** 2 hours\n\n## Goal\n\nFind the commit with git bisect.\n",
  "templates/adr.md": "# Architecture decision record\n\n## Context\n\nWhy we decide.\n",
};

let root: string;
let sources: HandbookSearchSource[];

beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "hoist-handbook-search-"));
  for (const [file, text] of Object.entries(FILES)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
  sources = readHandbookSources(root);
});

afterAll(() => fs.rmSync(root, { recursive: true, force: true }));
afterEach(() => resetHandbookIndexForTests());

const loaded = (file: HandbookIndexFile): HandbookSearchIndex => ({
  search: MiniSearch.loadJS<HandbookSearchDoc>(
    JSON.parse(serializeHandbookIndex(file)).index,
    HANDBOOK_SEARCH_OPTIONS,
  ),
  pages: file.pages,
  sections: file.sections,
});

describe("reading docs/", () => {
  it("walks the docs the way the server-only loader does", () => {
    const handbook = buildHandbook(root);
    const fromLoader = [...handbook.pages.values()]
      .map((p) => ({
        slug: p.slug,
        href: p.href,
        file: p.file,
        section: p.section,
        number: p.number,
        kind: p.kind,
        title: p.title,
        summary: p.summary,
        body: p.body,
      }))
      .sort((a, b) => a.slug.localeCompare(b.slug));
    expect([...sources].sort((a, b) => a.slug.localeCompare(b.slug))).toEqual(fromLoader);
    expect(sources.map((s) => s.slug)).not.toContain("learning-studio");
  });

  it("agrees with the loader on the real docs/", () => {
    const docsRoot = path.join(process.cwd(), "docs");
    const real = readHandbookSources(docsRoot);
    const handbook = buildHandbook(docsRoot);
    // Every page the loader finds is read the same way. The search walk may find more: it asks
    // stat about directory entries Windows reports as neither file nor folder (OneDrive), which
    // the loader skips.
    const bySlug = new Map(real.map((s) => [s.slug, s]));
    expect(real.length).toBeGreaterThanOrEqual(handbook.pages.size);
    for (const page of handbook.pages.values()) {
      const s = bySlug.get(page.slug)!;
      expect({ kind: s.kind, title: s.title, summary: s.summary, section: s.section }).toEqual({
        kind: page.kind,
        title: page.title,
        summary: page.summary,
        section: page.section,
      });
    }
  });
});

describe("the handbook index", () => {
  it("makes one page document and one document per H2, with rendered anchors", () => {
    const { docs, file } = buildHandbookSearchDocs(sources);
    expect(file.version).toBe(HANDBOOK_INDEX_VERSION);
    expect(file.pages.map((p) => p.slug)).toEqual([
      "index",
      "how-to-use-this",
      "01-foundations/01-zephyr-basics",
      "01-foundations/02-weather-fronts",
      "02-design/01-boundaries",
      "07-practice",
      "07-practice/01-bisect",
      "templates/adr",
    ]);
    // The home is a page, not a chapter: results label it so and the Chapters filter skips it.
    expect(file.pages.map((p) => p.kind)).toEqual([
      "page",
      "chapter",
      "chapter",
      "chapter",
      "chapter",
      "section",
      "exercise",
      "template",
    ]);
    expect(file.sections.map((s) => s.id)).toEqual([
      "start",
      "01-foundations",
      "02-design",
      "07-practice",
      "templates",
    ]);
    const zephyr = file.pages.findIndex((p) => p.slug === "01-foundations/01-zephyr-basics");
    const own = docs.filter((d) => d.p === zephyr);
    expect(own.map((d) => d.h ?? null)).toEqual([
      null,
      "Why winds matter",
      "Try it",
      "Try it",
      "Key takeaways",
    ]);
    // Anchors match the ids the renderer gives the headings; only the repeat is stored.
    const page = buildHandbook(root).pages.get("01-foundations/01-zephyr-basics")!;
    const ids = page.headings.filter((h) => h.depth === 2).map((h) => h.id);
    expect(own.slice(1).map((d) => d.a ?? handbookAnchor(d.h!))).toEqual(ids);
    expect(own.slice(1).map((d) => d.a)).toEqual([undefined, undefined, "try-it-1", undefined]);
    // H3s are grouped under their H2; code fences are not headings.
    expect(own[1]!.sub).toBe("Pressure gradients");
    expect(own[1]!.e).toBe("Air moves from high pressure to low pressure.");
    // The page document carries the title, summary and key takeaways in full.
    expect(own[0]).toMatchObject({
      title: "Zephyr basics",
      summary: "Everything about the gentle west wind.",
      takeaways: "Winds follow pressure. Gradients set the speed of the breeze.",
    });
    expect(own[0]!.e).toBeUndefined();
  });

  it("keeps excerpts short and plain", () => {
    const { docs } = buildHandbookSearchDocs(sources);
    for (const d of docs) {
      if (!d.e) continue;
      expect(d.e.replace(/…$/, "").split(" ").length).toBeLessThanOrEqual(HANDBOOK_EXCERPT_WORDS);
    }
    const long = docs.find((d) => d.e?.startsWith("word0"))!;
    expect(long.e).toBe(`${LONG_TEXT.split(" ").slice(0, HANDBOOK_EXCERPT_WORDS).join(" ")}…`);
    expect(docs.find((d) => d.a === "try-it-1")!.e).toBe("Second exercise with bold and a link.");
    expect(readableText("| a | b |\n| --- | --- |\n| `x` | <b>y</b> |\n> quoted")).toBe(
      "a b x y quoted",
    );
    expect(firstWords("one two three", 2)).toBe("one two…");
  });

  it("splits a body at its H2s (an H1 counts as one)", () => {
    expect(bodySections("lead\n# Big\ntext\n## Small\n### Deeper\nmore").map((s) => s.id)).toEqual([
      "big",
      "small",
    ]);
  });

  it("derives anchors exactly as the parser's github slugger does", () => {
    for (const text of [
      "Try it",
      "What `fetch()` really does",
      "An 18-week path",
      "Ünïcode & co",
    ]) {
      expect(handbookAnchor(text)).toBe(githubSlug(text));
    }
  });

  it("stays small: stored fields only, and the real index inside the target", () => {
    const { file } = buildHandbookSearchDocs(sources);
    const stored = (file.index as { storedFields: Record<string, Record<string, unknown>> })
      .storedFields;
    for (const fields of Object.values(stored)) {
      expect(Object.keys(fields).every((k) => ["p", "h", "a", "e"].includes(k))).toBe(true);
    }
    expect(serializeHandbookIndex(file).length).toBeLessThan(20_000);
    const built = path.join(process.cwd(), "public", "handbook-index.json");
    if (fs.existsSync(built)) expect(fs.statSync(built).size).toBeLessThan(1.5 * 1024 * 1024);
  });
});

describe("searching the handbook", () => {
  it("ranks a title match above a heading match above a match in the text", () => {
    const index = loaded(buildHandbookSearchDocs(sources).file);
    const results = searchHandbookIndex(index, "zephyr");
    expect(results.map((r) => r.page.slug)).toEqual([
      "01-foundations/01-zephyr-basics",
      "01-foundations/02-weather-fronts",
      "02-design/01-boundaries",
    ]);
    expect(results[0]!.pageMatch).toBe(true);
    expect(results[1]!.headings[0]).toMatchObject({
      heading: "The zephyr pattern",
      href: "/handbook/01-foundations/02-weather-fronts#the-zephyr-pattern",
    });
    expect(results[2]!.headings[0]!.href).toBe("/handbook/02-design/01-boundaries#seams");
    expect(results[0]!.sectionTitle).toBe("Foundations");
    expect(results[0]!.terms).toContain("zephyr");
  });

  it("groups sections under their page and links repeated headings by their own anchor", () => {
    const index = loaded(buildHandbookSearchDocs(sources).file);
    const [result] = searchHandbookIndex(index, "second exercise");
    expect(result!.page.slug).toBe("01-foundations/01-zephyr-basics");
    expect(result!.headings.map((h) => h.href)).toEqual([
      "/handbook/01-foundations/01-zephyr-basics#try-it-1",
    ]);
    expect(flattenHandbookResults([result!]).map((l) => l.href)).toEqual([
      "/handbook/01-foundations/01-zephyr-basics",
      "/handbook/01-foundations/01-zephyr-basics#try-it-1",
    ]);
  });

  it("matches prefixes and forgives typos in longer words; finds key takeaways", () => {
    const index = loaded(buildHandbookSearchDocs(sources).file);
    expect(searchHandbookIndex(index, "zeph")[0]!.page.slug).toBe(
      "01-foundations/01-zephyr-basics",
    );
    expect(searchHandbookIndex(index, "zepher").length).toBeGreaterThan(0);
    expect(searchHandbookIndex(index, "breeze")[0]!.page.slug).toBe(
      "01-foundations/01-zephyr-basics",
    );
    expect(searchHandbookIndex(index, "  ")).toEqual([]);
    expect(searchHandbookIndex(index, "xylophone")).toEqual([]);
  });

  it("filters by section and by kind", () => {
    const index = loaded(buildHandbookSearchDocs(sources).file);
    expect(
      searchHandbookIndex(index, "zephyr", { section: "02-design" }).map((r) => r.page.slug),
    ).toEqual(["02-design/01-boundaries"]);
    expect(
      searchHandbookIndex(index, "bisect", { kind: "exercise" }).map((r) => r.page.slug),
    ).toEqual(["07-practice/01-bisect"]);
    expect(searchHandbookIndex(index, "bisect", { kind: "template" })).toEqual([]);
    expect(searchHandbookIndex(index, "zephyr", { limit: 1 }).length).toBe(1);
  });

  it("highlights the matched words", () => {
    expect(highlightRuns("The zephyr pattern", ["zephyr"])).toEqual([
      { text: "The ", hit: false },
      { text: "zephyr", hit: true },
      { text: " pattern", hit: false },
    ]);
    expect(highlightRuns("Caching, cached", ["caching", "cached"]).filter((r) => r.hit)).toEqual([
      { text: "Caching", hit: true },
      { text: "cached", hit: true },
    ]);
    expect(highlightRuns("plain", [])).toEqual([{ text: "plain", hit: false }]);
  });
});

describe("relevance on the real docs/", { timeout: 120_000 }, () => {
  // Spot checks a reader would make: the obviously right chapter is in the top three.
  const CASES: [string, string][] = [
    ["rate limiter", "09-system-design-case-studies/02-rate-limiter-service"],
    ["consensus", "08-system-design/14-consensus-and-replication-in-practice"],
    ["prompt injection", "10-ai-engineering/13-safety-and-security-of-model-features"],
    ["RAG evaluation", "10-ai-engineering/05-evaluating-rag"],
    ["technical debt", "03-quality/08-managing-technical-debt"],
    ["LSM tree", "09-system-design-case-studies/03-key-value-store"],
    ["idempotency", "08-system-design/07-service-boundaries-and-contracts"],
  ];
  it("puts the expected chapter in the top three", () => {
    const real = readHandbookSources(path.join(process.cwd(), "docs"));
    const index = loaded(buildHandbookSearchDocs(real).file);
    for (const [query, slug] of CASES) {
      if (!real.some((s) => s.slug === slug)) continue; // the docs are being rewritten
      const top = searchHandbookIndex(index, query, { limit: 3 }).map((r) => r.page.slug);
      expect(top, query).toContain(slug);
    }
  });
});

describe("loading the handbook index", () => {
  it("fetches once, caches, and fails quietly so a later search can retry", async () => {
    const json = serializeHandbookIndex(buildHandbookSearchDocs(sources).file);
    let calls = 0;
    const offline = (async () => {
      calls++;
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    await expect(loadHandbookIndex(offline)).rejects.toBeInstanceOf(HandbookSearchUnavailable);
    const missing = (async () => {
      calls++;
      return new Response("nope", { status: 404 });
    }) as unknown as typeof fetch;
    await expect(loadHandbookIndex(missing)).rejects.toBeInstanceOf(HandbookSearchUnavailable);
    const stale = (async () => {
      calls++;
      return new Response(JSON.stringify({ version: 0 }), { status: 200 });
    }) as unknown as typeof fetch;
    await expect(loadHandbookIndex(stale)).rejects.toBeInstanceOf(HandbookSearchUnavailable);
    const ok = (async () => {
      calls++;
      return new Response(json, { status: 200 });
    }) as unknown as typeof fetch;
    const first = await loadHandbookIndex(ok);
    const second = await loadHandbookIndex(ok);
    expect(first).toBe(second);
    expect(calls).toBe(4);
    expect(searchHandbookIndex(first, "zephyr").length).toBe(3);
  });
});

describe("handbook pages in the global palette", () => {
  it("adds every page but the home as a handbook document with title, section and summary", () => {
    const docs = buildHandbookPaletteDocs(sources);
    expect(docs.map((d) => d.id)).not.toContain("handbook:index");
    expect(docs.length).toBe(sources.length - 1);
    expect(docs.find((d) => d.id === "handbook:01-foundations/01-zephyr-basics")).toEqual({
      id: "handbook:01-foundations/01-zephyr-basics",
      type: "handbook",
      title: "Zephyr basics",
      text: "Everything about the gentle west wind.",
      keywords: "Foundations",
      excerpt: "Everything about the gentle west wind.",
      meta: "Foundations · handbook chapter",
      href: "/handbook/01-foundations/01-zephyr-basics",
    });
    expect(docs.find((d) => d.id === "handbook:templates/adr")!.meta).toBe(
      "Templates · handbook template",
    );
  });
});
