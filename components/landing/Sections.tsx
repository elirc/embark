/**
 * Static sections of the landing page (SPEC 5.2), rendered on the server: how it works, the
 * track list with counts, featured projects and the final call to action.
 */
import Link from "next/link";
import { Fragment } from "react";
import { ProjectCard, type ProjectCardData } from "@/components/catalogue/ProjectCard";
import { buttonClasses } from "@/components/ui/Button";
import { formatMinutes, plural, type TrackCounts } from "@/lib/content/queries";

const STEPS = [
  {
    title: "Write a few lines",
    body: "Every task is small: one to five minutes of code in a real editor, right in your browser.",
  },
  {
    title: "See what they do",
    body: "Your code draws on a canvas, builds a page or prints to a console, so every change shows.",
  },
  {
    title: "Check and move on",
    body: "Check tells you exactly what is working and what is not yet. Hints are there when you want them.",
  },
] as const;

export function HowItWorks() {
  return (
    <ol className="grid gap-4 sm:grid-cols-3">
      {STEPS.map((step, i) => (
        <li key={step.title} className="rounded-card border border-border bg-surface p-4">
          <p className="font-heading text-sm font-bold text-accent-text">{`0${i + 1}`}</p>
          <h3 className="mt-1 text-lg font-bold">{step.title}</h3>
          <p className="mt-1 text-sm">{step.body}</p>
        </li>
      ))}
    </ol>
  );
}

export interface TrackSummary {
  slug: string;
  title: string;
  order: number;
  summary: string;
  counts: TrackCounts;
}

/**
 * A track card's meta line as separate items, so each one stays on one line (the line breaks only
 * between items). Zero counts are left out: the capstones track has projects only, and "0 lessons"
 * reads like missing content.
 */
export function trackMeta(counts: TrackCounts): string[] {
  const items = [
    counts.lessons > 0 ? plural(counts.lessons, "lesson") : null,
    counts.projects > 0 ? plural(counts.projects, "project") : null,
    counts.challenges > 0 ? plural(counts.challenges, "challenge") : null,
    counts.minutes > 0 ? `about ${formatMinutes(counts.minutes)}` : null,
  ];
  return items.filter((item): item is string => item !== null);
}

export function TrackList({ tracks }: { tracks: readonly TrackSummary[] }) {
  if (tracks.length === 0) {
    return (
      <p className="text-muted">
        The first track is being written. Try the editor above meanwhile.
      </p>
    );
  }
  return (
    <ol className="grid gap-3 md:grid-cols-2" data-testid="landing-tracks">
      {tracks.map((t) => (
        <li
          key={t.slug}
          className="relative rounded-card border border-border bg-surface p-4 hover:border-control-border"
        >
          <p className="text-xs text-muted">Track {t.order}</p>
          <h3 className="text-lg font-bold">
            <Link
              href={`/tracks/${t.slug}`}
              // Milestone 12 (performance round 2): a dozen track pages are not prefetched on sight.
              prefetch={false}
              className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus focus-visible:after:outline-solid"
            >
              {t.title}
            </Link>
          </h3>
          <p className="mt-1 text-sm">{t.summary}</p>
          <p className="mt-2 text-sm text-muted" data-testid="track-counts">
            {trackMeta(t.counts).map((item, i, all) => (
              <Fragment key={item}>
                {i > 0 ? " " : null}
                <span className="whitespace-nowrap">
                  {item}
                  {i < all.length - 1 ? " ·" : null}
                </span>
              </Fragment>
            ))}
          </p>
        </li>
      ))}
    </ol>
  );
}

export function FeaturedProjects({
  projects,
  billing,
}: {
  projects: readonly ProjectCardData[];
  billing: boolean;
}) {
  if (projects.length === 0) {
    return <p className="text-muted">Projects are on their way.</p>;
  }
  return (
    <ul
      className={`grid gap-4 ${projects.length >= 3 ? "md:grid-cols-3" : projects.length === 2 ? "md:grid-cols-2" : ""}`}
      data-testid="featured-projects"
    >
      {projects.map((p) => (
        <li key={p.slug}>
          <ProjectCard project={p} billing={billing} compact />
        </li>
      ))}
    </ul>
  );
}

export function FinalCta() {
  return (
    <div className="rounded-card border border-border bg-surface px-4 py-8 text-center sm:px-8">
      <h2 className="text-2xl font-bold">Start where you are</h2>
      <p className="mx-auto mt-2 max-w-xl text-muted">
        Begin with your first line of code, or take the short placement quiz and skip what you
        already know. Your progress saves on this device, no account needed.
      </p>
      <div className="mt-5">
        <Link href="/learn" className={buttonClasses("primary", "md")}>
          Open the skill map
        </Link>
      </div>
    </div>
  );
}
