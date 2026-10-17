"use client";

import Link from "next/link";
import { useState } from "react";
import { learningActivity, recommendations } from "@/lib/studio/discovery";
import { studioHref } from "@/lib/studio/modes";
import type { ConceptSummary } from "@/lib/studio/planner";
import { useStudio } from "@/lib/studio/store";
import { formatDayKey, formatMonthKey, formatShortDayKey, plural } from "@/lib/studio/format";
import { ProgressBar } from "./ProgressBar";

const control =
  "mt-2 min-h-11 w-full min-w-0 rounded-control border border-control-border bg-surface px-3 py-2 text-sm";
const confidenceLabels = { 1: "Unsure", 2: "Getting there", 3: "Confident" } as const;

export function StudyInsights({ concepts }: { concepts: ConceptSummary[] }) {
  const studio = useStudio();
  const [query, setQuery] = useState("");
  const [onlyUnsure, setOnlyUnsure] = useState(false);
  // Fill the screen while the store loads, so the footer does not jump when the history renders.
  if (!studio.ready)
    return (
      <p role="status" className="min-h-screen">
        Loading your study history…
      </p>
    );
  const activity = learningActivity(concepts, studio.data);
  const picks = recommendations(concepts, studio.data);
  const shown = concepts.filter(
    (concept) =>
      (!onlyUnsure || studio.data.confidence[concept.id] === 1) &&
      `${concept.title} ${concept.tags.join(" ")}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const goals = [...new Set([3, 6, 12, 24, 40, 60, studio.data.weeklyGoal])].sort((a, b) => a - b);
  return (
    <section aria-labelledby="insights-heading">
      <h2 id="insights-heading" className="text-2xl font-bold">
        See your learning take shape
      </h2>
      <p className="mt-2 max-w-3xl text-muted">
        Plan a manageable week, notice what you have practiced, and choose where to go next. These
        views use the activity retained on this device.
      </p>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="rounded-card border border-border bg-surface p-5">
          <h3 className="text-lg font-bold">Your weekly target</h3>
          <p className="mt-3 text-3xl font-bold text-accent-text">
            {activity.weeklyFinished}{" "}
            <span className="text-base font-normal text-muted">
              / {studio.data.weeklyGoal} activities
            </span>
          </p>
          <ProgressBar
            size="md"
            className="mt-4"
            label="Weekly activities completed"
            max={studio.data.weeklyGoal}
            value={activity.weeklyFinished}
          />
          <p className="mt-2 text-sm text-muted">
            Week of {formatDayKey(activity.weekStart)}. Each concept/mode counts once this week
            after a correct answer or completed self-assessment.
          </p>
          <label className="mt-4 block text-sm font-medium">
            Weekly activity goal
            <select
              className={control}
              value={studio.data.weeklyGoal}
              onChange={(event) => studio.setWeeklyGoal(Number(event.target.value))}
            >
              {goals.map((value) => (
                <option key={value} value={value}>
                  {value} activities
                </option>
              ))}
            </select>
          </label>
          {activity.weeklyFinished >= studio.data.weeklyGoal && (
            <p className="mt-3 text-sm font-medium text-accent-text">
              You reached your target. Review something useful or take a break.
            </p>
          )}
        </div>
        <div className="rounded-card border border-border bg-surface p-5">
          <h3 className="text-lg font-bold">Your last 28 days</h3>
          <p className="mt-2 text-sm text-muted">
            {plural(activity.activeDays, "day")} with activity
            {activity.days.length > 0 &&
              `, ${formatShortDayKey(activity.days[0]!.date)} to ${formatShortDayKey(activity.days.at(-1)!.date)}`}
            . Numbers show distinct concept/mode responses each day; repeats on the same day count
            once.
          </p>
          <ol
            className="mt-5 grid grid-cols-7 gap-2"
            aria-label="Daily study activity, oldest first"
          >
            {activity.days.map((day, index) => {
              const dayOfMonth = Number(day.date.slice(-2));
              // Name the month on the first day shown and wherever a new month starts.
              const month = index === 0 || dayOfMonth === 1 ? formatMonthKey(day.date) : null;
              return (
                <li
                  key={day.date}
                  aria-label={`${formatDayKey(day.date)}: ${day.tried} activities tried, ${day.finished} finished`}
                  title={`${formatDayKey(day.date)}: ${day.tried} tried, ${day.finished} finished`}
                  className={`flex min-h-12 flex-col items-center justify-center rounded-control border text-xs ${day.tried > 0 ? "border-accent bg-accent/15" : "border-border bg-background text-muted"}`}
                >
                  {month && <span className="font-medium text-accent-text">{month}</span>}
                  <span>{dayOfMonth}</span>
                  <span className="mt-1 font-bold">{day.tried}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-bold">Suggested next steps</h3>
        <Link
          href="/studio/check"
          className="inline-flex min-h-11 items-center font-medium text-accent-text"
        >
          Take a knowledge check →
        </Link>
      </div>
      <p className="mt-2 text-sm text-muted">
        Revisit requests come first, then your confidence ratings, then unexplored concepts. This is
        a study suggestion, not a mastery score.
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {picks.map(({ concept, reason, modeId }) => (
          <article key={concept.id} className="rounded-card border border-border bg-surface p-5">
            <p className="text-xs text-accent-text">{reason}</p>
            <h4 className="mt-2 font-bold">{concept.title}</h4>
            <p className="mt-2 text-sm text-muted">{concept.summary}</p>
            {modeId ? (
              <Link
                href={studioHref(concept.id, modeId)}
                prefetch={false}
                className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-accent-text"
              >
                Study this idea →
              </Link>
            ) : (
              <p className="mt-3 text-sm text-muted">Restore a mode in Mode lab to start.</p>
            )}
          </article>
        ))}
      </div>
      <h3 className="mt-8 text-xl font-bold">Confidence journal</h3>
      <p className="mt-2 text-sm text-muted">
        Mark how you feel about a concept. Self-ratings are saved separately from checked answers
        and can guide your next session.
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-4">
        <label className="min-w-0 flex-1 basis-56 text-sm font-medium">
          Find a concept to rate
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className={control}
            placeholder="Search names or tags"
          />
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={onlyUnsure}
            onChange={(event) => setOnlyUnsure(event.target.checked)}
            className="size-4 accent-accent"
          />
          Only unsure concepts
        </label>
      </div>
      <p className="mt-3 text-xs text-muted">
        {shown.length} matches. Showing the first 24; search to narrow the list.
      </p>
      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {shown.slice(0, 24).map((concept) => (
          <label
            key={concept.id}
            className="min-w-0 rounded-card border border-border bg-surface p-4 text-sm font-medium"
          >
            {concept.title}
            <select
              aria-label={`Confidence for ${concept.title}`}
              value={studio.data.confidence[concept.id] ?? ""}
              className={control}
              onChange={(event) =>
                studio.setConfidence(concept.id, Number(event.target.value) as 1 | 2 | 3)
              }
            >
              <option value="" disabled>
                Not rated yet
              </option>
              {([1, 2, 3] as const).map((value) => (
                <option key={value} value={value}>
                  {confidenceLabels[value]}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {!shown.length && (
        <p className="mt-4 text-muted">
          No matching concepts. Change your search or turn off the unsure filter.
        </p>
      )}
    </section>
  );
}
