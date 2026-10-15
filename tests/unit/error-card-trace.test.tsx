/**
 * Milestone 12: the error card keeps the top frame's place and adds a collapsed "Show full
 * trace" disclosure listing every mapped frame of `RuntimeError.stack`.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ErrorCard } from "@/components/workspace/ErrorCard";
import type { RuntimeError } from "@/lib/runner/types";

const files = {
  "main.js": "import { orderTotal } from './cart.js';\n",
  "cart.js": "export function lineTotal(item) {\n  return item.price * item.qty;\n}\n",
};

const error: RuntimeError = {
  kind: "runtime",
  name: "TypeError",
  message: "Cannot read properties of undefined (reading 'price')",
  file: "cart.js",
  line: 2,
  column: 15,
  stack:
    "TypeError: Cannot read properties of undefined (reading 'price')\n    at lineTotal (cart.js:2:15)\n    at orderTotal (main.js:6:14)\n    at main.js:15:23",
};

/** jsdom does not toggle <details> on a summary click; do what the browser does. */
function toggle(details: HTMLElement) {
  (details as HTMLDetailsElement).open = !(details as HTMLDetailsElement).open;
  fireEvent(details, new Event("toggle"));
}

describe("ErrorCard full trace", () => {
  it("keeps the top frame summary and starts with the trace collapsed", () => {
    render(<ErrorCard error={error} files={files} />);
    expect(screen.getByText("At cart.js, line 2, column 15")).toBeInTheDocument();
    const details = screen.getByTestId("error-trace");
    expect(details).not.toHaveAttribute("open");
    const summary = within(details).getByText(/Show full trace/);
    expect(summary.tagName).toBe("SUMMARY");
    expect(summary).toHaveTextContent("Show full trace (3 frames)");
    expect(summary).toHaveAttribute("aria-expanded", "false");
  });

  it("expands to every frame, newest first, and collapses again", () => {
    render(<ErrorCard error={error} files={files} />);
    const details = screen.getByTestId("error-trace");
    toggle(details);
    const summary = details.querySelector("summary")!;
    expect(summary).toHaveAttribute("aria-expanded", "true");
    expect(summary).toHaveTextContent("Hide full trace (3 frames)");
    const list = screen.getByRole("list", { name: "Stack trace, newest call first" });
    const items = within(list).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual([
      "at lineTotal (cart.js:2:15)",
      "at orderTotal (main.js:6:14)",
      "at main.js:15:23",
    ]);
    expect(items[1]).toHaveAttribute("data-file", "main.js");
    expect(items[1]).toHaveAttribute("data-line", "6");
    toggle(details);
    expect(summary).toHaveAttribute("aria-expanded", "false");
    expect(summary).toHaveTextContent("Show full trace (3 frames)");
  });

  it("says frame for a single frame", () => {
    render(
      <ErrorCard
        error={{ ...error, stack: "TypeError: x\n    at main.js:1:1", message: "x" }}
        files={files}
      />,
    );
    expect(screen.getByTestId("error-trace").querySelector("summary")).toHaveTextContent(
      "Show full trace (1 frame)",
    );
  });

  it("has no trace disclosure without frames (syntax errors, timeouts)", () => {
    render(
      <ErrorCard
        error={{
          kind: "syntax",
          name: "SyntaxError",
          message: "Unexpected token",
          file: "main.js",
          line: 1,
          stack: "SyntaxError: Unexpected token",
        }}
        files={files}
      />,
    );
    render(
      <ErrorCard error={{ kind: "timeout", name: "Timeout", message: "slow" }} files={files} />,
    );
    expect(screen.queryByTestId("error-trace")).toBeNull();
    expect(screen.getAllByTestId("error-card")).toHaveLength(2);
  });
});
