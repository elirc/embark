"use client";

/**
 * The challenge list (SPEC 5.9): the daily challenge, filters (track, concept, difficulty,
 * status) and a search within the list. Filters live in the URL query (`?difficulty=easy`), so
 * a filtered list can be linked to and survives a reload (`/challenges?track=first-steps`).
 * The list shows a page of cards at a time ("Show more"), so a phone never gets 300 cards.
 */
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AccessBadge } from "@/components/catalogue/AccessBadge";
import { useCoalescedUrlQuery } from "@/components/catalogue/coalesce";
import { trackLabel } from "@/components/catalogue/labels";
import { NoMatch } from "@/components/catalogue/NoMatch";
import { SearchField } from "@/components/catalogue/SearchField";
import { Button, buttonClasses } from "@/components/ui/Button";
import { STANDALONE_TEXT_LINK } from "@/components/ui/text-link";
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
import { useLocalToday } from "@/lib/challenges/today";
import { DifficultyBadge, StatusBadge } from "./badges";

/** Cards per page of the list. */
export const PAGE_SIZE = 24;

const selectClasses =
  "h-10 w-full rounded-control border border-control-border bg-surface px-2 text-sm text-foreground";

/** The same link pattern as project and track cards: the whole card is the target and ring. */
const cardLinkClasses =
  "after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus focus-visible:after:outline-solid";

// The daily card's title and blurb keep a fixed number of lines (two-line title and three-line
// blurb on phones, one and two from `sm`), and the skeleton below reserves exactly those lines,
// so the date arriving after hydration never pushes the list down.
const dailyTitleClasses =
  "line-clamp-2 min-h-[2lh] text-xl font-bold sm:line-clamp-1 sm:min-h-0 sm:text-2xl";
const dailyBlurbClasses = "line-clamp-3 min-h-[3lh] text-muted sm:line-clamp-2 sm:min-h-[2lh]";

function noMatchHint(filters: ChallengeFilters): string {
  if (filters.status === "solved") return "Challenges you solve appear here.";
  if (filters.status === "in-progress") return "Challenges you have started appear here.";
  const others = filters.track || filters.concept || filters.difficulty || filters.status;
  if (filters.query && !others) {
    return `Nothing matches “${filters.query.trim()}”. Try a shorter word or another spelling.`;
  }
  return "Try another track, concept or difficulty, or clear the filters.";
}

function DailySkeleton() {
  const bar = "animate-pulse rounded-control bg-border";
  return (
    <div className="mt-2 flex flex-wrap items-end justify-between gap-4" aria-hidden>
      <div className="w-[65ch] max-w-full min-w-0 space-y-2">
        <div className="flex min-h-[2lh] flex-col justify-center text-xl leading-[1.2] sm:min-h-[1lh] sm:text-2xl">
          <span className={`${bar} block h-[0.9em] w-48 max-w-full`} />
        </div>
        <div className="flex items-center gap-3">
          <span
            className={`${bar} rounded-pill border border-transparent px-2 py-0.5 text-xs text-transparent`}
          >
            Medium
          </span>
          <span className={`${bar} h-4 w-24`} />
        </div>
        <div className="flex min-h-[3lh] flex-col sm:min-h-[2lh]">
          {[0, 1, 2].map((i) => (
            <span key={i} className={`flex h-[1lh] items-center ${i === 2 ? "sm:hidden" : ""}`}>
              <span className={`${bar} block h-3.5 ${i === 0 ? "w-full" : "w-4/5"}`} />
            </span>
          ))}
        </div>
      </div>
      <span className={`${bar} h-11 w-56 max-w-full`} />
    </div>
  );
}

