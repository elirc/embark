"use client";

/**
 * The skill map (SPEC 5.3): tracks as one connected path in recommended order, each with a
 * progress ring from the learner's completions. Nothing is locked; every track links to its page.
 */
import Link from "next/link";
import { useProgressLookup } from "@/components/tracks/use-progress";
import {
  formatMinutes,
  plural,
  trackProgress,
  type TrackCounts,
  type TrackItemKind,
} from "@/lib/content/queries";
import { ProgressRing } from "./ProgressRing";

export interface SkillMapTrack {
  slug: string;
  title: string;
  order: number;
  summary: string;
  counts: TrackCounts;
  items: { kind: TrackItemKind; id: string }[];
}

export function SkillMap({
  tracks,
  recommended,
}: {
  tracks: readonly SkillMapTrack[];
  /** Slug of the placement quiz's recommended track, if any. */
  recommended?: string | null;
}) {
  const { loaded, progress } = useProgressLookup();
  if (tracks.length === 0) {
    return (
      <p className="rounded-card border border-border bg-surface p-4 text-muted">
        The first track is being written. Meanwhile, try the editor on the home page.
      </p>
    );
  }
  return (
    <ol
      className="relative space-y-4 before:absolute before:top-8 before:bottom-8 before:left-[2.75rem] before:w-0.5 before:bg-border"
      aria-label="Tracks in recommended order"
      data-testid="skill-map"
      data-loaded={loaded ? "true" : "false"}
    >
      {tracks.map((t) => {
        const p = trackProgress(t.items, progress);
        const isRecommended = recommended === t.slug;
        return (
          <li
            key={t.slug}
            className={`relative flex gap-4 rounded-card border bg-surface p-4 transition-colors duration-150 ${isRecommended ? "border-accent ring-1 ring-accent" : "border-border hover:border-control-border"}`}
            data-track={t.slug}
          >
            <span className="relative z-10 rounded-pill bg-surface">
              <ProgressRing done={p.done} total={p.total} label={t.title} size={56} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span>Track {t.order}</span>
                {isRecommended ? (
                  <span className="rounded-pill bg-accent px-2 font-medium text-on-accent">
                    Recommended start
                  </span>
                ) : null}
              </p>
              <h2 className="text-lg font-bold">
                <Link
                  href={`/tracks/${t.slug}`}
                  className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus focus-visible:after:outline-solid"
                >
                  {t.title}
                </Link>
              </h2>
              <p className="mt-1 text-sm">{t.summary}</p>
              <p className="mt-2 text-sm text-muted">
                {plural(t.counts.lessons, "lesson")} · {plural(t.counts.projects, "project")} ·{" "}
                {plural(t.counts.challenges, "challenge")} · about {formatMinutes(t.counts.minutes)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
