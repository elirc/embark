"use client";

import { Button } from "@/components/ui/Button";

/** Opens the browser's print dialog; the print stylesheet hides the site chrome. */
export function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={() => window.print()}
      data-print-hide
      data-testid="print"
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
        strokeLinejoin="round"
      >
        <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
        <rect x="6" y="14" width="12" height="7" />
      </svg>
      {label}
    </Button>
  );
}
