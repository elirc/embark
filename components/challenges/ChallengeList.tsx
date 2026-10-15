"use client";

/**
 * The challenge list (SPEC 5.9): the daily challenge, filters (track, concept, difficulty,
 * status) and a search within the list. Filters live in the URL query (`?difficulty=easy`), so
 * a filtered list can be linked to and survives a reload (`/challenges?track=first-steps`).
 */
import Link from "next/link";
import { useEffect, useId, useMemo, useState } from "react";
import { AccessBadge } from "@/components/catalogue/AccessBadge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { dailyChallengeId } from "@/lib/challenges/daily";
import {
  conceptLabel,
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  filterChallenges,
  filterOptions,
  filterParams,
  parseFilterParams,
  STATUSES,
  STATUS_LABELS,
  type ChallengeFilters,
  type ChallengeStatus,
  type ChallengeSummary,
} from "@/lib/challenges/filters";
import { loadChallengeStatuses } from "@/lib/challenges/status";
import { useUrlQuery } from "@/lib/challenges/url-query";
import { useLocalToday } from "@/lib/challenges/today";
import { DifficultyBadge, StatusBadge } from "./badges";

const selectClasses =
  "h-10 w-full rounded-control border border-control-border bg-surface px-2 text-sm text-foreground";

export function ChallengeList({
  challenges,
  billing = false,
}: {
  challenges: ChallengeSummary[];
  /** SPEC 5.17: Free / Pro badges show only while billing is on. */
  billing?: boolean;
}) {
  const [search, setSearch] = useUrlQuery();
  const filters = useMemo(() => parseFilterParams(new URLSearchParams(search)), [search]);
  const [statuses, setStatuses] = useState<Record<string, ChallengeStatus> | null>(null);
  const today = useLocalToday();
  const ids = useId();
  const options = useMemo(() => filterOptions(challenges), [challenges]);

  // Statuses from the progress store.
  useEffect(() => {
    let cancelled = false;
    void loadChallengeStatuses(challenges.map((c) => c.id)).then((s) => {
      if (!cancelled) setStatuses(s);
    });
    return () => {
      cancelled = true;
    };
  }, [challenges]);

  const update = (patch: Partial<ChallengeFilters>) => {
    const next: ChallengeFilters = { ...filters, ...patch };
    for (const key of Object.keys(next) as (keyof ChallengeFilters)[]) {
      if (!next[key]) delete next[key];
    }
    setSearch(filterParams(next));
  };

  const statusOf = (id: string): ChallengeStatus => statuses?.[id] ?? "not-started";
  const visible = filterChallenges(challenges, filters, statusOf);
  const dailyId = today
    ? dailyChallengeId(
        challenges.map((c) => c.id),
        today,
      )
    : undefined;
  const daily = challenges.find((c) => c.id === dailyId);
  const active = Object.keys(filters).length > 0;
  const solvedCount = statuses ? Object.values(statuses).filter((s) => s === "solved").length : 0;

  return (
    <div className="space-y-8">
      <section
        aria-labelledby={`${ids}-daily`}
        className="rounded-card border border-accent bg-surface p-5"
        data-testid="daily-challenge"
      >
        <p id={`${ids}-daily`} className="text-sm font-medium text-accent-text">
          Daily challenge{today ? ` · ${today}` : ""}
        </p>
        {daily ? (
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0 space-y-2">
              <h2 className="text-2xl font-bold">{daily.title}</h2>
              <div className="flex flex-wrap items-center gap-3">
                <DifficultyBadge difficulty={daily.difficulty} />
                <AccessBadge access={daily.access} billing={billing} />
                <span className="text-sm text-muted">{daily.trackTitle}</span>
                {statuses ? <StatusBadge status={statusOf(daily.id)} /> : null}
              </div>
              <p className="max-w-prose text-muted">{daily.blurb}</p>
            </div>
            <Link
              href={`/challenges/${daily.id}`}
              className={buttonClasses("primary", "md")}
              data-testid="daily-link"
            >
              Solve today&apos;s challenge
            </Link>
          </div>
        ) : (
          <div className="mt-3 space-y-2" aria-hidden>
            <div className="h-7 w-48 animate-pulse rounded-control bg-border" />
            <div className="h-4 w-72 max-w-full animate-pulse rounded-control bg-border" />
          </div>
        )}
      </section>

      <section aria-labelledby={`${ids}-all`} className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id={`${ids}-all`} className="text-xl font-bold">
            All challenges
          </h2>
          {statuses ? (
            <p className="text-sm text-muted">
              {solvedCount} of {challenges.length} solved
            </p>
          ) : null}
        </div>
        <form
          role="search"
          aria-label="Filter challenges"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
          onSubmit={(e) => e.preventDefault()}
        >
          <div className="space-y-1 sm:col-span-2 lg:col-span-1">
            <label htmlFor={`${ids}-q`} className="block text-sm font-medium">
              Search
            </label>
            <input
              id={`${ids}-q`}
              type="search"
              value={filters.query ?? ""}
              onChange={(e) => update({ query: e.target.value })}
              placeholder="Title or concept"
              className="h-10 w-full rounded-control border border-control-border bg-surface px-3 text-sm text-foreground placeholder:text-muted"
              data-testid="challenge-search"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor={`${ids}-track`} className="block text-sm font-medium">
              Track
            </label>
            <select
              id={`${ids}-track`}
              value={filters.track ?? ""}
              onChange={(e) => update({ track: e.target.value })}
              className={selectClasses}
            >
              <option value="">All tracks</option>
              {options.tracks.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor={`${ids}-concept`} className="block text-sm font-medium">
              Concept
            </label>
            <select
              id={`${ids}-concept`}
              value={filters.concept ?? ""}
              onChange={(e) => update({ concept: e.target.value })}
              className={selectClasses}
            >
              <option value="">All concepts</option>
              {options.concepts.map((c) => (
                <option key={c} value={c}>
                  {conceptLabel(c)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor={`${ids}-difficulty`} className="block text-sm font-medium">
              Difficulty
            </label>
            <select
              id={`${ids}-difficulty`}
              value={filters.difficulty ?? ""}
              onChange={(e) =>
                update({ difficulty: e.target.value as ChallengeFilters["difficulty"] })
              }
              className={selectClasses}
            >
              <option value="">Any difficulty</option>
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {DIFFICULTY_LABELS[d]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor={`${ids}-status`} className="block text-sm font-medium">
              Status
            </label>
            <select
              id={`${ids}-status`}
              value={filters.status ?? ""}
              onChange={(e) => update({ status: e.target.value as ChallengeFilters["status"] })}
              className={selectClasses}
            >
              <option value="">Any status</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        </form>
        <div className="flex flex-wrap items-center gap-3">
          <p
            role="status"
            aria-live="polite"
            className="text-sm text-muted"
            data-testid="challenge-count"
          >
            {active
              ? `Showing ${visible.length} of ${challenges.length} challenges`
              : `${challenges.length} challenges`}
          </p>
          {active ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                update({
                  track: "",
                  concept: "",
                  difficulty: undefined,
                  status: undefined,
                  query: "",
                })
              }
            >
              Clear filters
            </Button>
          ) : null}
        </div>
        {visible.length === 0 ? (
          <p className="rounded-card border border-border bg-surface p-5 text-muted">
            No challenge matches these filters. Try another concept or clear the filters.
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2" data-testid="challenge-list">
            {visible.map((c) => (
              <li
                key={c.id}
                className="relative flex flex-col gap-2 rounded-card border border-border bg-surface p-4 focus-within:border-accent hover:border-accent"
                data-challenge={c.id}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-lg font-bold">
                    <Link
                      href={`/challenges/${c.id}`}
                      className="after:absolute after:inset-0 after:content-['']"
                    >
                      {c.title}
                    </Link>
                  </h3>
                  {statuses ? <StatusBadge status={statusOf(c.id)} /> : null}
                </div>
                <p className="text-sm text-muted">{c.blurb}</p>
                <div className="mt-auto flex flex-wrap items-center gap-2 text-xs text-muted">
                  <DifficultyBadge difficulty={c.difficulty} />
                  <AccessBadge access={c.access} billing={billing} />
                  <span>{c.trackTitle}</span>
                  <span aria-hidden>·</span>
                  <span>{c.concepts.map(conceptLabel).join(", ")}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
