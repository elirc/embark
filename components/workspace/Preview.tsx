"use client";

import { useEffect, useId, type ReactNode } from "react";
import type { RunMode } from "@/lib/content/schemas";
import type { PreviewRunner } from "@/lib/workspace/use-runner";

/**
 * The visible result of dom and canvas runs. The sandbox frame mounts inside; for canvas runs
 * the description built from the recorded helper calls is the frame's accessible description
 * and a visible caption (SPEC 5.18).
 */
export function Preview({
  runner,
  mode,
  className = "",
  size = "square",
  emptyText,
  placeholder,
  actions,
}: {
  runner: PreviewRunner;
  mode: RunMode;
  className?: string;
  /** "square" keeps the 400 x 400 stage proportions; "fill" takes the parent's height. */
  size?: "square" | "fill";
  emptyText?: string;
  /**
   * Milestone 12 (performance round 2): what the frame shows before the first run, with its
   * description (the landing tutorial's pre-drawn starting picture). Replaced by the real frame
   * as soon as a run starts.
   */
  placeholder?: { content: ReactNode; description: string };
  /**
   * Canvas runs: controls beside the description (Replay, review pass). Passed at all (even
   * `null` until a run has finished), the row keeps a button's height from the start, so a
   * control that appears after a run moves nothing.
   */
  actions?: ReactNode;
}) {
  const { state, attachFrame } = runner;
  const descriptionId = useId();
  const showPlaceholder = state.status === "idle" && placeholder !== undefined;
  const description =
    mode === "canvas"
      ? (state.result?.canvasDescription ??
        (state.status === "done"
          ? "Nothing drawn yet."
          : showPlaceholder
            ? placeholder.description
            : null))
      : null;

  // Point the frame (re-created on every run) at the description.
  useEffect(() => {
    const host = document.getElementById(`${descriptionId}-frame`);
    const frame = host?.querySelector("iframe");
    if (frame && description) frame.setAttribute("aria-describedby", descriptionId);
  }, [description, descriptionId, state.runCount]);

  return (
    <figure className={`flex min-h-0 flex-col gap-2 ${className}`}>
      <div
        id={`${descriptionId}-frame`}
        ref={attachFrame}
        className={`relative w-full overflow-hidden rounded-card border border-border bg-[#fff] ${
          size === "square" ? "aspect-square max-h-[70vh]" : "min-h-64 flex-1"
        }`}
        data-testid="preview-frame"
      >
        {showPlaceholder ? placeholder.content : null}
        {state.status === "idle" && emptyText && !showPlaceholder ? (
          <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-[#5b6675]">
            {emptyText}
          </p>
        ) : null}
      </div>
      {mode === "canvas" ? (
        <div
          className={`flex items-start justify-between gap-2 ${actions !== undefined ? "min-h-9" : ""}`}
        >
          <figcaption
            id={descriptionId}
            className="min-w-0 text-sm text-muted"
            data-testid="canvas-description"
          >
            {description ?? "Run the code to draw."}
          </figcaption>
          {actions ? <div className="flex shrink-0 gap-1">{actions}</div> : null}
        </div>
      ) : null}
    </figure>
  );
}
