"use client";

import { Button } from "@/components/ui/Button";

export function PrintButton() {
  return (
    <Button variant="primary" size="md" onClick={() => window.print()}>
      Print or save as PDF
    </Button>
  );
}
