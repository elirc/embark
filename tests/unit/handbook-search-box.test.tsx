/**
 * The handbook's sidebar search field (components/handbook/SearchBox.tsx): inline results with
 * highlighted matches, arrows and Enter to open a page or a section, Enter alone for every
 * result, Escape, and "/" to focus the field (but not while typing elsewhere).
 */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetHandbookIndexForTests } from "@/lib/handbook/search";
import { buildHandbookSearchDocs, serializeHandbookIndex } from "@/lib/handbook/search-build";
import type { HandbookSearchSource } from "@/lib/handbook/search-build";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const { SearchBox } = await import("@/components/handbook/SearchBox");

const page = (slug: string, title: string, body: string): HandbookSearchSource => ({
  slug,
  href: `/handbook/${slug}`,
  file: `${slug}.md`,
  section: slug.split("/")[0]!,
  number: 1,
  kind: "chapter",
  title,
  summary: `${title} summary.`,
  body,
});

const JSON_INDEX = serializeHandbookIndex(
  buildHandbookSearchDocs([
    page("08-system-design/04-caching", "Caching and invalidation", "## Cache keys\n\nKeys.\n"),
    page("04-systems/01-performance", "Performance", "## Caching layers\n\nLayers.\n"),
  ]).file,
);

beforeEach(() => {
  push.mockReset();
  // jsdom does not implement scrolling.
  Element.prototype.scrollIntoView = () => {};
  resetHandbookIndexForTests();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON_INDEX, { status: 200 })),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function typeQuery(value: string) {
  render(<SearchBox />);
  const input = screen.getByRole("combobox", { name: "Search the handbook" });
  act(() => input.focus());
  fireEvent.change(input, { target: { value } });
  await waitFor(() => expect(screen.getAllByRole("option").length).toBeGreaterThan(0));
  return input;
}

describe("handbook search box", () => {
  it("lists matching pages with their matched sections, highlighted", async () => {
    const input = await typeQuery("caching");
    const options = screen.getAllByRole("option");
    expect(options.map((o) => o.getAttribute("data-href"))).toEqual([
      "/handbook/08-system-design/04-caching",
      "/handbook/04-systems/01-performance",
      "/handbook/04-systems/01-performance#caching-layers",
      "/handbook/search?q=caching",
    ]);
    expect(options[0]!.querySelector("mark")!.textContent).toBe("Caching");
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("status")).toHaveTextContent("2 pages");
  });

  it("opens the active option with the arrows and Enter", async () => {
    const input = await typeQuery("caching");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    const active = input.getAttribute("aria-activedescendant")!;
    expect(document.getElementById(active)).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(push).toHaveBeenCalledWith("/handbook/04-systems/01-performance#caching-layers");
  });

  it("goes to the results page on Enter with nothing picked; Escape closes, then clears", async () => {
    const input = await typeQuery("caching");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(push).toHaveBeenCalledWith("/handbook/search?q=caching");
    fireEvent.change(input, { target: { value: "cache" } });
    await waitFor(() => expect(input).toHaveAttribute("aria-expanded", "true"));
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input).toHaveAttribute("aria-expanded", "false");
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input).toHaveValue("");
  });

  it('focuses on "/" except while typing in another field', () => {
    render(
      <>
        <textarea aria-label="notes" />
        <SearchBox />
      </>,
    );
    const input = screen.getByRole("combobox", { name: "Search the handbook" });
    // jsdom lays nothing out; pretend the field is visible.
    input.getClientRects = () => [{}] as unknown as DOMRectList;
    const notes = screen.getByRole("textbox", { name: "notes" });
    act(() => notes.focus());
    fireEvent.keyDown(notes, { key: "/" });
    expect(document.activeElement).toBe(notes);
    act(() => notes.blur());
    fireEvent.keyDown(document.body, { key: "/" });
    expect(document.activeElement).toBe(input);
    fireEvent.keyDown(document.body, { key: "/", ctrlKey: true });
    expect(push).not.toHaveBeenCalled();
  });
});
