"use client";

/**
 * The project catalogue (SPEC 5.1 `/projects`): every project as a card, filtered on the client
 * by track, concept and the learner's status. Filters are native selects (keyboard and screen
 * reader friendly); the result count is announced politely.
 */
import { useId, useState } from "react";
import { useProgressLookup } from "@/components/tracks/use-progress";
import { Button } from "@/components/ui/Button";
import { conceptLabel, itemStatus, plural, type ItemStatus } from "@/lib/content/queries";
import { ProjectCard, type ProjectCardData } from "./ProjectCard";

export type StatusFilter = "all" | ItemStatus;

export interface CatalogueFilters {
  track: string;
  concept: string;
  status: StatusFilter;
}

export const NO_FILTERS: CatalogueFilters = { track: "all", concept: "all", status: "all" };

/** Apply the filters (pure, exported for tests). */
export function filterProjects(
  projects: readonly ProjectCardData[],
  filters: CatalogueFilters,
  statusOf: (slug: string) => ItemStatus,
): ProjectCardData[] {
  return projects.filter(
    (p) =>
      (filters.track === "all" || p.track.slug === filters.track) &&
      (filters.concept === "all" || p.concepts.includes(filters.concept)) &&
      (filters.status === "all" || statusOf(p.slug) === filters.status),
  );
}

const STATUS_LABELS: Record<StatusFilter, string> = {
  all: "Any status",
  new: "Not started",
  started: "In progress",
  done: "Done",
};

function Select({
  label,
  value,
  onChange,
  options,
  testId,
}: {
  label: string;
  value: string;
  onChange(value: string): void;
  options: { value: string; label: string }[];
  testId: string;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 min-w-0 rounded-control border border-control-border bg-surface px-2 text-sm text-foreground"
        data-testid={testId}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function ProjectCatalogue({
  projects,
  tracks,
  concepts,
  billing,
}: {
  projects: readonly ProjectCardData[];
  tracks: readonly { slug: string; title: string; order: number }[];
  concepts: readonly string[];
  billing: boolean;
}) {
  const { loaded, progress } = useProgressLookup();
  const [filters, setFilters] = useState<CatalogueFilters>(NO_FILTERS);
  const statusOf = (slug: string) => itemStatus({ kind: "project", id: slug }, progress);
  const shown = filterProjects(projects, filters, statusOf);
  const filtered = filters.track !== "all" || filters.concept !== "all" || filters.status !== "all";

  if (projects.length === 0) {
    return (
      <p
        className="rounded-card border border-border bg-surface p-4 text-muted"
        data-testid="catalogue-empty"
      >
        Projects are on their way. Meanwhile, start with the lessons on the skill map.
      </p>
    );
  }

  return (
    <div className="space-y-6" data-testid="catalogue" data-loaded={loaded ? "true" : "false"}>
      <div
        role="group"
        aria-label="Filter projects"
        className="grid gap-3 rounded-card border border-border bg-surface p-3 sm:grid-cols-3"
      >
        <Select
          label="Track"
          value={filters.track}
          onChange={(track) => setFilters((f) => ({ ...f, track }))}
          options={[
            { value: "all", label: "All tracks" },
            ...tracks.map((t) => ({ value: t.slug, label: `${t.order}. ${t.title}` })),
          ]}
          testId="filter-track"
        />
        <Select
          label="Concept"
          value={filters.concept}
          onChange={(concept) => setFilters((f) => ({ ...f, concept }))}
          options={[
            { value: "all", label: "All concepts" },
            ...concepts.map((c) => ({ value: c, label: conceptLabel(c) })),
          ]}
          testId="filter-concept"
        />
        <Select
          label="Status"
          value={filters.status}
          onChange={(status) => setFilters((f) => ({ ...f, status: status as StatusFilter }))}
          options={(Object.keys(STATUS_LABELS) as StatusFilter[]).map((s) => ({
            value: s,
            label: STATUS_LABELS[s],
          }))}
          testId="filter-status"
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <p
          role="status"
          aria-live="polite"
          className="text-sm text-muted"
          data-testid="catalogue-count"
        >
          {filtered
            ? `Showing ${shown.length} of ${plural(projects.length, "project")}`
            : `${plural(projects.length, "project")}`}
        </p>
        {filtered ? (
          <Button variant="ghost" size="sm" onClick={() => setFilters(NO_FILTERS)}>
            Clear filters
          </Button>
        ) : null}
      </div>
      {shown.length === 0 ? (
        <div
          className="rounded-card border border-border bg-surface p-4"
          data-testid="catalogue-no-match"
        >
          <p className="font-medium">No projects match these filters.</p>
          <p className="mt-1 text-sm text-muted">
            {filters.status === "done"
              ? "Finished projects appear here. Start one and it will join this list when you complete it."
              : filters.status === "started"
                ? "Projects you have started appear here."
                : "Try another track or concept, or clear the filters."}
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={() => setFilters(NO_FILTERS)}
          >
            Show all projects
          </Button>
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2" data-testid="catalogue-list">
          {shown.map((p) => (
            <li key={p.slug}>
              <ProjectCard
                project={p}
                billing={billing}
                status={loaded ? statusOf(p.slug) : undefined}
                headingLevel={2}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
