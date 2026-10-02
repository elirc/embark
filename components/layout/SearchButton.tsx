"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState, useSyncExternalStore } from "react";

const subscribeNothing = () => () => {};
const isApple = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/**
 * Opens global search (SPEC 5.14) with a click or Ctrl/Cmd+K.
 * TODO(M8): replace the placeholder dialog body with the MiniSearch-backed search.
 */
export function SearchButton() {
  const [open, setOpen] = useState(false);
  const apple = useSyncExternalStore(subscribeNothing, isApple, () => false);
  const shortcut = apple ? "⌘K" : "Ctrl K";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        aria-keyshortcuts="Control+K Meta+K"
        className="inline-flex h-10 items-center gap-2 rounded-control border border-control-border bg-surface px-2.5 text-sm text-muted hover:text-foreground sm:px-3"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span className="sr-only sm:not-sr-only">Search</span>
        <span className="sr-only">(Ctrl or Cmd + K)</span>
        <kbd aria-hidden className="hidden rounded border border-border px-1.5 text-xs md:inline">
          {shortcut}
        </kbd>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
        <Dialog.Content className="fixed top-[15vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 rounded-card border border-border bg-surface p-6 text-foreground shadow-xl">
          <Dialog.Title className="text-xl font-semibold">Search</Dialog.Title>
          <Dialog.Description className="mt-2 text-muted">
            Search across lessons, projects, challenges and the glossary arrives in milestone 8.
          </Dialog.Description>
          <div className="mt-6 flex justify-end">
            <Dialog.Close className="h-10 rounded-control border border-control-border px-4 text-sm hover:bg-background">
              Close
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
