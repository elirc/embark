/**
 * Review pass (workspace): the editor skeleton takes the shape of the code it stands in for, the
 * console drops its empty box when the program only threw, the pane layout's tabs are in the
 * server HTML and its panes contain what is positioned inside them.
 */
import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { ConsolePanel } from "@/components/workspace/ConsolePanel";
import { PaneLayout } from "@/components/workspace/PaneLayout";
import { EDITOR_NOTE_CLASSES, EditorSkeleton } from "@/lib/editor/EditorSkeleton";
import { leadingColumns } from "@/lib/editor/indent";
import type { RuntimeError } from "@/lib/runner/types";

describe("EditorSkeleton", () => {
  it("draws one line per line of code, indented like it, with the note's caption", () => {
    const { container } = render(
      <EditorSkeleton code={"function f() {\n  return 1;\n\n}"} fontSize={16} tabWidth={2} />,
    );
    const box = container.querySelector("[data-testid=editor-skeleton] > div")!;
    expect(box).toHaveStyle({ fontSize: "16px" });
    const rows = [...box.children].slice(1); // after the gutter
    expect(rows).toHaveLength(4);
    const style = rows[1]!.getAttribute("style") ?? "";
    expect(style).toContain("padding-left: calc(");
    expect(style).toContain("2ch");
    expect(style).toContain("43px");
    expect(rows[1]).toHaveTextContent("return 1;");
    expect(rows[2]!.querySelector("span")).toBeNull(); // a blank line keeps its height only
    expect(screen.getByText("Loading the editor…")).toHaveClass(...EDITOR_NOTE_CLASSES.split(" "));
  });

  it("has no caption for a read-only editor and fills only when asked", () => {
    const { container } = render(<EditorSkeleton code="x" caption={false} height="12rem" />);
    expect(screen.queryByText("Loading the editor…")).toBeNull();
    expect(container.querySelector("[data-testid=editor-skeleton]")).not.toHaveStyle({
      height: "100%",
    });
  });

  it("counts leading columns with tab stops", () => {
    expect(leadingColumns("    x", 2)).toBe(4);
    expect(leadingColumns("\tx", 4)).toBe(4);
    expect(leadingColumns(" \tx", 4)).toBe(4);
    expect(leadingColumns("x  ", 2)).toBe(0);
  });
});

describe("ConsolePanel", () => {
  const error: RuntimeError = { kind: "runtime", name: "ReferenceError", message: "x" };

  it("shows a thrown program's error without an empty output box", () => {
    render(<ConsolePanel entries={[]} errors={[error]} files={{}} status="done" />);
    const output = screen.getByTestId("console-output");
    expect(output).toHaveTextContent("Nothing was printed before the error.");
    expect(output).not.toHaveClass("min-h-16");
    expect(screen.getByTestId("error-card")).toBeInTheDocument();
  });

  it("keeps the placeholder's type while running", () => {
    render(<ConsolePanel entries={[]} errors={[]} files={{}} status="running" />);
    expect(screen.getByText("Running…")).toHaveClass("font-sans", "text-sm", "text-muted");
  });
});

describe("PaneLayout", () => {
  beforeAll(() => {
    // jsdom has no matchMedia: a wide window.
    window.matchMedia ??= ((query: string) => ({
      matches: false,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    })) as unknown as typeof window.matchMedia;
  });

  it("renders its tabs at every width (CSS hides them from 900 px) and contains its panes", () => {
    render(
      <PaneLayout
        panes={[
          { id: "a", label: "A", content: <span className="sr-only">hidden text</span> },
          { id: "b", label: "B", content: "b" },
        ]}
        activeTab="a"
        onTabChange={() => {}}
        defaultSizes={[50, 50]}
        tabsLabel="Workspace"
        resizable
      />,
    );
    const tabs = screen.getByRole("tablist", { name: "Workspace" });
    expect(tabs).toHaveClass("min-[900px]:hidden");
    const pane = screen.getByText("hidden text").closest("[data-pane]")!;
    expect(pane).toHaveClass("relative", "overscroll-contain");
    // A 16 px separator whose ::before reaches 4 px over each pane: a 24 px target.
    expect(screen.getByTestId("pane-separator")).toHaveClass("w-4", "before:-inset-x-1");
  });
});
