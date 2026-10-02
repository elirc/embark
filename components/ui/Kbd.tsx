import type { ReactNode } from "react";

/** A keyboard key, e.g. <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd>. */
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex min-w-6 items-center justify-center rounded-control border border-control-border bg-surface px-1.5 py-0.5 font-mono text-xs leading-none text-foreground">
      {children}
    </kbd>
  );
}
