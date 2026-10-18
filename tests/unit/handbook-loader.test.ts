/**
 * The engineering handbook loader (lib/handbook): parsing, slugs, link resolution, the tree,
 * and the rendered Markdown. A fixture docs folder pins exact behaviour; the real docs/ (which
 * changes while it is written) is checked for shape only.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  buildHandbook,
  getAllSlugs,
  getChapter,
  getHandbook,
  getHandbookTree,
  getNeighbours,
  type Handbook,
} from "@/lib/handbook/loader";
import {
  createSlugger,
  githubSlug,
  inlineText,
  parseDoc,
  readingMinutes,
  resolveDocLink,
  slugForFile,
} from "@/lib/handbook/parse";
import { renderMarkdown } from "@/lib/handbook/render";
import { deKebab } from "@/lib/handbook/sections";
import { tableCells } from "@/lib/handbook/worksheet";

describe("slugs and plain text", () => {
  it("makes GitHub-style heading ids, de-duplicated", () => {
    expect(githubSlug("Deep dive: the storage engine, repair and membership")).toBe(
      "deep-dive-the-storage-engine-repair-and-membership",
    );
    expect(githubSlug("What `fetch()` really does")).toBe("what-fetch-really-does");
    expect(githubSlug("An 18-week path")).toBe("an-18-week-path");
    const slug = createSlugger();
    expect([slug("Try it"), slug("Try it"), slug("Try it")]).toEqual([
      "try-it",
      "try-it-1",
      "try-it-2",
    ]);
  });

  it("turns inline Markdown into the text a reader sees", () => {
    expect(inlineText("The **runner** and [the checker](../x.md) use `a_b` and _emphasis_")).toBe(
      "The runner and the checker use a_b and emphasis",
    );
    expect(inlineText("snake_case_name stays \\*literal\\* &amp; ok")).toBe(
      "snake_case_name stays *literal* & ok",
    );
  });

  it("maps files to slugs", () => {
    expect(slugForFile("README.md")).toBe("index");
    expect(slugForFile("00-how-to-use-this.md")).toBe("how-to-use-this");
    expect(slugForFile("07-practice/README.md")).toBe("07-practice");
    expect(slugForFile("08-system-design/01-approaching-a-design.md")).toBe(
      "08-system-design/01-approaching-a-design",
    );
    expect(slugForFile("templates/adr.md")).toBe("templates/adr");
    expect(slugForFile("learning-studio.md")).toBeNull();
    expect(slugForFile("notes.txt")).toBeNull();
  });

  it("reads minutes from reading times", () => {
    expect(readingMinutes("18 minutes")).toBe(18);
    expect(readingMinutes("6 to 8 hours")).toBe(360);
    expect(readingMinutes(null)).toBeNull();
  });

  it("de-kebabs unknown folder names", () => {
    expect(deKebab("12-ai-evals-in-practice")).toBe("AI evals in practice");
    expect(deKebab("misc")).toBe("Misc");
  });
});

describe("parseDoc", () => {
  const source = [
    "# Approaching a `system` design",
    "",
    "> **Reading time:** 18 minutes",
    "> **Prerequisites:** [Designing for change](../02-design/01-designing-for-change.md), [Gone](../02-design/99-gone.md)",
    "> **Summary:** A repeatable method",
    "> for any design problem.",
    "",
    "Intro paragraph.",
    "",
    "## Requirements: functional and non-functional",
    "",
    "```md",
    "## Not a heading",
    "```",
    "",
    "### Try it",
    "",
    "## Try it",
    "",
    "# A second H1",
    "",
    "---",
    "",
    "Next: [From one box to many](02-from-one-box-to-many.md)",
    "",
  ].join("\n");
  const doc = parseDoc(source);

  it("reads the title and the header fields (continuation lines included)", () => {
    expect(doc.title).toBe("Approaching a system design");
    expect(doc.fields["reading time"]).toBe("18 minutes");
    expect(doc.fields["prerequisites"]).toContain("Designing for change");
    expect(doc.fields["summary"]).toBe("A repeatable method for any design problem.");
  });

  it("strips the title, the header and the Next line from the body", () => {
    expect(doc.body.startsWith("Intro paragraph.")).toBe(true);
    expect(doc.body).not.toContain("Reading time");
    expect(doc.body).not.toContain("Next:");
    expect(doc.body.trimEnd().endsWith("# A second H1")).toBe(true);
    expect(doc.next).toEqual({
      text: "From one box to many",
      target: "02-from-one-box-to-many.md",
    });
  });

  it("lists H2 and H3 headings outside code, with de-duplicated ids and H1s as H2", () => {
    expect(doc.headings).toEqual([
      {
        depth: 2,
        text: "Requirements: functional and non-functional",
        id: "requirements-functional-and-non-functional",
      },
      { depth: 3, text: "Try it", id: "try-it" },
      { depth: 2, text: "Try it", id: "try-it-1" },
      { depth: 2, text: "A second H1", id: "a-second-h1" },
    ]);
  });

  it("treats a file without a header blockquote as having no fields", () => {
    const plain = parseDoc("# Template: ADR\n\n> Just a quote.\n\nText.\n");
    expect(plain.fields).toEqual({});
    expect(plain.body).toContain("> Just a quote.");
    expect(plain.next).toBeNull();
  });
});

describe("resolveDocLink", () => {
  const files = new Map([
    ["README.md", "index"],
    ["00-how-to-use-this.md", "how-to-use-this"],
    ["02-design/01-designing-for-change.md", "02-design/01-designing-for-change"],
    ["07-practice/README.md", "07-practice"],
    ["07-practice/03-message-protocol-validator.md", "07-practice/03-message-protocol-validator"],
    ["templates/adr.md", "templates/adr"],
  ]);
  const from = "08-system-design/01-approaching-a-design.md";

  it("rewrites relative links to /handbook/<slug>, resolving ../ and keeping anchors", () => {
    expect(resolveDocLink(from, "../02-design/01-designing-for-change.md", files)).toEqual({
      type: "page",
      slug: "02-design/01-designing-for-change",
      anchor: null,
      href: "/handbook/02-design/01-designing-for-change",
    });
    expect(resolveDocLink(from, "../README.md#an-18-week-path", files)).toMatchObject({
      type: "page",
      href: "/handbook#an-18-week-path",
    });
    expect(
      resolveDocLink("07-practice/20-x.md", "README.md#the-shape-of-every-exercise", files),
    ).toMatchObject({ href: "/handbook/07-practice#the-shape-of-every-exercise" });
    expect(
      resolveDocLink("07-practice/20-x.md", "03-message-protocol-validator.md", files),
    ).toMatchObject({ href: "/handbook/07-practice/03-message-protocol-validator" });
    expect(resolveDocLink("README.md", "00-how-to-use-this.md", files)).toMatchObject({
      href: "/handbook/how-to-use-this",
    });
    expect(resolveDocLink("README.md", "07-practice/", files)).toMatchObject({
      href: "/handbook/07-practice",
    });
    expect(resolveDocLink(from, "../templates/./adr.md", files)).toMatchObject({
      href: "/handbook/templates/adr",
    });
  });

  it("leaves anchors, absolute paths and URLs alone", () => {
    expect(resolveDocLink(from, "#try-it", files)).toEqual({ type: "anchor", href: "#try-it" });
    expect(resolveDocLink(from, "/reference/recursion", files)).toEqual({
      type: "external",
      href: "/reference/recursion",
    });
    expect(resolveDocLink(from, "https://example.com/a.md", files)).toEqual({
      type: "external",
      href: "https://example.com/a.md",
    });
  });

  it("reports links to files that are not handbook pages as missing", () => {
    expect(resolveDocLink(from, "../02-design/99-gone.md", files).type).toBe("missing");
    expect(resolveDocLink(from, "../../SPEC.md", files).type).toBe("missing");
    expect(resolveDocLink(from, "../learning-studio.md", files).type).toBe("missing");
  });
});

describe("buildHandbook on a fixture folder", () => {
  let root: string;
  let hb: Handbook;

  const write = (file: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };

  beforeAll(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "hoist-handbook-"));
    write(
      "README.md",
      [
        "# Fixture handbook",
        "",
        "Lead paragraph with [the practice set](07-practice/README.md).",
        "",
        "## Who this is for",
        "",
        "Everyone.",
        "",
        "## Contents",
        "",
        "| a | b |",
        "|---|---|",
        "",
        "## Reading paths",
        "",
        "There is one path.",
        "",
        "## A two-week path",
        "",
        "Path intro.",
        "",
        "### Week 1: Start",
        "",
        "- **Read:** [How to use](00-how-to-use-this.md)",
        "",
        "### Week 2: Go on",
        "",
        "Text.",
        "",
        "## After the paths",
        "",
        "Keep going.",
        "",
        "## Skills matrix",
        "",
        "Rows.",
      ].join("\n"),
    );
    write("learning-studio.md", "# Product doc\n");
    write(
      "00-how-to-use-this.md",
      "# How to use this material\n\n> **Reading time:** 15 minutes\n> **Prerequisites:** None\n> **Summary:** Study well.\n\n## Why\n\nText.\n",
    );
    write(
      "01-foundations/02-debugging.md",
      "# Debugging\n\n> **Reading time:** 10 minutes\n> **Prerequisites:** [Reading](01-reading.md), [Gone](09-gone.md)\n> **Summary:** Find causes.\n\nBody.\n",
    );
    write("01-foundations/01-reading.md", "# Reading code\n\nFirst paragraph is the summary.\n");
    write("07-practice/README.md", "# Practice set\n\nHow it works.\n");
    write(
      "07-practice/01-bisect.md",
      "# Exercise 1: Bisect\n\n> **Level:** 1 Foundation\n> **Time:** 2 to 3 hours\n> **Draws on:** [Debugging](../01-foundations/02-debugging.md)\n> **Summary:** Bisect it.\n\n## Acceptance criteria\n\n- [ ] One\n- [x] Two\n",
    );
    write("07-practice/reading-list.md", "# Reading list\n\nBooks.\n");
    write("templates/adr.md", "# Template: ADR\n\nUse it.\n");
    write("12-new-folder/01-new.md", "# New chapter\n\n> **Summary:** Fresh.\n");
    hb = buildHandbook(root);
  });

  afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

  it("builds sections in order with titles, a fallback title, and pages in number order", () => {
    expect(hb.tree.sections.map((s) => [s.id, s.title])).toEqual([
      ["start", "Start here"],
      ["01-foundations", "Foundations"],
      ["07-practice", "Practice"],
      ["12-new-folder", "New folder"],
      ["templates", "Templates"],
    ]);
    const foundations = hb.tree.sections[1]!;
    expect(foundations.chapters.map((c) => c.slug)).toEqual([
      "01-foundations/01-reading",
      "01-foundations/02-debugging",
    ]);
    const practice = hb.tree.sections[2]!;
    expect(practice.readmeSlug).toBe("07-practice");
    expect(practice.chapters.map((c) => [c.slug, c.kind])).toEqual([
      ["07-practice/01-bisect", "exercise"],
      ["07-practice/reading-list", "page"],
    ]);
  });

  it("skips the product doc and keys the README as the home", () => {
    expect([...hb.pages.keys()].sort()).toEqual(
      [
        "index",
        "how-to-use-this",
        "01-foundations/01-reading",
        "01-foundations/02-debugging",
        "07-practice",
        "07-practice/01-bisect",
        "07-practice/reading-list",
        "templates/adr",
        "12-new-folder/01-new",
      ].sort(),
    );
  });

  it("parses headers, resolving prerequisites and leaving missing ones unlinked", () => {
    const debugging = hb.pages.get("01-foundations/02-debugging")!;
    expect(debugging.header.readingTime).toBe("10 minutes");
    expect(debugging.header.summary).toBe("Find causes.");
    expect(debugging.header.prerequisites).toEqual([
      {
        title: "Reading",
        slug: "01-foundations/01-reading",
        href: "/handbook/01-foundations/01-reading",
      },
      { title: "Gone", slug: null, href: null },
    ]);
    const exercise = hb.pages.get("07-practice/01-bisect")!;
    expect(exercise.level).toBe("1 Foundation");
    expect(exercise.readingTime).toBe("2 to 3 hours");
    expect(exercise.header.prerequisites[0]?.href).toBe("/handbook/01-foundations/02-debugging");
    expect(hb.pages.get("how-to-use-this")!.header.prerequisitesText).toBe("None");
    expect(hb.pages.get("01-foundations/01-reading")!.summary).toBe(
      "First paragraph is the summary.",
    );
  });

  it("splits the README into lead, intro, reading paths and the rest", () => {
    const { home } = hb.tree;
    expect(home.title).toBe("Fixture handbook");
    expect(home.lead).toContain("Lead paragraph");
    expect(home.intro.map((b) => b.id)).toEqual(["who-this-is-for"]);
    expect(home.paths).toHaveLength(1);
    expect(home.paths[0]!.id).toBe("a-two-week-path");
    expect(home.paths[0]!.intro).toBe("Path intro.");
    expect(home.paths[0]!.steps.map((s) => s.id)).toEqual(["week-1-start", "week-2-go-on"]);
    expect(home.pathsOverview.map((b) => b.id)).toEqual(["reading-paths"]);
    expect(home.more.map((b) => b.id)).toEqual(["after-the-paths", "skills-matrix"]);
  });

  it("orders every page for previous and next, section READMEs excluded", () => {
    expect(hb.order.map((e) => e.slug)).toEqual([
      "how-to-use-this",
      "01-foundations/01-reading",
      "01-foundations/02-debugging",
      "07-practice/01-bisect",
      "07-practice/reading-list",
      "12-new-folder/01-new",
      "templates/adr",
    ]);
  });
});

describe("buildHandbook on entries the Dirent cannot classify", () => {
  // Under OneDrive, cloud placeholder files are reparse points that readdirSync({ withFileTypes })
  // can report as neither a file nor a directory. The walk must ask statSync instead.
  let root: string;

  const write = (file: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };

  /** A Dirent that answers false to every type question, as a placeholder can. */
  const unknown = (entry: fs.Dirent): fs.Dirent =>
    Object.assign(Object.create(entry) as fs.Dirent, {
      isFile: () => false,
      isDirectory: () => false,
      isSymbolicLink: () => false,
    });

  beforeAll(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "hoist-handbook-placeholder-"));
    write("README.md", "# Fixture handbook\n");
    write("01-foundations/01-reading.md", "# Reading code\n\nText.\n");
    write("08-system-design/01-approaching.md", "# Approaching a design\n\nText.\n");
    write("08-system-design/02-scale.md", "# From one box to many\n\nText.\n");
  });

  afterAll(() => {
    vi.restoreAllMocks();
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("includes placeholder files and folders, and skips entries stat cannot read", () => {
    const realReaddir = fs.readdirSync.bind(fs) as (dir: string, opts: object) => fs.Dirent[];
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const readdir = vi.spyOn(fs, "readdirSync").mockImplementation(((
      dir: fs.PathLike,
      opts?: unknown,
    ) => {
      const entries = realReaddir(String(dir), opts as object);
      if (!(opts as { withFileTypes?: boolean } | undefined)?.withFileTypes) return entries;
      // Every entry under 08-system-design (and the folder itself) is "neither".
      const out = entries.map((e) =>
        e.name === "08-system-design" || String(dir).endsWith("08-system-design") ? unknown(e) : e,
      );
      // A placeholder that vanished between readdir and stat: skipped with a warning.
      if (String(dir).endsWith("08-system-design")) {
        out.push(
          unknown(Object.assign(Object.create(entries[0]!) as fs.Dirent, { name: "03-gone.md" })),
        );
      }
      return out;
    }) as unknown as typeof fs.readdirSync);

    const hb = buildHandbook(root);
    readdir.mockRestore();

    expect(hb.tree.sections.map((s) => s.id)).toEqual(["01-foundations", "08-system-design"]);
    expect(hb.tree.sections[1]!.chapters.map((c) => c.slug)).toEqual([
      "08-system-design/01-approaching",
      "08-system-design/02-scale",
    ]);
    expect(hb.pages.has("08-system-design/03-gone")).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("03-gone.md"));
    warn.mockRestore();
  });
});

