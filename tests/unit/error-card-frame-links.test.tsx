/**
 * Follow-up: inside a host with an editor (`FrameLinksContext`), every stack frame in a file the
 * editor can show is a button that opens that file at the frame's line; elsewhere frames stay
 * plain text. `CodeEditorHandle.revealLine` does the editor side.
 */
import { act, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  ErrorCard,
  frameLinkLabel,
  FrameLinksContext,
  useEditorFrameLinks,
  type FrameLinks,
} from "@/components/workspace/ErrorCard";
import CodeEditor, { type CodeEditorHandle } from "@/lib/editor/CodeEditor";
import { traceFrames } from "@/lib/runner/format";
import { ModuleTable } from "@/lib/runner/sandbox/stack";
import type { RuntimeError } from "@/lib/runner/types";

const files = {
  "main.js":
    "import { lineTotal } from './cart.js';\n\nfunction orderTotal(items) {\n  let total = 0;\n  for (const item of items) {\n    total += lineTotal(item);\n  }\n  return total;\n}\n",
  "cart.js": "export function lineTotal(item) {\n  return item.price * quantity;\n}\n",
};

const error: RuntimeError = {
  kind: "runtime",
  name: "ReferenceError",
  message: "quantity is not defined",
  file: "cart.js",
  line: 2,
  column: 23,
  stack:
    "ReferenceError: quantity is not defined\n    at lineTotal (cart.js:2:23)\n    at orderTotal (main.js:6:14)\n    at helper.js:1:1",
};

function open() {
  const details = screen.getByTestId("error-trace") as HTMLDetailsElement;
  details.open = true;
  fireEvent(details, new Event("toggle"));
  return details;
}

describe("stack mapping feeds the frame links", () => {
  it("maps blob frames to learner files and lines the error card can parse back", () => {
    const table = new ModuleTable();
    table.add("blob:null/aaa", { file: "main.js", edits: [] });
    table.add("blob:null/bbb", { file: "cart.js", edits: [] });
    const frames = table.learnerFrames(
      [
        "ReferenceError: quantity is not defined",
        "    at lineTotal (blob:null/bbb:2:23)",
        "    at orderTotal (blob:null/aaa:6:14)",
        "    at about:srcdoc:10:5",
        "    at blob:null/aaa:12:3",
      ].join("\n"),
    );
    expect(frames).toEqual([
      { fn: "lineTotal", file: "cart.js", line: 2, column: 23 },
      { fn: "orderTotal", file: "main.js", line: 6, column: 14 },
      { fn: undefined, file: "main.js", line: 12, column: 3 },
    ]);
    const stack = table.traceLines(
      "Error\n    at lineTotal (blob:null/bbb:2:23)\n    at blob:null/aaa:12:3",
    );
    expect(traceFrames(stack).map(({ file, line, column }) => ({ file, line, column }))).toEqual([
      { file: "cart.js", line: 2, column: 23 },
      { file: "main.js", line: 12, column: 3 },
    ]);
    expect(frameLinkLabel({ file: "main.js", line: 4 })).toBe("Go to main.js line 4");
  });
});

describe("ErrorCard frame links", () => {
  it("frames are plain text without a host editor", () => {
    render(<ErrorCard error={error} files={files} />);
    open();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryByTestId("error-trace-link")).toBeNull();
  });

  it("frames in the editor's files are named buttons that reveal their line", () => {
    const reveal = vi.fn();
    const links: FrameLinks = { has: (f) => f in files, reveal };
    render(
      <FrameLinksContext value={links}>
        <ErrorCard error={error} files={files} />
      </FrameLinksContext>,
    );
    open();
    const list = screen.getByRole("list", { name: "Stack trace, newest call first" });
    const items = within(list).getAllByRole("listitem");
    // The list still reads as the trace; only the frames in learner files are buttons.
    expect(items.map((li) => li.textContent)).toEqual([
      "at lineTotal (cart.js:2:23)",
      "at orderTotal (main.js:6:14)",
      "at helper.js:1:1",
    ]);
    const buttons = within(list).getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual([
      "Go to cart.js line 2",
      "Go to main.js line 6",
    ]);
    expect(within(items[2]!).queryByRole("button")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Go to main.js line 6" }));
    expect(reveal).toHaveBeenCalledWith("main.js", 6, 14);
    // A real <button>: Enter and Space activate it natively; it is in the tab order.
    expect(buttons[0]!.tagName).toBe("BUTTON");
    expect(buttons[0]).toHaveAttribute("type", "button");
  });

  it("useEditorFrameLinks selects the host's tab, then reveals the line on the next frame", () => {
    const calls: string[] = [];
    const revealLine = vi.fn(() => calls.push("reveal"));
    const handle = { current: { revealLine } as unknown as CodeEditorHandle };
    const raf = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0);
      return 0;
    });
    const { result } = renderHook(() =>
      useEditorFrameLinks(handle, ["main.js", "cart.js"], (file) => calls.push(`select ${file}`)),
    );
    const links = result.current;
    expect(links.has("cart.js")).toBe(true);
    expect(links.has("helper.js")).toBe(false);
    links.reveal("cart.js", 2, 23);
    expect(calls).toEqual(["select cart.js", "reveal"]);
    expect(revealLine).toHaveBeenCalledWith("cart.js", 2, 23);
    links.reveal("helper.js", 1);
    expect(calls).toHaveLength(2);
    expect(raf).toHaveBeenCalledTimes(1);
  });
});

