"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { DifficultyBadge } from "@/components/challenges/badges";
import { Button, buttonClasses } from "@/components/ui/Button";
import { useLocalToday } from "@/lib/challenges/today";
import { useUrlQuery } from "@/lib/challenges/url-query";
import { formatDayKey, tagLabel } from "@/lib/studio/format";
import {
  filterPracticeFamilies,
  PRACTICE_COUNT,
  PRACTICE_FAMILIES,
  VARIANTS_PER_FAMILY,
} from "@/lib/practice/metadata";
import {
  dailyPracticeId,
  parsePracticeId,
  practiceId,
  surprisePracticeId,
} from "@/lib/practice/selection";
import { itemKey, useProgress } from "@/lib/progress/store";

const control =
  "mt-1 h-11 w-full rounded-control border border-control-border bg-surface px-3 text-sm text-foreground";
const FAMILIES_PER_PAGE = 30;

export function PracticeBank() {
  const familiesHeading = useRef<HTMLHeadingElement>(null);
  const [search, setSearch] = useUrlQuery();
  const params = new URLSearchParams(search);
  const filters = {
    query: params.get("q") ?? "",
    difficulty: params.get("difficulty") ?? "",
    family: params.get("family") ?? "",
  };
  const families = filterPracticeFamilies(filters);
  const pageCount = Math.max(1, Math.ceil(families.length / FAMILIES_PER_PAGE));
  const requestedPage = params.get("page") ?? "1";
  const parsedPage = /^\d+$/.test(requestedPage) ? Number(requestedPage) : 1;
  const page = Number.isSafeInteger(parsedPage) ? Math.min(Math.max(parsedPage, 1), pageCount) : 1;
  const visibleFamilies = families.slice((page - 1) * FAMILIES_PER_PAGE, page * FAMILIES_PER_PAGE);
  const completions = useProgress((state) => state.completions);
  const loaded = useProgress((state) => state.loaded);
  const load = useProgress((state) => state.load);
  const today = useLocalToday();
  const dailyId = today ? dailyPracticeId(today) : undefined;
  const daily = dailyId ? parsePracticeId(dailyId) : undefined;
  const surpriseId = today ? surprisePracticeId(families, today) : undefined;
  const solvedCount = Object.values(completions).filter(
    (item) => item.itemType === "challenge" && !!parsePracticeId(item.itemId),
  ).length;

  useEffect(() => {
    void load();
  }, [load]);

  function update(key: string, value: string) {
    const next = new URLSearchParams(search);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    setSearch(next);
  }

  function changePage(nextPage: number) {
    const next = new URLSearchParams(search);
    if (nextPage === 1) next.delete("page");
    else next.set("page", String(nextPage));
    setSearch(next);
    requestAnimationFrame(() => familiesHeading.current?.focus());
  }

  return (
    <div className="space-y-8">
      <section
        aria-labelledby="daily-practice-heading"
        className="rounded-card border border-accent bg-surface p-5"
        data-testid="daily-practice"
      >
        <p className="text-sm font-medium text-accent-text">
          Daily practice{today ? ` · ${formatDayKey(today)}` : ""}
        </p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <h2 id="daily-practice-heading" className="text-2xl font-bold">
              {daily ? daily.family.title : "A fresh problem every day"}
            </h2>
            <p className="max-w-prose text-muted">
              {daily
                ? `${daily.family.description} Variant ${daily.variant} of ${VARIANTS_PER_FAMILY}.`
                : "Your daily pick uses your local calendar date."}
            </p>
          </div>
          {dailyId ? (
            <Link
              href={`/practice/${dailyId}`}
              className={buttonClasses()}
              data-testid="daily-practice-link"
            >
              Try today&apos;s variant
            </Link>
          ) : null}
        </div>
      </section>

      <section aria-labelledby="practice-families-heading" className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="practice-families-heading"
            ref={familiesHeading}
            tabIndex={-1}
            className="text-2xl font-bold"
          >
            Choose a skill to drill
          </h2>
          <p className="text-sm text-muted" data-testid="practice-progress">
            {loaded
              ? `${solvedCount} / ${PRACTICE_COUNT.toLocaleString("en-US")} variants solved`
              : "Loading your progress…"}
          </p>
        </div>
        <form
          role="search"
          aria-label="Filter practice families"
          onSubmit={(event) => event.preventDefault()}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1.5fr_auto]"
        >
          <label className="text-sm font-medium">
            Search practice
            <input
              type="search"
              className={control}
              placeholder="Arrays, strings, binary search…"
              value={filters.query}
              onChange={(event) => update("q", event.target.value)}
            />
          </label>
          <label className="text-sm font-medium">
            Difficulty
            <select
              className={control}
              value={filters.difficulty}
              onChange={(event) => update("difficulty", event.target.value)}
            >
              <option value="">All difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </label>
          <label className="text-sm font-medium">
            Practice family
            <select
              className={control}
              value={filters.family}
              onChange={(event) => update("family", event.target.value)}
            >
              <option value="">All families</option>
              {PRACTICE_FAMILIES.map((family) => (
                <option key={family.id} value={family.id}>
                  {family.title}
                </option>
              ))}
            </select>
          </label>
          <Button
            variant="secondary"
            className="self-end"
            onClick={() => setSearch(new URLSearchParams())}
          >
            Clear filters
          </Button>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted" role="status">
            {families.length} of {PRACTICE_FAMILIES.length} families ·{" "}
            {(families.length * VARIANTS_PER_FAMILY).toLocaleString("en-US")} practice variants
          </p>
          {surpriseId ? (
            <Link
              href={`/practice/${surpriseId}`}
              className={buttonClasses("secondary", "sm")}
              data-testid="surprise-practice-link"
            >
              Surprise me from these results
            </Link>
          ) : null}
        </div>

        {families.length === 0 ? (
          <div className="rounded-card border border-border bg-surface p-6">
            <h3 className="font-bold">No practice family matches these filters</h3>
            <p className="mt-2 text-muted">
              Try a broader search or clear the filters to explore all {PRACTICE_FAMILIES.length}{" "}
              families.
            </p>
          </div>
        ) : (
          <ul
            className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
            data-testid="practice-family-list"
          >
            {visibleFamilies.map((family) => {
              const variants = Array.from({ length: VARIANTS_PER_FAMILY }, (_, index) =>
                practiceId(family.id, index + 1),
              );
              const solved = variants.filter(
                (id) => !!completions[itemKey("challenge", id)],
              ).length;
              const next =
                variants.find((id) => !completions[itemKey("challenge", id)]) ?? variants[0]!;
              return (
                <li
                  key={family.id}
                  className="flex flex-col rounded-card border border-border bg-surface p-5"
                  data-practice-family={family.id}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <DifficultyBadge difficulty={family.difficulty} />
                    <span className="font-mono text-xs text-muted">60 variants</span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold">{family.title}</h3>
                  <p className="mt-2 flex-1 text-sm text-muted">{family.description}</p>
                  <p className="mt-3 text-xs text-muted">
                    {family.concepts.map(tagLabel).join(" · ")}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                    <Link
                      href={`/practice/${next}`}
                      className={buttonClasses("secondary", "sm")}
                      aria-label={`${solved ? "Continue" : "Start"} ${family.title}`}
                    >
                      {solved === VARIANTS_PER_FAMILY
                        ? "Practice again"
                        : solved
                          ? "Continue practice"
                          : "Start practicing"}
                    </Link>
                    <span className="text-xs text-muted">{solved} / 60 solved</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {pageCount > 1 ? (
          <nav
            aria-label="Practice family pages"
            className="flex flex-wrap items-center justify-center gap-3"
          >
            <Button
              variant="secondary"
              size="sm"
              disabled={page === 1}
              onClick={() => changePage(page - 1)}
            >
              Previous page
            </Button>
            <span className="text-sm text-muted" aria-live="polite">
              Page {page} of {pageCount} · showing {(page - 1) * FAMILIES_PER_PAGE + 1}–
              {Math.min(page * FAMILIES_PER_PAGE, families.length)} of {families.length} families
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={page === pageCount}
              onClick={() => changePage(page + 1)}
            >
              Next page
            </Button>
          </nav>
        ) : null}
      </section>
    </div>
  );
}