describe("rendering", () => {
  const files = new Map([
    ["README.md", "index"],
    ["02-design/01-designing-for-change.md", "02-design/01-designing-for-change"],
    ["08-system-design/02-next.md", "08-system-design/02-next"],
  ]);
  const render = async (md: string) =>
    renderToStaticMarkup(await renderMarkdown(md, "08-system-design/01-x.md", files));

  it("rewrites relative links, keeps absolute ones and unlinks missing targets", async () => {
    const html = await render(
      [
        "See [change](../02-design/01-designing-for-change.md#boundaries),",
        "[next](02-next.md), [home](../README.md#an-18-week-path), [try](#try-it),",
        "[MDN](https://developer.mozilla.org/), [term](/reference/recursion)",
        "and [a missing page](../02-design/99-gone.md) and [the spec](../../SPEC.md).",
      ].join("\n"),
    );
    expect(html).toContain('href="/handbook/02-design/01-designing-for-change#boundaries"');
    expect(html).toContain('href="/handbook/08-system-design/02-next"');
    expect(html).toContain('href="/handbook#an-18-week-path"');
    expect(html).toContain('href="#try-it"');
    expect(html).toContain('href="https://developer.mozilla.org/"');
    expect(html).toContain('href="/reference/recursion"');
    expect(html).toContain("and a missing page and the spec.");
    expect(html).not.toContain("99-gone");
    expect(html).not.toContain("SPEC.md");
  });

  it("gives headings ids, demotes H1s and shows raw HTML as text", async () => {
    const html = await render("# ADR <number>: a title\n\n## Try it\n\n## Try it\n");
    expect(html).toContain(
      '<h2 class="mt-10 mb-3 text-2xl font-bold scroll-mt-24" id="adr-number-a-title">ADR &lt;number&gt;: a title</h2>',
    );
    expect(html).toContain('id="try-it"');
    expect(html).toContain('id="try-it-1"');
    expect(html).not.toContain("<h1");
  });

  it("renders GFM tables, task lists and code blocks that scroll", async () => {
    const html = await render(
      [
        "| a | b |",
        "|---|---|",
        "| 1 | 2 |",
        "",
        "- [ ] Not yet",
        "- [x] Done",
        "",
        "```ts",
        "const answer: number = 42; // a long line that will not fit on a phone screen",
        "```",
        "",
        "```",
        "+------+     +------+",
        "| host | --> | box  |",
        "+------+     +------+",
        "```",
      ].join("\n"),
    );
    expect(html).toContain("<table");
    expect(html).toContain('data-checklist=""');
    expect(html).toContain('data-checked="false"');
    expect(html).toContain('data-checked="true"');
    expect(html).toMatch(
      /<pre class="[^"]*overflow-x-auto[^"]*whitespace-pre"[^>]*data-language="ts"[^>]*tabindex="0"/,
    );
    expect(html).toContain('class="text-syntax-keyword"');
    expect(html).toContain("| host | --&gt; | box  |");
  });

  it("matches the loader's table of contents ids on real chapters", async () => {
    for (const slug of ["08-system-design/01-approaching-a-design", "07-practice"]) {
      const page = getChapter(slug);
      if (!page) continue; // the docs folder is being rewritten; nothing to compare
      const html = renderToStaticMarkup(await renderMarkdown(page.body, page.file, new Map()));
      const ids = [...html.matchAll(/<h[23][^>]* id="([^"]+)"/g)].map((m) => m[1]);
      expect(ids).toEqual(page.headings.map((h) => h.id));
    }
  }, 60_000); // reads the real docs/ and renders with Shiki: slow on a loaded machine
});

