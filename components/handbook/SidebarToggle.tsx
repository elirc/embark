"use client";

import { useId, useState, type ReactNode } from "react";

/**
 * Below the lg breakpoint the handbook sidebar is collapsed behind this button; from lg up it
 * is always shown and the button is hidden. The sidebar itself is server-rendered (children).
 */
export function SidebarToggle({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-control border border-control-border bg-surface px-4 text-left font-medium hover:bg-background lg:hidden"
        data-testid="handbook-sidebar-toggle"
      >
        <span>{open ? "Hide chapters" : "Browse chapters"}</span>
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div id={id} className={`${open ? "mt-3 block" : "hidden"} lg:mt-0 lg:block`}>
        {children}
      </div>
    </div>
  );
}
