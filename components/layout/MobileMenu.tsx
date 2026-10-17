"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import { MobileAuthLinks } from "@/components/auth/AuthLinks";
import { NavLinks } from "./NavLinks";

/** Navigation drawer for screens below the expanded navigation's xl breakpoint. */
export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  // The drawer is hidden from the xl breakpoint up; close it there so its focus trap and scroll
  // lock do not outlive it (a window widened or a tablet rotated while it is open).
  useEffect(() => {
    if (!open || typeof window.matchMedia !== "function") return;
    const wide = window.matchMedia("(min-width: 80rem)");
    const onChange = () => {
      if (wide.matches) setOpen(false);
    };
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, [open]);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        className="inline-flex h-10 w-10 items-center justify-center rounded-control text-foreground hover:bg-surface xl:hidden"
        aria-label="Open menu"
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden
        >
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim xl:hidden" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-[min(20rem,100%)] flex-col gap-6 overflow-y-auto border-l border-border bg-background p-4 text-foreground shadow-xl xl:hidden">
          <div className="flex items-center justify-between">
            <Dialog.Title className="font-heading text-lg font-semibold">Menu</Dialog.Title>
            <Dialog.Close
              className="inline-flex h-10 w-10 items-center justify-center rounded-control hover:bg-surface"
              aria-label="Close menu"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden
              >
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">Site navigation</Dialog.Description>
          {/* -ml-3 hangs the rows out by their padding, so the link text lines up with the title. */}
          <nav aria-label="Main" className="-ml-3">
            <NavLinks
              className="flex flex-col gap-1"
              linkClassName="text-body"
              variant="drawer"
              onNavigate={close}
            />
          </nav>
          <div className="mt-auto">
            <MobileAuthLinks onNavigate={close} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