// The real tree is ~200 files under OneDrive (placeholders hydrate on first read): allow time.
describe("the real docs folder", { timeout: 60_000 }, () => {
  it("has the known sections, each with pages, and a home", () => {
    const tree = getHandbookTree();
    const ids = tree.sections.map((s) => s.id);
    for (const id of [
      "start",
      "01-foundations",
      "07-practice",
      "08-system-design",
      "09-system-design-case-studies",
      "10-ai-engineering",
      "11-ai-system-design",
      "templates",
    ]) {
      expect(ids).toContain(id);
    }
    for (const section of tree.sections) expect(section.chapters.length).toBeGreaterThan(0);
    expect(tree.home.title.length).toBeGreaterThan(0);
  });

  it("has unique slugs that all resolve, without the home", () => {
    const slugs = getAllSlugs();
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs).not.toContain("index");
    expect(slugs).toContain("how-to-use-this");
    expect(slugs).toContain("07-practice");
    for (const slug of slugs) {
      const found = getChapter(slug) ?? getHandbookTree().sections.find((s) => s.id === slug);
      expect(found, slug).toBeTruthy();
    }
  });

  it("has no table row with more cells than its header (an unescaped | in a code span)", () => {
    // GFM splits a row at every unescaped pipe, code spans included, and drops the cells past
    // the header's count: `a || b` in a cell loses the rest of the row. Write `\|\|` instead.
    const problems: string[] = [];
    for (const page of getHandbook().pages.values()) {
      const lines = page.body.replace(/^(`{3,}|~{3,}).*\n[\s\S]*?^\1.*$/gm, "").split("\n");
      for (let i = 1; i < lines.length; i++) {
        if (!/^\s*\|?\s*:?-{3,}:?\s*\|/.test(lines[i]!) || !lines[i - 1]!.includes("|")) continue;
        const width = tableCells(lines[i - 1]!).length;
        for (let j = i + 1; j < lines.length && lines[j]!.includes("|"); j++) {
          if (tableCells(lines[j]!).length > width) problems.push(`${page.file}: ${lines[j]}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it("gives every page a title and a summary, and chains previous and next", () => {
    const tree = getHandbookTree();
    for (const section of tree.sections) {
      for (const entry of section.chapters) {
        expect(entry.title, entry.slug).not.toBe("");
        expect(entry.summary.length, entry.slug).toBeGreaterThan(0);
      }
    }
    // The chain starts at the first section's page, which has no previous.
    const start = tree.sections[0]!;
    expect(getNeighbours(start.id).previous).toBeNull();
    const first = start.chapters[0]!;
    expect(getNeighbours(start.id).next?.slug).toBe(first.slug);
    expect(getNeighbours(first.slug).previous?.slug).toBe(start.id);
  });

  it("agrees on previous and next everywhere: when A's next is B, B's previous is A", () => {
    // Regression: a section page's next was its first page, whose previous was the last page of
    // the section before, so the two links disagreed at every section boundary.
    const slugs = getAllSlugs();
    let visited = 0;
    for (const slug of slugs) {
      const { previous, next } = getNeighbours(slug);
      expect(previous ?? next, slug).not.toBeNull();
      if (next) expect(getNeighbours(next.slug).previous?.slug, slug).toBe(slug);
      if (previous) expect(getNeighbours(previous.slug).next?.slug, slug).toBe(slug);
      visited++;
    }
    expect(visited).toBe(slugs.length);
    // Every served page is on the chain, so following Next from the start visits them all.
    const seen = new Set<string>();
    for (let at: string | undefined = getHandbookTree().sections[0]!.id; at;) {
      seen.add(at);
      at = getNeighbours(at).next?.slug;
    }
    expect([...seen].sort()).toEqual([...slugs].sort());
  });
});
