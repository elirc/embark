"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { plural } from "@/lib/studio/format";
import { STUDIO_MODES, studioHref } from "@/lib/studio/modes";
import { sessionHref, type ConceptSummary } from "@/lib/studio/planner";
import {
  conceptEvidence,
  dueReviewPlan,
  reviewSchedule,
  type EvidenceStatus,
} from "@/lib/studio/review";
import { useStudio } from "@/lib/studio/store";

const LABELS: Record<EvidenceStatus, string> = {
  new: "Not explored",
  exploring: "Exploring",
  practicing: "Checked practice",
  revisit: "Needs another look",
};
/** Studied concepts first (needs a look, then checked, then exploring), new ones last. */
const ORDER: Record<EvidenceStatus, number> = { revisit: 0, practicing: 1, exploring: 2, new: 3 };
/** The evidence map shows a page of cards at a time, like the review schedule above it. */
const PAGE = 24;
const COLORS: Record<EvidenceStatus, string> = {
  new: "border-border",
  exploring: "border-control-border",
  practicing: "border-success/60 bg-success/5",
  revisit: "border-accent",
};

export function ReviewDesk({
  concepts,
  tracks,
}: {
  concepts: ConceptSummary[];
  tracks: { id: string; title: string }[];
}) {
  const { data, ready } = useStudio();
  const [now, setNow] = useState(() => Date.now());
  const [track, setTrack] = useState("all");
  const [filter, setFilter] = useState("all");
  const [visible, setVisible] = useState(PAGE);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const schedule = reviewSchedule(data, new Set(concepts.map((item) => item.id)), now);
  const visibleSchedule = schedule.filter(
    (item) =>
      track === "all" || concepts.find((concept) => concept.id === item.conceptId)?.track === track,
  );
  const plan = dueReviewPlan(visibleSchedule, data, now);
  const due = visibleSchedule.filter((item) => item.dueAt <= now);
  const enabledDue = due.filter((item) => data.ratings[item.modeId] !== "hide");
  const evidence = conceptEvidence(concepts, data)
    .filter(
      (item) =>
        (track === "all" || item.concept.track === track) &&
        (filter === "all" || item.status === filter),
    )
    .sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  const checked = evidence.reduce((sum, item) => sum + item.checked, 0);
  const correct = evidence.reduce((sum, item) => sum + item.correct, 0);
  // With nothing explored yet, "all concepts" would be hundreds of identical "Not explored"
  // cards. Teach the first step instead; the "Not explored" filter still lists them on request.
  const nothingExplored =
    filter === "all" && evidence.length > 0 && evidence.every((item) => item.status === "new");
  return (
    <section aria-labelledby="review-heading">
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 id="review-heading" className="text-2xl font-bold">
            Revisit it before it fades
          </h2>
          <p className="mt-2 max-w-2xl leading-relaxed text-muted">
            Misses and “another look” requests are due immediately. Successful checks and recalled
            flashcards return after 1, 3, 7, 14, then 30 days. Only successes at least 24 hours
            apart extend an interval.
          </p>
          <p className="mt-3 text-sm text-muted">
            This is a practice schedule, not a memory score. Reading and written self-assessments
            don’t count as checked answers. Your latest response in each mode drives the evidence
            map.
          </p>
        </div>
        <div className="rounded-card border border-border bg-surface p-5">
          <p className="text-3xl font-bold text-accent-text">
            {ready ? enabledDue.length : "—"}
            <span className="ml-2 text-sm font-normal text-muted">
              activities due in enabled modes
            </span>
          </p>
          {ready && plan.length > 0 ? (
            <Link
              prefetch={false}
              href={sessionHref(plan)}
              className={buttonClasses("primary", "md", "mt-4")}
            >
              Review {plan.length} due activities →
            </Link>
          ) : (
            <p className="mt-4 text-sm text-muted">
              {ready
                ? "Your queue is clear. Try a prediction, quiz, code cloze, or recall card to start a review schedule."
                : "Loading your review queue…"}
            </p>
          )}
          {ready && due.length > enabledDue.length && (
            <p className="mt-3 text-xs text-muted">
              {due.length - enabledDue.length} due activities use hidden modes. Restore them in Mode
              lab when you want to revisit.
            </p>
          )}
        </div>
      </div>
      <div className="mt-7 flex flex-wrap gap-4">
        <label className="min-w-52 flex-1 text-sm font-medium">
          Review topic
          <select
            disabled={!ready}
            className="mt-2 block min-h-11 w-full rounded-control border border-control-border bg-surface px-3"
            value={track}
            onChange={(event) => {
              setTrack(event.target.value);
              setVisible(PAGE);
            }}
          >
            <option value="all">All topics</option>
            {tracks.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-52 flex-1 text-sm font-medium">
          Evidence filter
          <select
            disabled={!ready}
            className="mt-2 block min-h-11 w-full rounded-control border border-control-border bg-surface px-3"
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
              setVisible(PAGE);
            }}
          >
            <option value="all">All concepts</option>
            {Object.entries(LABELS).map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <details className="mt-5 rounded-card border border-border bg-surface p-4">
        <summary className="cursor-pointer font-medium">
          Review schedule ({ready ? visibleSchedule.length : 0} activities)
        </summary>
        <ul className="mt-3 divide-y divide-border">
          {ready &&
            visibleSchedule.slice(0, 24).map((item) => (
              <li
                key={`${item.conceptId}:${item.modeId}`}
                className="flex flex-wrap justify-between gap-2 py-3 text-sm"
              >
                <Link
                  className="underline underline-offset-4"
                  href={studioHref(item.conceptId, item.modeId)}
                >
                  {concepts.find((concept) => concept.id === item.conceptId)?.title} ·{" "}
                  {STUDIO_MODES.find((mode) => mode.id === item.modeId)?.title}
                </Link>
                <span className="text-muted">
                  {item.dueAt <= now
                    ? "Due now"
                    : `In ${Math.ceil((item.dueAt - now) / 86_400_000)} day(s)`}
                  {data.ratings[item.modeId] === "hide" ? " · hidden" : ""}
                </span>
              </li>
            ))}
        </ul>
        {!visibleSchedule.length && (
          <p className="mt-3 text-sm text-muted">
            Your first checked attempt or flashcard assessment will appear here.
          </p>
        )}
        {visibleSchedule.length > 24 && (
          <p className="mt-3 text-xs text-muted">
            Showing the next 24 activities. Due sessions continue through the queue as you complete
            them.
          </p>
        )}
      </details>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-bold">Your evidence map</h3>
        <p className="text-sm text-muted">
          {correct} correct / {checked} latest checked responses ·{" "}
          {nothingExplored
            ? "no concepts explored yet"
            : evidence.length > visible
              ? `showing ${visible} of ${evidence.length} concepts`
              : `${plural(evidence.length, "concept")} shown`}
        </p>
      </div>
      {nothingExplored ? (
        <div className="mt-4 rounded-card border border-dashed border-control-border p-6 text-center sm:p-8">
          <p className="font-medium">Answer a check or a prediction to start your evidence map.</p>
          <p className="mx-auto mt-2 max-w-xl text-sm text-muted">
            Each concept you try appears here with your latest result, so you can see what to
            revisit. Choose “Not explored” above to browse everything you have not tried yet.
          </p>
          <Link href="/studio/check" className={buttonClasses("secondary", "md", "mt-5")}>
            Take a knowledge check →
          </Link>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {evidence.slice(0, visible).map(({ concept, status, modesTried }) => (
            <Link
              key={concept.id}
              href={studioHref(
                concept.id,
                status === "revisit"
                  ? (due.find((item) => item.conceptId === concept.id)?.modeId ?? "quiz")
                  : "walkthrough",
              )}
              className={`rounded-card border bg-surface p-4 ${COLORS[status]}`}
            >
              <span className="text-xs font-medium text-muted">{LABELS[status]}</span>
              <h4 className="mt-2 font-bold">{concept.title}</h4>
              <p className="mt-2 text-xs text-muted">{plural(modesTried, "mode")} explored</p>
            </Link>
          ))}
        </div>
      )}
      {!nothingExplored && evidence.length > visible && (
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <button
            type="button"
            className={buttonClasses("secondary")}
            onClick={() => setVisible((value) => value + PAGE * 2)}
          >
            Show more concepts
          </button>
          <p className="text-sm text-muted">
            Showing {visible} of {evidence.length}. Pick a topic or evidence filter to narrow the
            map.
          </p>
        </div>
      )}
      {!evidence.length && (
        <p className="mt-5 text-muted">No concepts match this topic and evidence filter yet.</p>
      )}
    </section>
  );
}
