"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { modeStats } from "@/lib/studio/data";
import { modeTrialPlan } from "@/lib/studio/discovery";
import { STUDIO_MODES } from "@/lib/studio/modes";
import { localDateKey, sessionHref, type ConceptSummary } from "@/lib/studio/planner";
import { useStudio } from "@/lib/studio/store";
import type { StudioModeId } from "@/lib/studio/types";

const control =
  "mt-2 min-h-11 w-full min-w-0 rounded-control border border-control-border bg-surface px-3 py-2 text-sm";

export function ModeTrials({
  concepts,
  tracks,
}: {
  concepts: ConceptSummary[];
  tracks: { id: string; title: string }[];
}) {
  const studio = useStudio();
  const [first, setFirst] = useState<StudioModeId>("walkthrough");
  const [second, setSecond] = useState<StudioModeId>("analogy");
  const [track, setTrack] = useState("all");
  const enabled = STUDIO_MODES.filter((mode) => studio.data.ratings[mode.id] !== "hide");
  const plan = modeTrialPlan(
    concepts,
    studio.data,
    first,
    second,
    track,
    studio.ready ? localDateKey() : "today",
  );
  return (
    <section aria-labelledby="trials-heading">
      <h2 id="trials-heading" className="text-2xl font-bold">
        Find the teaching styles you want to keep
      </h2>
      <p className="mt-2 max-w-3xl text-muted">
        Try two modes on the same three concepts. The order alternates so the same mode is not
        always first. Compare your experience and leave notes for your next iteration.
      </p>
      <fieldset disabled={!studio.ready} className="mt-6 grid gap-4 sm:grid-cols-3">
        <legend className="sr-only">Set up a mode comparison</legend>
        <label className="min-w-0 text-sm font-medium">
          First mode
          <select
            value={first}
            className={control}
            onChange={(event) => setFirst(event.target.value as StudioModeId)}
          >
            {STUDIO_MODES.map((mode) => (
              <option key={mode.id} value={mode.id} disabled={!enabled.includes(mode)}>
                {mode.title}
                {studio.data.ratings[mode.id] === "hide" ? " (hidden)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0 text-sm font-medium">
          Second mode
          <select
            value={second}
            className={control}
            onChange={(event) => setSecond(event.target.value as StudioModeId)}
          >
            {STUDIO_MODES.map((mode) => (
              <option key={mode.id} value={mode.id} disabled={!enabled.includes(mode)}>
                {mode.title}
                {studio.data.ratings[mode.id] === "hide" ? " (hidden)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-0 text-sm font-medium">
          Comparison topic
          <select
            value={track}
            className={control}
            onChange={(event) => setTrack(event.target.value)}
          >
            <option value="all">All topics</option>
            {tracks.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      {studio.ready && plan.length ? (
        <div className="mt-5 rounded-card border border-border bg-surface p-5">
          <h3 className="font-bold">Your comparison session</h3>
          <ul className="mt-3 space-y-1 text-sm text-muted">
            {[...new Set(plan.map((item) => item.conceptId))].map((id) => (
              <li key={id}>{concepts.find((concept) => concept.id === id)?.title}</li>
            ))}
          </ul>
          <Link
            prefetch={false}
            href={sessionHref(plan)}
            className={buttonClasses("primary", "md", "mt-4")}
          >
            Try both modes · {plan.length} activities →
          </Link>
        </div>
      ) : (
        <p className="mt-5 text-sm text-muted">
          Choose two different enabled modes to build a comparison. Restore hidden modes in Mode
          lab.
        </p>
      )}
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {[...new Set([first, second])].map((id) => {
          const mode = STUDIO_MODES.find((mode) => mode.id === id)!;
          const stats = modeStats(studio.data, id);
          return (
            <article key={id} className="min-w-0 rounded-card border border-border bg-surface p-5">
              <h3 className="text-xl font-bold">{mode.title}</h3>
              <p className="mt-2 text-sm text-muted">{mode.description}</p>
              <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-muted">Concepts tried</dt>
                  <dd className="mt-1 text-xl font-bold">{stats.tried}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Finished</dt>
                  <dd className="mt-1 text-xl font-bold">{stats.complete}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Checked accuracy</dt>
                  <dd className="mt-1 text-xl font-bold">
                    {stats.accuracy === null ? "—" : `${stats.accuracy}%`}
                  </dd>
                </div>
              </dl>
              <label className="mt-5 block text-sm font-medium">
                Your verdict for {mode.title}
                <select
                  value={studio.data.ratings[id] ?? ""}
                  disabled={!studio.ready}
                  className={control}
                  onChange={(event) =>
                    studio.setRating(id, event.target.value as "keep" | "tune" | "hide")
                  }
                >
                  <option value="" disabled>
                    Not rated yet
                  </option>
                  <option value="keep">Keep</option>
                  <option value="tune">Tune</option>
                  <option value="hide">Hide from plans</option>
                </select>
              </label>
              <label className="mt-4 block text-sm font-medium">
                Notes about {mode.title}
                <textarea
                  value={studio.data.feedback[id] ?? ""}
                  disabled={!studio.ready}
                  maxLength={3000}
                  rows={4}
                  className={control}
                  placeholder="What helped? What would you change?"
                  onChange={(event) => studio.setFeedback(id, event.target.value)}
                />
              </label>
            </article>
          );
        })}
      </div>
      <p className="mt-4 max-w-3xl text-sm text-muted">
        Statistics describe all retained work in each mode, not only this comparison.
        Self-assessments do not count as checked answers. Different question types and repeated
        exposure affect the results; use them alongside your notes.
      </p>
    </section>
  );
}
