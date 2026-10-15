"use client";
import { Button } from "@/components/ui/Button";
export function PrintSheetButton() {
  return <Button onClick={() => window.print()}>Print or save PDF</Button>;
}
