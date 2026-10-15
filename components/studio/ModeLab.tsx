"use client";

import { Button } from "@/components/ui/Button";
import { modeStats } from "@/lib/studio/data";
import { STUDIO_MODES } from "@/lib/studio/modes";
import { useStudio } from "@/lib/studio/store";
import type { ModeRating } from "@/lib/studio/types";

export function ModeLab() {
  const studio = useStudio();
  return (
    <section aria-labelledby="mode-lab-heading">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h2 id="mode-lab-heading" className="text-2xl font-bold">
            Make the Studio yours
          </h2>
          <p className="mt-2 text-muted">
            Try different approaches to the same idea. Keep the useful ones, leave a note on what
            needs work, and hide modes from your study plans. You can restore them any time.
          </p>
        </div>
        <Button variant="secondary" onClick={studio.restoreModes}>
          Restore all modes
        </Button>
      </div>
      <p className="mt-4 text-sm text-muted">
        These are ways to practice, not fixed learner types. Results reflect your latest response
        per concept; self-assessments are counted separately from checked answers.
      </p>
      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {STUDIO_MODES.map((mode) => {
          const stats = modeStats(studio.data, mode.id);
          return (
            <article
              key={mode.id}
              className={`rounded-card border bg-surface p-5 ${studio.data.ratings[mode.id] === "hide" ? "border-dashed border-control-border" : "border-border"}`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-xl text-accent-text" aria-hidden>
                  {mode.symbol}
                </span>
                <span className="text-xs text-muted">
                  {mode.category} · {mode.minutes} min
                </span>
              </div>
              <h3 className="mt-3 text-lg font-bold">{mode.title}</h3>
              <p className="mt-2 min-h-12 text-sm text-muted">{mode.description}</p>
              <p className="mt-4 text-sm">
                {stats.tried} concepts tried · {stats.complete} finished
                {stats.accuracy === null ? "" : ` · ${stats.accuracy}% of checked answers correct`}
              </p>
              <fieldset className="mt-4">
                <legend className="mb-2 text-xs font-medium text-muted">
                  Your verdict on {mode.title}
                </legend>
                <div className="flex gap-2">
                  {(["keep", "tune", "hide"] as ModeRating[]).map((rating) => (
                    <button
                      key={rating}
                      type="button"
                      aria-pressed={studio.data.ratings[mode.id] === rating}
                      onClick={() => studio.setRating(mode.id, rating)}
                      className={`min-h-10 flex-1 rounded-control border px-2 text-sm capitalize ${studio.data.ratings[mode.id] === rating ? "border-accent bg-accent text-on-accent" : "border-control-border hover:bg-background"}`}
                    >
                      {rating}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label className="mt-4 block text-xs font-medium" htmlFor={`feedback-${mode.id}`}>
                What would make this mode better?
              </label>
              <textarea
                id={`feedback-${mode.id}`}
                rows={2}
                maxLength={3000}
                value={studio.data.feedback[mode.id] ?? ""}
                onChange={(event) => studio.setFeedback(mode.id, event.target.value)}
                className="mt-2 w-full resize-y rounded-control border border-control-border bg-background p-2 text-sm"
                placeholder="Save an idea for your next iteration…"
              />
            </article>
          );
        })}
      </div>
    </section>
  );
}
