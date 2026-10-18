/**
 * Learner-UI test pass (full e2e run, visualizer-a11y on /dev/visualizer?example=event-loop):
 * the visualizer's read-only code view scrolls inside its explicit 18rem box, and axe's
 * scrollable-region-focusable rule found no keyboard way in, because CodeMirror gives the
 * scroller `tabindex="-1"` and axe does not count a contenteditable as focusable. A read-only
 * editor's content now carries `tabindex="0"`; an editable one is unchanged (one tab stop each).
 */
import { act, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CodeEditor from "@/lib/editor/CodeEditor";

const files = { "main.js": Array.from({ length: 40 }, (_, i) => `console.log(${i});`).join("\n") };

async function content(readOnly: boolean) {
  const { container, unmount } = render(
    <CodeEditor
      files={files}
      activeFile="main.js"
      label="Code"
      readOnly={readOnly}
      height="18rem"
    />,
  );
  await act(async () => {});
  const el = container.querySelector(".cm-content");
  const scroller = container.querySelector(".cm-scroller");
  const tabStops = container.querySelectorAll('[tabindex="0"]').length;
  return { el, scroller, tabStops, unmount };
}

describe("read-only editors are keyboard reachable", () => {
  it("a read-only editor's content is a tab stop, its scroller is not", async () => {
    const { el, scroller, tabStops, unmount } = await content(true);
    expect(el).toHaveAttribute("tabindex", "0");
    expect(scroller).not.toHaveAttribute("tabindex", "0");
    expect(tabStops).toBe(1);
    unmount();
  });

  it("an editable editor keeps CodeMirror's own attributes", async () => {
    const { el, unmount } = await content(false);
    expect(el).toHaveAttribute("contenteditable", "true");
    expect(el).not.toHaveAttribute("tabindex");
    unmount();
  });
});
