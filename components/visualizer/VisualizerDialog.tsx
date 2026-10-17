"use client";

import * as RadixDialog from "@radix-ui/react-dialog";
import { useRef } from "react";
import { Button } from "@/components/ui/Button";
import type { Files, RunMode } from "@/lib/content/schemas";
import { Visualizer } from "./Visualizer";

/**
 * The visualizer in a dialog (Radix): full screen on phones, a large panel on wider screens.
 * The program is recorded when the dialog opens. Focus moves into the visualizer (so the arrow
 * keys and Space work at once), stays trapped inside, and returns to the opener on close.
 */
export function VisualizerDialog({
  open,
  onOpenChange,
  files,
  mode,
  entry,
  title = "Step through the code",
  description = "Run the program one step at a time and watch its variables, call stack and memory change.",
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  files: Files;
  mode: RunMode;
  entry?: string;
  title?: string;
  description?: string;
}) {
  const opener = useRef<HTMLElement | null>(null);
  const content = useRef<HTMLDivElement | null>(null);
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        {/* Dims in both themes: --hoist-overlay once the shell defines it, else the dark token
            of each theme (foreground in light, background in dark) instead of a light sheet. */}
        <RadixDialog.Overlay
          className="fixed inset-0 z-50 bg-[color:var(--hoist-overlay,light-dark(color-mix(in_srgb,var(--hoist-foreground)_40%,transparent),color-mix(in_srgb,var(--hoist-background)_75%,transparent)))]"
          data-testid="visualizer-overlay"
        />
        <RadixDialog.Content
          ref={content}
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-surface p-3 shadow-xl sm:inset-4 sm:rounded-card sm:border sm:border-border sm:p-5 lg:inset-x-[max(1rem,calc((100vw-80rem)/2))] lg:inset-y-6"
          data-testid="visualizer-dialog"
          onOpenAutoFocus={(event) => {
            opener.current =
              document.activeElement instanceof HTMLElement ? document.activeElement : null;
            event.preventDefault();
            // The visualizer region (or, while it records, the close button).
            const target =
              content.current?.querySelector<HTMLElement>("[data-testid=visualizer-root]") ??
              content.current?.querySelector<HTMLElement>("button");
            target?.focus();
          }}
          onCloseAutoFocus={(event) => {
            const target = opener.current;
            if (target && target.isConnected) {
              event.preventDefault();
              target.focus();
            }
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <RadixDialog.Title className="font-heading text-xl font-bold">
                {title}
              </RadixDialog.Title>
              <RadixDialog.Description className="mt-1 text-sm text-muted">
                {description}
              </RadixDialog.Description>
            </div>
            <RadixDialog.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0"
                aria-label="Close the visualizer"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  aria-hidden
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </Button>
            </RadixDialog.Close>
          </div>
          <div className="mt-3 min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-2">
            {open ? <Visualizer files={files} mode={mode} entry={entry} stickyControls /> : null}
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
