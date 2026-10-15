"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import type { Files, RunMode } from "@/lib/content/schemas";

// Milestone 12 (performance): the dialog and the visualizer load on first use (warmed when the
// pointer or focus reaches the button), not with the page. The dialog mounts open once loaded,
// so its focus handling is unchanged.
const loadDialog = () => import("./VisualizerDialog");
const VisualizerDialog = dynamic(() => loadDialog().then((m) => m.VisualizerDialog), {
  ssr: false,
});
const warmDialog = () => void loadDialog().catch(() => {});

/**
 * "Visualize" (SPEC 5.4, 5.11): opens the step-through visualizer for the given files, as they
 * are now (a lesson example's edited code, the playground, a challenge attempt).
 */
export function VisualizeButton({
  files,
  mode,
  entry,
  title,
  label = "Visualize",
}: {
  files: Files;
  mode: RunMode;
  entry?: string;
  /** Dialog title; defaults to "Step through the code". */
  title?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  // The files are captured when the dialog opens, so editing behind it changes nothing.
  const [snapshot, setSnapshot] = useState<Files>(files);
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          setSnapshot(files);
          setUsed(true);
          setOpen(true);
        }}
        onPointerEnter={warmDialog}
        onFocus={warmDialog}
        aria-haspopup="dialog"
        data-testid="visualize"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          aria-hidden
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M4 6h10M4 12h16M4 18h7" />
          <circle cx="18" cy="6" r="2" />
        </svg>
        {label}
      </Button>
      {used ? (
        <VisualizerDialog
          open={open}
          onOpenChange={setOpen}
          files={snapshot}
          mode={mode}
          entry={entry}
          title={title}
        />
      ) : null}
    </>
  );
}
