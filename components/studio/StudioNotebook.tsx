"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { STUDIO_MODES, studioHref } from "@/lib/studio/modes";
import type { ConceptSummary } from "@/lib/studio/planner";
import { useStudio } from "@/lib/studio/store";
import { MAX_IMPORT_BYTES } from "@/lib/studio/data";

export function StudioNotebook({ concepts }: { concepts: ConceptSummary[] }) {
  const studio = useStudio();
  const [notice, setNotice] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const entries = concepts.filter((concept) => Object.hasOwn(studio.data.notes, concept.id));
  function download() {
    studio.flush();
    const blob = new Blob([JSON.stringify(studio.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "hoist-studio.json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(
      "Studio export downloaded. It includes notes, drafts, collections, saved sessions, courses, reflections, experiments, goals, confidence ratings, bookmarks, activity history, and mode feedback.",
    );
  }
  return (
    <section aria-labelledby="notebook-heading">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="max-w-xl">
          <h2 id="notebook-heading" className="text-2xl font-bold">
            Your learning notebook
          </h2>
          <p className="mt-2 text-muted">
            Capture explanations that clicked and questions you want to revisit. Studio data stays
            in this browser, separate from your course progress. Export a copy to keep it or move
            devices.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={download} disabled={!studio.ready}>
            Export Studio data
          </Button>
          {/* The native file input is hidden behind a Button of the same size as Export; the
              chosen file's name and the result appear in the status line below. */}
          <Button
            variant="secondary"
            disabled={!studio.ready}
            onClick={() => fileInput.current?.click()}
          >
            Import Studio data…
          </Button>
          <input
            ref={fileInput}
            type="file"
            hidden
            tabIndex={-1}
            aria-label="Import Studio data"
            disabled={!studio.ready}
            accept=".json,application/json"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              if (file.size > MAX_IMPORT_BYTES) {
                setNotice(`${file.name} is too large. Choose a Studio JSON export under 32 MB.`);
                return;
              }
              try {
                studio.importData(await file.text());
                setNotice(
                  `Imported ${file.name}. Your existing notes and preferences were kept, and activity history was merged.`,
                );
              } catch (error) {
                setNotice(
                  `${file.name}: ${error instanceof Error ? error.message : "this file could not be imported."}`,
                );
              }
            }}
          />
        </div>
      </div>
      {notice && (
        <p role="status" className="mt-5 rounded-card border border-border bg-surface p-4 text-sm">
          {notice}
        </p>
      )}
      {entries.length ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {entries.map((concept) => (
            <article key={concept.id} className="rounded-card border border-border bg-surface p-5">
              <h3 className="font-bold">
                <Link
                  href={studioHref(concept.id, studio.data.preferredMode)}
                  className="underline decoration-border underline-offset-4"
                >
                  {concept.title} ↗
                </Link>
              </h3>
              <label className="mt-4 block text-xs text-muted" htmlFor={`note-${concept.id}`}>
                Your notes on {concept.title}
              </label>
              <textarea
                id={`note-${concept.id}`}
                rows={5}
                maxLength={10000}
                value={studio.data.notes[concept.id] ?? ""}
                onChange={(event) => studio.setNote(concept.id, event.target.value)}
                className="mt-2 w-full resize-y rounded-control border border-control-border bg-background p-3 text-sm leading-relaxed"
              />
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-6 rounded-card border border-dashed border-control-border p-8 text-center">
          <p className="text-lg font-medium">A place for your own explanations</p>
          <p className="mt-2 text-muted">
            Open any concept and add a note. It will appear here, ready for your next study session.
          </p>
          <Link href="/studio" className="mt-5 inline-block font-medium text-accent-text underline">
            Browse concepts →
          </Link>
        </div>
      )}
      {studio.data.attempts.length > 0 && (
        <div className="mt-8">
          <h3 className="text-lg font-bold">Recent activity</h3>
          <ul className="mt-3 divide-y divide-border rounded-card border border-border bg-surface px-5">
            {studio.data.attempts
              .slice(-8)
              .reverse()
              .map((attempt, index) => {
                const concept = concepts.find((item) => item.id === attempt.conceptId);
                const activity = `${concept?.title ?? attempt.conceptId} · ${
                  STUDIO_MODES.find((mode) => mode.id === attempt.modeId)?.title
                }`;
                return (
                  <li
                    key={`${attempt.at}-${index}`}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    {concept ? (
                      <Link
                        href={studioHref(attempt.conceptId, attempt.modeId)}
                        className="font-medium hover:underline"
                      >
                        {activity}
                      </Link>
                    ) : (
                      <span className="font-medium">{activity} (concept unavailable)</span>
                    )}
                    <span className="text-muted">
                      {attempt.outcome === "incorrect" || attempt.outcome === "revisit"
                        ? "Revisit"
                        : attempt.outcome === "correct"
                          ? "Checked correct"
                          : "Self-assessed completion"}
                    </span>
                  </li>
                );
              })}
          </ul>
        </div>
      )}
    </section>
  );
}
