"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState, useSyncExternalStore } from "react";
import { SearchPalette } from "@/components/search/SearchPalette";

const subscribeNothing = () => () => {};
const isApple = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/**
 * Opens global search (SPEC 5.14) with a click or Ctrl/Cmd+K (anywhere, including the editor).
 * The palette loads the search index the first time it opens.
 */
export function SearchButton() {
  const [open, setOpen] = useState(false);
  const apple = useSyncExternalStore(subscribeNothing, isApple, () => false);
  // True once hydrated, i.e. once the Ctrl/Cmd+K listener below is attached (tests wait on it).
  const hydrated = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  const shortcut = apple ? "⌘K" : "Ctrl K";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // A key the editor already used (Ctrl+K deletes to the line end in CodeMirror on macOS).
      if (event.defaultPrevented) return;
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "k") {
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
        data-testid="search-button"
        data-hydrated={hydrated ? "true" : "false"}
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
        <Dialog.Content
          className="fixed top-[10dvh] left-1/2 z-50 flex max-h-[80dvh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 flex-col rounded-card border border-border bg-surface p-4 text-foreground shadow-xl"
          data-testid="search-dialog"
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <Dialog.Description className="sr-only">
            Search lessons, projects, challenges, glossary terms and cheat sheets. Use the arrow
            keys to move through the results and Enter to open one.
          </Dialog.Description>
          {open ? <SearchPalette onNavigate={() => setOpen(false)} /> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
