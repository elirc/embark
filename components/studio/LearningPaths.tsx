"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonClasses } from "@/components/ui/Button";
import {
  LEARNING_PATHS,
  pathActivities,
  pathProgress,
  type LearningPath,
} from "@/lib/studio/paths";
import { sessionHref, type ConceptSummary } from "@/lib/studio/planner";
import { studioHref } from "@/lib/studio/modes";
import { useStudio } from "@/lib/studio/store";
import { ProgressBar } from "./ProgressBar";

export function LearningPaths({
  concepts,
  tracks,
}: {
  concepts: ConceptSummary[];
  tracks: { id: string; title: string }[];
}) {
  const { data, ready } = useStudio();
  const [view, setView] = useState("goals");
  const paths: LearningPath[] =
    view === "goals"
      ? LEARNING_PATHS
      : tracks.map((track) => ({
          id: track.id,
          title: track.title,
          description:
            "Work through this topic in its authored order, with three perspectives on each concept.",
          outcome: "Explain the idea, check your reasoning, then apply it.",
          conceptIds: concepts
            .filter((concept) => concept.track === track.id)
            .map((concept) => concept.id),
        }));
  const progressById = new Map(paths.map((path) => [path.id, pathProgress(path, data)]));
  // One primary action per screen (SPEC 8): the path already under way, else the first with
  // work left, gets the accent button; every other path offers a secondary one.
  const started = paths.find((path) => {
    const progress = progressById.get(path.id)!;
    return progress.done > 0 && progress.next.length > 0;
  });
  const recommendedId = (
    started ?? paths.find((path) => progressById.get(path.id)!.next.length > 0)
  )?.id;
  return (
    <section aria-labelledby="paths-heading">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h2 id="paths-heading" className="text-2xl font-bold">
            A route toward something useful
          </h2>
          <p className="mt-2 text-muted">
            Each concept has an understand, practice, and apply stage. Resume six unfinished
            activities at a time. Your existing Studio work counts, and hidden modes are replaced by
            an available mode in the same category.
          </p>
        </div>
        <label className="text-sm font-medium">
          Path collection
          <select
            disabled={!ready}
            className="mt-2 block min-h-11 rounded-control border border-control-border bg-surface px-3"
            value={view}
            onChange={(event) => setView(event.target.value)}
          >
            <option value="goals">Goal paths</option>
            <option value="topics">Topic trails</option>
          </select>
        </label>
      </div>
      <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {paths.map((path) => {
          const progress = progressById.get(path.id)!;
          const plan = progress.next.length
            ? progress.next
            : pathActivities(path, data).slice(0, 6);
          return (
            <article
              key={path.id}
              className="flex flex-col rounded-card border border-border bg-surface p-5"
            >
              <p className="text-xs font-bold tracking-widest text-accent-text uppercase">
                {path.conceptIds.length} concepts · guided path
              </p>
              <h3 className="mt-3 text-xl font-bold">{path.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{path.description}</p>
              <p className="mt-4 text-sm">
                <strong>You’ll practice:</strong> {path.outcome}
              </p>
              <p className="mt-5 text-xs text-muted">
                {progress.done} / {progress.total} enabled activities finished
              </p>
              <ProgressBar
                className="mt-2"
                max={progress.total}
                value={progress.done}
                label={`${path.title} progress`}
              />
              <details className="my-4 text-sm">
                <summary className="cursor-pointer font-medium">See the route</summary>
                <ol className="mt-3 list-inside list-decimal space-y-2">
                  {path.conceptIds.map((id) => (
                    <li key={id}>
                      <Link className="underline underline-offset-4" href={studioHref(id)}>
                        {concepts.find((item) => item.id === id)?.title ?? id}
                      </Link>
                    </li>
                  ))}
                </ol>
              </details>
              {ready && plan.length > 0 ? (
                <Link
                  prefetch={false}
                  href={sessionHref(plan)}
                  className={buttonClasses(
                    path.id === recommendedId ? "primary" : "secondary",
                    "md",
                    "mt-auto w-full",
                  )}
                >
                  {progress.next.length
                    ? progress.done
                      ? "Continue path"
                      : "Start path"
                    : "Review the first stages"}{" "}
                  →
                </Link>
              ) : (
                <p className="mt-auto text-sm text-muted">
                  {ready
                    ? "Restore a teaching mode in Mode lab to start."
                    : "Loading your progress…"}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
