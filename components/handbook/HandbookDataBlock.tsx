"use client";

/**
 * "Your handbook data" on the handbook home: export the browser-local handbook progress (pages
 * read, worksheets, the last page visited) as JSON and import it into another browser. Mirrors
 * the Studio notebook's export and import (components/studio/StudioNotebook.tsx).
 */
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  exportHandbookData,
  importHandbookData,
  useHandbookProgress,
} from "@/lib/handbook/progress";
import { MAX_HANDBOOK_IMPORT_BYTES } from "@/lib/handbook/progress-data";
import { HandbookStorageNotice } from "./ReadingProgress";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function HandbookDataBlock() {
  const ready = useHandbookProgress((s) => s.ready);
  const [notice, setNotice] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  function download() {
    const blob = new Blob([exportHandbookData()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "hoist-handbook.json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(
      "Handbook export downloaded. It includes the pages you marked as read, your exercise worksheets and notes, and the last page you visited.",
    );
  }

  return (
    <section
      id="handbook-data"
      aria-labelledby="handbook-data-heading"
      className="max-w-3xl scroll-mt-24 space-y-4"
      data-testid="handbook-data"
    >
      <h2 id="handbook-data-heading" className="text-2xl font-bold">
        Your handbook data
      </h2>
      <p className="text-muted">
        Pages you mark as read and your exercise worksheets stay in this browser, separate from your
        course progress. Export a copy to keep it or move devices; importing merges it with what is
        here.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={download} disabled={!ready}>
          Export handbook data (JSON)
        </Button>
        {/* The native file input is hidden behind a Button of the same size as Export. */}
        <Button variant="secondary" disabled={!ready} onClick={() => fileInput.current?.click()}>
          Import handbook data (JSON)…
        </Button>
        <input
          ref={fileInput}
          type="file"
          hidden
          tabIndex={-1}
          aria-label="Import handbook data"
          disabled={!ready}
          accept=".json,application/json"
          data-testid="handbook-import-input"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            if (file.size > MAX_HANDBOOK_IMPORT_BYTES) {
              setNotice(`${file.name} is too large. Choose a handbook JSON export under 4 MB.`);
              return;
            }
            try {
              const counts = importHandbookData(await file.text());
              setNotice(
                `Imported ${file.name}: ${plural(counts.read, "read page")} and ${plural(counts.worksheets, "worksheet")}. Your existing answers were kept.`,
              );
            } catch (error) {
              setNotice(
                `${file.name}: ${error instanceof Error ? error.message : "this file could not be imported."}`,
              );
            }
          }}
        />
      </div>
      {/* Always in the page, so the first message is announced too. */}
      <p
        role="status"
        className={notice ? "rounded-card border border-border bg-surface p-4 text-sm" : "sr-only"}
        data-testid="handbook-data-notice"
      >
        {notice}
      </p>
      <HandbookStorageNotice />
    </section>
  );
}
