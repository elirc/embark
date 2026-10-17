import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import {
  initialWorkspace,
  linkErrorReason,
  visibleFiles,
} from "@/components/playground/Playground";
import { inferHelpers } from "@/lib/checker/request";
import { DRAFT_KEY, loadDraft, saveDraft } from "@/lib/playground/draft";
import {
  cleanSnippetName,
  deleteSnippet,
  listSnippets,
  openSnippet,
  packSnippetFiles,
  saveSnippet,
  SNIPPET_META_FILE,
  unpackSnippetFiles,
} from "@/lib/playground/snippets";
import {
  entryFor,
  filesForMode,
  FIXTURES_FILE,
  getTemplate,
  MODE_FILES,
  orderFiles,
  parseFixtures,
  TEMPLATES,
} from "@/lib/playground/templates";
import { resetGuestStoreForTests } from "@/lib/progress/local";
import { decodeShare, encodeShare } from "@/lib/share/encode";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetGuestStoreForTests();
  localStorage.clear();
});

describe("playground templates", () => {
  it("ships blank, pen drawing, DOM starter and fetch with mock data", () => {
    expect(TEMPLATES.map((t) => t.id)).toEqual(["blank", "pen", "dom", "fetch"]);
    expect(getTemplate("pen")!.mode).toBe("canvas");
    expect(inferHelpers(getTemplate("pen")!.files)).toEqual(["hoist/pen"]);
    expect(Object.keys(getTemplate("dom")!.files).sort()).toEqual([
      "index.html",
      "main.js",
      "style.css",
    ]);
    for (const t of TEMPLATES) expect(t.files).toHaveProperty(entryFor(t.files, t.mode));
  });

  it("declares valid fixtures for the mock fetch template", () => {
    const fetchTemplate = getTemplate("fetch")!;
    const { fixtures, error } = parseFixtures(fetchTemplate.files);
    expect(error).toBeUndefined();
    expect(fixtures.map((f) => [f.method, f.url, f.status])).toEqual([
      ["GET", "/planets", 200],
      ["GET", "/planets/pluto", 404],
    ]);
    expect(fetchTemplate.files["main.js"]).toContain('fetch("/planets")');
  });

  it("explains broken fixtures instead of throwing", () => {
    expect(parseFixtures({ [FIXTURES_FILE]: "{ nope" }).error).toMatch(/not valid JSON/);
    expect(parseFixtures({ [FIXTURES_FILE]: '[{ "url": "planets" }]' }).error).toMatch(/at 0\.url/);
    expect(parseFixtures({ [FIXTURES_FILE]: "  " })).toEqual({ fixtures: [] });
    expect(parseFixtures({})).toEqual({ fixtures: [] });
  });

  it("round-trips every template through a share link", async () => {
    for (const t of TEMPLATES) {
      const encoded = await encodeShare({
        mode: t.mode,
        files: t.files,
        helpers: inferHelpers(t.files),
      });
      expect(encoded).toMatch(/^v1\./);
      const decoded = await decodeShare(encoded);
      expect(decoded.mode).toBe(t.mode);
      expect(decoded.files).toEqual(t.files);
    }
  });

  it("adds the files a mode needs when switching, keeping what was written", () => {
    const files = filesForMode({ "main.js": "draw();" }, "dom");
    expect(Object.keys(files).sort()).toEqual(["index.html", "main.js", "style.css"]);
    expect(files["main.js"]).toBe("draw();");
    expect(files["index.html"]).toContain('<script src="main.js">');
    expect(filesForMode(files, "console")).toEqual(files);
    expect(orderFiles({ ...files, [FIXTURES_FILE]: "[]", "util.js": "" }, "dom")).toEqual([
      ...MODE_FILES.dom,
      "util.js",
      FIXTURES_FILE,
    ]);
    expect(entryFor({ "page.html": "" }, "dom")).toBe("page.html");
  });
});

describe("opening the playground", () => {
  it("opens a share link, reports a broken one, then falls back to the draft or blank", async () => {
    const pen = getTemplate("pen")!;
    const link = await encodeShare({ mode: pen.mode, files: pen.files });
    const opened = await initialWorkspace(link);
    expect(opened).toMatchObject({
      fromLink: true,
      linkError: null,
      workspace: { mode: "canvas", files: pen.files },
    });

    const broken = await initialWorkspace("v1.@@@not-base64");
    expect(broken.fromLink).toBe(false);
    expect(broken.linkError).toMatch(/could not be opened/);
    // Review pass: the reason is its own sentence, in plain words.
    expect(broken.linkError).toMatch(/opened\. The link has characters that do not belong in it\./);
    expect(broken.linkError).not.toMatch(/base64/);
    expect(broken.workspace.files).toEqual(getTemplate("blank")!.files);

    saveDraft({
      mode: "dom",
      files: { "index.html": "<p>x</p>" },
      snippetId: "snip-1",
      snippetName: "Mine",
    });
    expect(loadDraft()).toMatchObject({ mode: "dom" });
    const draft = await initialWorkspace("");
    expect(draft.workspace).toEqual({
      mode: "dom",
      files: { "index.html": "<p>x</p>" },
      snippet: { id: "snip-1", name: "Mine" },
    });

    localStorage.setItem(DRAFT_KEY, "{ garbage");
    expect(loadDraft()).toBeNull();
  });
});