export function ChallengeList({
  challenges,
  billing = false,
}: {
  challenges: ChallengeSummary[];
  /** SPEC 5.17: Free / Pro badges show only while billing is on. */
  billing?: boolean;
}) {
  const [search, setSearch, flushSearch] = useCoalescedUrlQuery();
  const filters = useMemo(() => parseFilterParams(new URLSearchParams(search)), [search]);
  const [statuses, setStatuses] = useState<Record<string, ChallengeStatus> | null>(null);
  const [page, setPage] = useState({ search, limit: PAGE_SIZE });
  const focusFrom = useRef<number | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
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

  // After "Show more", move focus to the first new card so keyboard users continue from there.
  useEffect(() => {
    if (focusFrom.current === null) return;
    const index = focusFrom.current;
    focusFrom.current = null;
    listRef.current?.querySelectorAll<HTMLAnchorElement>("li[data-challenge] h3 a")[index]?.focus();
  });

  const update = (patch: Partial<ChallengeFilters>) => {
    const next: ChallengeFilters = { ...filters, ...patch };
    for (const key of Object.keys(next) as (keyof ChallengeFilters)[]) {
      if (!next[key]) delete next[key];
    }
    setSearch(filterParams(next));
  };
  const clearFilters = () =>
    update({ track: "", concept: "", difficulty: undefined, status: undefined, query: "" });

  const statusOf = (id: string): ChallengeStatus => statuses?.[id] ?? "not-started";
  const visible = filterChallenges(challenges, filters, statusOf);
  // A new filter starts again from the first page.
  const limit = page.search === search ? page.limit : PAGE_SIZE;
  const shown = visible.slice(0, limit);
  const remaining = visible.length - shown.length;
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
    // A card clicked within the URL write's short delay still leaves the filters in history.
    <div className="space-y-8" onClickCapture={flushSearch}>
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
              <h2 className={dailyTitleClasses}>{daily.title}</h2>
              <div className="flex flex-wrap items-center gap-3">
                <DifficultyBadge difficulty={daily.difficulty} />
                <AccessBadge access={daily.access} billing={billing} />
                <span className="text-sm text-muted">
                  {trackLabel({ order: daily.trackOrder, title: daily.trackTitle })}
                </span>
                {statuses ? <StatusBadge status={statusOf(daily.id)} /> : null}
              </div>
              <p className={`max-w-prose ${dailyBlurbClasses}`}>{daily.blurb}</p>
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
          <DailySkeleton />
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
          id="challenge-filters"
          className="grid scroll-mt-20 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
          onSubmit={(e) => e.preventDefault()}
        >
          <div className="space-y-1 sm:col-span-2 lg:col-span-1">
            <label htmlFor={`${ids}-q`} className="block text-sm font-medium">
              Search
            </label>
            <SearchField
              id={`${ids}-q`}
              value={filters.query ?? ""}
              onChange={(query) => update({ query })}
              placeholder="Title or concept"
              className="text-sm"
              testId="challenge-search"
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
                  {trackLabel(t)}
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
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : null}
        </div>
        {visible.length === 0 ? (
          <NoMatch
            title="No challenge matches these filters."
            hint={noMatchHint(filters)}
            actionLabel="Show all challenges"
            onAction={clearFilters}
            testId="challenge-no-match"
          />
        ) : (
          <>
            <ul
              ref={listRef}
              className="grid grid-cols-1 gap-3 md:grid-cols-2"
              data-testid="challenge-list"
            >
              {shown.map((c) => (
                <li
                  key={c.id}
                  className="relative flex flex-col gap-2 rounded-card border border-border bg-surface p-4 transition-colors duration-150 focus-within:border-control-border hover:border-control-border"
                  data-challenge={c.id}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-lg font-bold">
                      <Link href={`/challenges/${c.id}`} className={cardLinkClasses}>
                        {c.title}
                      </Link>
                    </h3>
                    {statuses ? <StatusBadge status={statusOf(c.id)} /> : null}
                  </div>
                  <p className="line-clamp-3 text-sm text-muted">{c.blurb}</p>
                  <div className="mt-auto flex flex-wrap items-center gap-2 text-xs text-muted">
                    <DifficultyBadge difficulty={c.difficulty} />
                    <AccessBadge access={c.access} billing={billing} />
                    {/* One item, with the separator glued to its neighbours, so a narrow card
                        wraps the whole line rather than leaving a "·" at a line end. */}
                    <span>
                      {trackLabel({ order: c.trackOrder, title: c.trackTitle })}
                      {c.concepts.length > 0 ? ` · ${c.concepts.map(conceptLabel).join(", ")}` : ""}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            <div
              className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2"
              data-testid="challenge-pager"
            >
              {remaining > 0 ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    focusFrom.current = shown.length;
                    setPage({ search, limit: limit + PAGE_SIZE });
                  }}
                  data-testid="challenge-more"
                >
                  Show {Math.min(PAGE_SIZE, remaining)} more
                  <span className="text-muted">({remaining} left)</span>
                </Button>
              ) : null}
              {shown.length > PAGE_SIZE / 2 ? (
                <a href="#challenge-filters" className={`${STANDALONE_TEXT_LINK} text-sm`}>
                  Back to the filters
                </a>
              ) : null}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