describe("CodeEditorHandle.revealLine", () => {
  it("opens the file, puts the cursor on the line and focuses the editor", async () => {
    // jsdom has no layout; CodeMirror measures ranges when it scrolls.
    Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;
    Range.prototype.getBoundingClientRect ??= () => new DOMRect();
    const handle = createRef<CodeEditorHandle | null>() as { current: CodeEditorHandle | null };
    render(
      <CodeEditor files={files} activeFile="main.js" label="Code editor" handleRef={handle} />,
    );
    await act(async () => {});
    const view = handle.current!.view()!;
    const cursorLine = () => view.state.doc.lineAt(view.state.selection.main.head).number;

    act(() => handle.current!.revealLine("main.js", 6, 14));
    expect(cursorLine()).toBe(6);
    expect(view.state.selection.main.head - view.state.doc.line(6).from).toBe(13);
    expect(view.hasFocus).toBe(true);

    // Another file: its text is shown, cursor at the first non-space character without a column.
    act(() => handle.current!.revealLine("cart.js", 2));
    expect(view.state.doc.toString()).toBe(files["cart.js"]);
    expect(cursorLine()).toBe(2);
    expect(view.state.selection.main.head - view.state.doc.line(2).from).toBe(2);

    // Out of range lines clamp; unknown files are ignored.
    act(() => handle.current!.revealLine("cart.js", 99));
    expect(cursorLine()).toBe(view.state.doc.lines);
    act(() => handle.current!.revealLine("nope.js", 1));
    expect(view.state.doc.toString()).toBe(files["cart.js"]);

    // Back to the first file: its own state (and history) is kept.
    act(() => handle.current!.revealLine("main.js", 1));
    expect(view.state.doc.toString()).toBe(files["main.js"]);
  });
});

// Learner-UI test pass: a callback and the function around it on one line gave two buttons with
// the same name ("Go to util.js line 2" twice); the column tells them apart, only when needed.
describe("frame link names on a shared line", () => {
  it("adds the column only to frames that share a file and line", () => {
    const sameLine: RuntimeError = {
      ...error,
      stack: "TypeError: x\n    at util.js:2:30\n    at total (util.js:2:15)\n    at main.js:5:13",
    };
    const reveal = vi.fn();
    const twoFiles = { "main.js": "", "util.js": "" };
    render(
      <FrameLinksContext value={{ has: (f) => f in twoFiles, reveal }}>
        <ErrorCard error={sameLine} files={twoFiles} />
      </FrameLinksContext>,
    );
    open();
    expect(
      screen.getAllByTestId("error-trace-link").map((b) => b.getAttribute("aria-label")),
    ).toEqual([
      "Go to util.js line 2, column 30",
      "Go to util.js line 2, column 15",
      "Go to main.js line 5",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Go to util.js line 2, column 15" }));
    expect(reveal).toHaveBeenCalledWith("util.js", 2, 15);
    expect(frameLinkLabel({ file: "a.js", line: 1, column: 4 })).toBe("Go to a.js line 1");
    expect(frameLinkLabel({ file: "a.js", line: 1, column: 4 }, true)).toBe(
      "Go to a.js line 1, column 4",
    );
  });
});