describe("snippets", () => {
  const unauthorized = (async () => new Response("{}", { status: 401 })) as unknown as typeof fetch;

  it("keeps the mode in a reserved file", () => {
    const packed = packSnippetFiles({ "main.js": "x" }, "canvas");
    expect(packed[SNIPPET_META_FILE]).toBe('{"mode":"canvas"}');
    expect(unpackSnippetFiles(packed)).toEqual({ files: { "main.js": "x" }, mode: "canvas" });
    expect(unpackSnippetFiles({ "main.js": "x", [SNIPPET_META_FILE]: "bad" }).mode).toBe("console");
    expect(cleanSnippetName("   ")).toBe("Untitled snippet");
    expect(cleanSnippetName("  my   pen  ")).toBe("my pen");
  });

  it("saves on the device for guests (401), lists newest first, updates, opens and deletes", async () => {
    const requests: { url: string; method: string; body?: string }[] = [];
    const fetcher = (async (url: string, init?: RequestInit) => {
      requests.push({ url, method: init?.method ?? "GET", body: init?.body as string | undefined });
      return new Response("{}", { status: 401 });
    }) as unknown as typeof fetch;

    const first = await saveSnippet({
      name: "Square",
      mode: "canvas",
      files: { "main.js": "move(1);" },
      fetcher,
    });
    expect(first.synced).toBe(false);
    expect(requests[0]).toMatchObject({
      url: `/api/code/snippet/${first.snippet.id}`,
      method: "PUT",
    });
    expect(JSON.parse(requests[0]!.body!)).toEqual({
      name: "Square",
      files: { "main.js": "move(1);", [SNIPPET_META_FILE]: '{"mode":"canvas"}' },
    });
    await new Promise((r) => setTimeout(r, 5));
    const second = await saveSnippet({
      name: "Hello",
      mode: "console",
      files: { "main.js": "log" },
      fetcher: unauthorized,
    });

    let list = await listSnippets();
    expect(list.map((s) => s.name)).toEqual(["Hello", "Square"]);
    expect(list[1]).toMatchObject({ mode: "canvas", files: { "main.js": "move(1);" } });

    await saveSnippet({
      id: first.snippet.id,
      name: "Square v2",
      mode: "canvas",
      files: { "main.js": "move(2);" },
      fetcher: unauthorized,
    });
    list = await listSnippets();
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ name: "Square v2", files: { "main.js": "move(2);" } });

    expect(await openSnippet(second.snippet.id, unauthorized)).toMatchObject({
      name: "Hello",
      mode: "console",
    });
    await deleteSnippet(second.snippet.id, unauthorized);
    expect((await listSnippets()).map((s) => s.name)).toEqual(["Square v2"]);
    expect(await openSnippet("missing", unauthorized)).toBeNull();
  });

  it("reports an account save when the API accepts it, and opens account copies", async () => {
    const ok = (async (_url: string, init?: RequestInit) =>
      init?.method === "PUT"
        ? new Response("{}", { status: 200 })
        : new Response(
            JSON.stringify({
              name: "Remote",
              files: packSnippetFiles({ "index.html": "<p>" }, "dom"),
            }),
            { status: 200 },
          )) as unknown as typeof fetch;
    expect((await saveSnippet({ name: "x", mode: "console", files: {}, fetcher: ok })).synced).toBe(
      true,
    );
    expect(await openSnippet("elsewhere", ok)).toMatchObject({ name: "Remote", mode: "dom" });
    const offline = (async () => {
      throw new TypeError("offline");
    }) as unknown as typeof fetch;
    expect(
      (await saveSnippet({ name: "y", mode: "console", files: {}, fetcher: offline })).synced,
    ).toBe(false);
  });
});

describe("playground copy and files per mode (review pass)", () => {
  it("capitalises the decoder's reason and words it plainly", () => {
    expect(linkErrorReason("the link's data is damaged")).toBe("The link's data is damaged.");
    expect(linkErrorReason("the link is not valid base64url")).toBe(
      "The link has characters that do not belong in it.",
    );
    expect(linkErrorReason("this is not a Hoist share link.")).toBe(
      "This is not a Hoist share link.",
    );
  });

  it("gives the page's files no tab in canvas or console mode, and keeps them", () => {
    const files = filesForMode(filesForMode({ "main.js": "draw()" }, "dom"), "canvas");
    expect(Object.keys(files).sort()).toEqual(["index.html", "main.js", "style.css"]);
    expect(visibleFiles(files, "canvas")).toEqual(["main.js"]);
    expect(visibleFiles(files, "console")).toEqual(["main.js"]);
    expect(visibleFiles(files, "dom")).toEqual(["index.html", "style.css", "main.js"]);
    // Files no mode owns (from a share link) and fixtures keep their tabs.
    expect(visibleFiles({ ...files, "data.js": "", [FIXTURES_FILE]: "[]" }, "canvas")).toEqual([
      "main.js",
      "data.js",
      FIXTURES_FILE,
    ]);
  });
});
