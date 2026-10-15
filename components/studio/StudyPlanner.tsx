"use client";

import Link from "next/link";
import { useState } from "react";
import { STUDIO_MODES } from "@/lib/studio/modes";
import {
  buildStudyPlan,
  localDateKey,
  sessionHref,
  type ConceptSummary,
  type PlanOptions,
} from "@/lib/studio/planner";
import { useStudio } from "@/lib/studio/store";

const control =
  "mt-2 min-h-11 w-full rounded-control border border-control-border bg-surface px-3 py-2";

export function StudyPlanner({
  concepts,
  tracks,
}: {
  concepts: ConceptSummary[];
  tracks: { id: string; title: string }[];
}) {
  const { data, ready } = useStudio();
  const [track, setTrack] = useState("all");
  const [focus, setFocus] = useState<PlanOptions["focus"]>("mixed");
  const [mode, setMode] = useState<PlanOptions["mode"]>("mixed");
  const [count, setCount] = useState(6);
  const [edition, setEdition] = useState(0);
  const plan = buildStudyPlan(concepts, data, {
    track,
    focus,
    mode,
    count,
    seed: `${ready ? localDateKey() : "today"}:${edition}`,
  });
  const minutes = plan.reduce(
    (total, item) => total + STUDIO_MODES.find((mode) => mode.id === item.modeId)!.minutes,
    0,
  );
  return (
    <section
      aria-labelledby="planner-heading"
      className="grid items-start gap-6 lg:grid-cols-[0.85fr_1.15fr]"
    >
      <div className="rounded-card border border-border bg-surface p-6">
        <p className="text-xs font-bold tracking-widest text-accent-text uppercase">
          A little structure goes a long way
        </p>
        <h2 id="planner-heading" className="mt-3 text-2xl font-bold">
          Build your next session
        </h2>
        <p className="mt-2 text-muted">
          Mix explanations with recall and application. Review plans put your missed concepts first.
          Hidden modes stay out of the queue.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Topic
            <select
              disabled={!ready}
              className={control}
              value={track}
              onChange={(event) => setTrack(event.target.value)}
            >
              <option value="all">All topics</option>
              {tracks.map((track) => (
                <option key={track.id} value={track.id}>
                  {track.title}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Focus
            <select
              disabled={!ready}
              className={control}
              value={focus}
              onChange={(event) => setFocus(event.target.value as PlanOptions["focus"])}
            >
              <option value="mixed">Explore a mix</option>
              <option value="new">Only new concepts</option>
              <option value="review">Review what I tried</option>
              <option value="bookmarked">My bookmarks</option>
            </select>
          </label>
          <label className="text-sm font-medium">
            Teaching mode
            <select
              disabled={!ready}
              className={control}
              value={mode}
              onChange={(event) => setMode(event.target.value as PlanOptions["mode"])}
            >
              <option value="mixed">Mix the modes</option>
              {STUDIO_MODES.filter((item) => data.ratings[item.id] !== "hide").map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Session size
            <select
              disabled={!ready}
              className={control}
              value={count}
              onChange={(event) => setCount(Number(event.target.value))}
            >
              {[3, 6, 9, 12].map((size) => (
                <option key={size} value={size}>
                  {size} activities
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          className="mt-5 rounded-control text-sm font-medium text-accent-text underline underline-offset-4"
          onClick={() => setEdition((value) => value + 1)}
        >
          Shuffle this plan
        </button>
      </div>
      <div className="rounded-card border border-border bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-bold">Your session preview</h3>
          <span className="text-sm text-muted">
            {plan.length} activities · about {minutes} min
          </span>
        </div>
        {plan.length ? (
          <ol className="mt-5 divide-y divide-border">
            {plan.map((item, index) => (
              <li key={`${item.conceptId}:${item.modeId}`} className="flex items-center gap-4 py-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-background font-mono text-sm text-muted">
                  {index + 1}
                </span>
                <div>
                  <p className="font-medium">
                    {concepts.find((concept) => concept.id === item.conceptId)?.title}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    {STUDIO_MODES.find((mode) => mode.id === item.modeId)?.title}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="my-8 rounded-card bg-background p-5 text-muted">
            No concepts match yet. Try another focus, bookmark some concepts, or restore a mode in
            Mode lab.
          </p>
        )}
        {plan.length > 0 && ready && (
          <Link
            href={sessionHref(plan)}
            prefetch={false}
            className="mt-5 flex min-h-12 items-center justify-center rounded-control bg-accent px-5 font-medium text-on-accent"
          >
            Start this session →
          </Link>
        )}
      </div>
    </section>
  );
}
