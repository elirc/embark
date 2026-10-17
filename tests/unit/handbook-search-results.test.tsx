/**
 * The /handbook/search results island (components/handbook/SearchResults.tsx): the query from
 * the URL, results grouped by page with section links, section and kind filters written back to
 * the URL, the empty state, and arrow-key movement between result links.
 */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetHandbookIndexForTests } from "@/lib/handbook/search";
import {
  buildHandbookSearchDocs,
  serializeHandbookIndex,
  type HandbookSearchSource,
} from "@/lib/handbook/search-build";

let search = new URLSearchParams();
vi.mock("next/navigation", () => ({ useSearchParams: () => search }));

const { SearchResults } = await import("@/components/handbook/SearchResults");

const page = (
  slug: string,
  title: string,
  body: string,
  kind: HandbookSearchSource["kind"] = "chapter",
): HandbookSearchSource => ({
  slug,
  href: `/handbook/${slug}`,
  file: `${slug}.md`,
  section: slug.split("/")[0]!,
  number: 1,
  kind,
  title,
  summary: `${title} summary.`,
  body,
});

const JSON_INDEX = serializeHandbookIndex(
  buildHandbookSearchDocs([
    page("08-system-design/04-caching", "Caching and invalidation", "## Cache keys\n\nKeys.\n"),
    page("04-systems/01-performance", "Performance", "## Caching layers\n\nCaching.\n"),
    page("07-practice/09-cache", "Exercise: add a caching layer", "## Goal\n\nGo.\n", "exercise"),
  ]).file,
);

const SECTIONS = [
  { id: "04-systems", title: "Systems" },
  { id: "07-practice", title: "Practice" },
  { id: "08-system-design", title: "System design" },
];

beforeEach(() => {
  resetHandbookIndexForTests();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON_INDEX, { status: 200 })),
  );
  vi.spyOn(window.history, "replaceState").mockImplementation(() => {});
});
afterEach(() => vi.unstubAllGlobals());

async function renderWith(query: string) {
  search = new URLSearchParams(query);
  render(<SearchResults sections={SECTIONS} />);
  await waitFor(() =>
    expect(screen.getByTestId("handbook-search")).toHaveAttribute("data-ready", "true"),
  );
}

describe("handbook search results", () => {
  it("echoes the query and lists pages with their matched sections", async () => {
    await renderWith("q=caching");
    expect(screen.getByRole("searchbox", { name: "Search the handbook" })).toHaveValue("caching");
    expect(screen.getByTestId("handbook-search-echo")).toHaveTextContent(
      "3 pages match “caching”.",
    );
    const results = screen.getAllByTestId("handbook-search-result");
    expect(results[0]).toHaveAttribute("data-slug", "08-system-design/04-caching");
    expect(within(results[0]!).getByRole("link").querySelector("mark")).toHaveTextContent(
      "Caching",
    );
    const performance = results.find(
      (r) => r.getAttribute("data-slug") === "04-systems/01-performance",
    )!;
    expect(within(performance).getByRole("link", { name: /layers/ })).toHaveAttribute(
      "href",
      "/handbook/04-systems/01-performance#caching-layers",
    );
  });

  it("filters by section and kind, writing the filters to the URL", async () => {
    await renderWith("q=caching");
    const filters = screen.getByTestId("handbook-search-filters");
    fireEvent.click(within(filters).getByRole("button", { name: /^System design/ }));
    expect(window.history.replaceState).toHaveBeenLastCalledWith(
      null,
      "",
      "/handbook/search?q=caching&section=08-system-design",
    );
    expect(screen.getAllByTestId("handbook-search-result").map((r) => r.dataset.slug)).toEqual([
      "08-system-design/04-caching",
    ]);
    expect(screen.getByTestId("handbook-search-echo")).toHaveTextContent("in System design");
    fireEvent.click(within(filters).getByRole("button", { name: "All sections" }));
    fireEvent.click(within(filters).getByRole("button", { name: /^Exercises/ }));
    expect(screen.getAllByTestId("handbook-search-result").map((r) => r.dataset.slug)).toEqual([
      "07-practice/09-cache",
    ]);
    expect(window.history.replaceState).toHaveBeenLastCalledWith(
      null,
      "",
      "/handbook/search?q=caching&kind=exercise",
    );
  });

  it("shows a teaching empty state", async () => {
    await renderWith("q=xyzzyqq");
    expect(screen.getByTestId("handbook-search-echo")).toHaveTextContent(
      "No pages match “xyzzyqq”.",
    );
    expect(screen.getByTestId("handbook-search-empty")).toHaveTextContent("Try fewer");
  });

  it("moves between result links with the arrow keys", async () => {
    await renderWith("q=caching");
    const input = screen.getByRole("searchbox", { name: "Search the handbook" });
    const links = screen
      .getByTestId("handbook-search-results")
      .querySelectorAll<HTMLAnchorElement>("a[data-result-link]");
    act(() => input.focus());
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(document.activeElement).toBe(links[0]);
    fireEvent.keyDown(links[0]!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(links[1]);
    fireEvent.keyDown(links[1]!, { key: "End" });
    expect(document.activeElement).toBe(links[links.length - 1]);
    fireEvent.keyDown(document.activeElement!, { key: "Home" });
    fireEvent.keyDown(links[0]!, { key: "ArrowUp" });
    expect(document.activeElement).toBe(input);
  });
});
