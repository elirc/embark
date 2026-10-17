import Link from "next/link";
import { StatusMark } from "@/components/tracks/StatusMark";
import {
  conceptLabel,
  formatMinutes,
  plural,
  projectStepCount,
  projectTaskCount,
  type ItemStatus,
} from "@/lib/content/queries";
import type { Access, Project, Track } from "@/lib/content/schemas";
import { AccessBadge } from "./AccessBadge";
import { trackLabel } from "./labels";

/** What a project card shows (plain data, passed from server pages to client filters). */
export interface ProjectCardData {
  slug: string;
  title: string;
  pitch: string;
  track: { slug: string; title: string; order: number };
  minutes: number;
  steps: number;
  tasks: number;
  concepts: string[];
  access: Access;
}

export function toCardData(project: Project, track: Track | undefined): ProjectCardData {
  return {
    slug: project.slug,
    title: project.title,
    pitch: project.pitch,
    track: track
      ? { slug: track.slug, title: track.title, order: track.order }
      : { slug: project.track, title: project.track, order: Number.MAX_SAFE_INTEGER },
    minutes: project.minutes,
    steps: projectStepCount(project),
    tasks: projectTaskCount(project),
    concepts: project.concepts,
    access: project.access,
  };
}

/** First sentence of a pitch, for compact cards. */
export function firstSentence(text: string): string {
  const m = /^(.+?[.!?])(\s|$)/.exec(text);
  return m ? m[1]! : text;
}

/**
 * A project card for the catalogue and the landing page's featured projects. The whole card is
 * one link (its title); status and badge are extra, quiet information.
 */
export function ProjectCard({
  project,
  billing,
  status,
  headingLevel = 3,
  compact = false,
}: {
  project: ProjectCardData;
  billing: boolean;
  /** Learner status; omitted on static pages (landing). */
  status?: ItemStatus;
  headingLevel?: 2 | 3;
  compact?: boolean;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <article
      className="relative flex h-full flex-col gap-3 rounded-card border border-border bg-surface p-4 transition-colors duration-150 focus-within:border-control-border hover:border-control-border"
      data-testid="project-card"
      data-project={project.slug}
      data-status={status}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span>{trackLabel(project.track)}</span>
        <AccessBadge access={project.access} billing={billing} />
        {status ? <StatusMark status={status} showLabel className="ml-auto" /> : null}
      </div>
      <Heading className="text-lg font-bold">
        <Link
          href={`/projects/${project.slug}`}
          className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus focus-visible:after:outline-solid"
        >
          {project.title}
        </Link>
      </Heading>
      {/* Clamped to a fixed number of lines so the meta row and chips line up across a row of
          cards; the full pitch is on the project page. */}
      <p className={`text-sm ${compact ? "line-clamp-2 min-h-[2lh]" : "line-clamp-3 min-h-[3lh]"}`}>
        {compact ? firstSentence(project.pitch) : project.pitch}
      </p>
      <p className="text-sm text-muted">
        {formatMinutes(project.minutes)} · {plural(project.steps, "step")} ·{" "}
        {plural(project.tasks, "task")}
      </p>
      {project.concepts.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Concepts">
          {project.concepts.map((c) => (
            <li
              key={c}
              className="rounded-pill border border-border bg-background px-2 py-0.5 text-xs"
            >
              {conceptLabel(c)}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}
