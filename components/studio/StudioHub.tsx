"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { latestAttempts } from "@/lib/studio/data";
import { STUDIO_MODES, studioHref } from "@/lib/studio/modes";
import {
  buildStudyPlan,
  localDateKey,
  sessionHref,
  type ConceptSummary,
} from "@/lib/studio/planner";
import { useStudio } from "@/lib/studio/store";
import type { StudioModeId } from "@/lib/studio/types";
import { STUDIO_TABS, STUDIO_TAB_LABELS, type StudioTab } from "@/lib/studio/navigation";
import { LearningPaths } from "./LearningPaths";
import { ReviewDesk } from "./ReviewDesk";
import { Collections } from "./Collections";
import { ModeLab } from "./ModeLab";
import { StudioNotebook } from "./StudioNotebook";
import { StudyPlanner } from "./StudyPlanner";
import { SessionRecipes } from "./SessionRecipes";
import { StudyInsights } from "./StudyInsights";
import { ModeTrials } from "./ModeTrials";
const StudyWorkshop = dynamic(
  () => import("./StudyWorkshop").then((module) => module.StudyWorkshop),
  {
    loading: () => <p role="status">Loading study tools…</p>,
  },
);

const control =
  "min-h-11 w-full rounded-control border border-control-border bg-surface px-3 py-2 text-sm";

export function StudioHub({
  concepts,
  tracks,
  initialTab = "library",
  practice,
  curriculum,
}: {
  concepts: ConceptSummary[];
  tracks: { id: string; title: string }[];
  initialTab?: StudioTab;
  /** Practice bank counts, passed from the server so the family metadata stays off this page. */
  practice: { families: number; variants: number };
  /** Curriculum counts from the content registry, so the copy never goes stale. */
  curriculum: { lessons: number; projects: number; challenges: number };
}) {
  const studio = useStudio();
  const searchParams = useSearchParams();
  const requestedTab = searchParams ? searchParams.get("tab") : initialTab;
  const tab: StudioTab = STUDIO_TABS.includes(requestedTab as StudioTab)
    ? (requestedTab as StudioTab)
    : "library";
  const [query, setQuery] = useState("");
  const [track, setTrack] = useState("all");
  const [level, setLevel] = useState("all");
  const [status, setStatus] = useState("all");
  const [visibleCount, setVisibleCount] = useState(48);
  const latest = latestAttempts(studio.data);
  const conceptIds = new Set(concepts.map((concept) => concept.id));
  const studied = new Set(
    latest.filter((item) => conceptIds.has(item.conceptId)).map((item) => item.conceptId),
  );
  const completed = latest.filter(
    (item) =>
      conceptIds.has(item.conceptId) &&
      (item.outcome === "correct" || item.outcome === "completed"),
  );
  const bookmarkCount = studio.data.bookmarks.filter((id) => conceptIds.has(id)).length;
  const enabled = STUDIO_MODES.filter((mode) => studio.data.ratings[mode.id] !== "hide");
  const activeMode =
    !enabled.length || enabled.some((mode) => mode.id === studio.data.preferredMode)
      ? studio.data.preferredMode
      : (enabled[0]?.id ?? "walkthrough");
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = concepts.filter(
    (concept) =>
      (track === "all" || concept.track === track) &&
      (level === "all" || concept.level === level) &&
      (status === "all" ||
        (status === "bookmarked" && studio.data.bookmarks.includes(concept.id)) ||
        (status === "new" && !studied.has(concept.id)) ||
        (status === "review" &&
          latest.some(
            (item) =>
              item.conceptId === concept.id &&
              (item.outcome === "incorrect" || item.outcome === "revisit"),
          ))) &&
      terms.every((term) =>
        `${concept.title} ${concept.summary} ${concept.tags.join(" ")}`
          .toLowerCase()
          .includes(term),
      ),
  );
  const daily = buildStudyPlan(concepts, studio.data, {
    track: "all",
    focus: "mixed",
    mode: "mixed",
    count: 3,
    seed: studio.ready ? localDateKey() : "today",
  });
  const last = studio.data.lastVisited;
  const lastConcept = concepts.find((concept) => concept.id === last?.conceptId);

  function changeTab(next: StudioTab) {
    window.history.replaceState(null, "", next === "library" ? "/studio" : `/studio?tab=${next}`);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-12">
      <section className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="py-2 sm:py-5">
          <p className="flex items-center gap-2 text-xs font-bold tracking-[0.16em] text-accent-text uppercase">
            <span className="inline-block size-2 rounded-full bg-accent" aria-hidden />
            The learning studio
          </p>
          <h1 className="mt-5 max-w-2xl font-heading text-4xl leading-tight font-bold sm:text-5xl">
            One idea.
            <br />
            {STUDIO_MODES.length} ways in.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
            Read it. Picture it. Break it. Teach it.
            <br className="hidden sm:block" /> Find what makes JavaScript click, then build a
            learning routine around it.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {studio.ready && daily.length > 0 && (
              <Link
                href={sessionHref(daily)}
                prefetch={false}
                className="rounded-control bg-accent px-5 py-3 font-medium text-on-accent"
              >
                Try today’s 3-part mix →
              </Link>
            )}
            <Link
              href="/practice"
              className="rounded-control border border-control-border bg-surface px-5 py-3 font-medium"
            >
              Coding practice →
            </Link>
            <Link
              href="/studio/check"
              className="rounded-control border border-control-border bg-surface px-5 py-3 font-medium"
            >
              Find my gaps →
            </Link>
          </div>
        </div>
        <aside
          className="relative overflow-hidden rounded-card border border-border bg-surface p-6 sm:p-8"
          aria-label="Your Studio at a glance"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold tracking-widest text-muted uppercase">
              Your workbench
            </span>
            <span className="rounded-full bg-background px-3 py-1 text-xs text-muted">
              Saved on this device
            </span>
          </div>
          <div className="my-7 grid grid-cols-3 gap-3">
            {[
              { value: concepts.length, label: "concept packs" },
              { value: STUDIO_MODES.length, label: "teaching modes" },
              { value: completed.length, label: "activities finished" },
            ].map((stat) => (
              <div key={stat.label}>
                <div className="font-heading text-3xl font-bold text-accent-text">{stat.value}</div>
                <div className="mt-2 text-xs text-muted">{stat.label}</div>
              </div>
            ))}
          </div>
          <div
            className="h-3 overflow-hidden rounded-full bg-border"
            role="progressbar"
            aria-label="Concepts explored"
            aria-valuemin={0}
            aria-valuemax={concepts.length}
            aria-valuenow={studied.size}
          >
            <span
              className="block h-full rounded-full bg-accent"
              style={{ width: `${concepts.length ? (studied.size / concepts.length) * 100 : 0}%` }}
            />
          </div>
          <p className="mt-3 text-xs text-muted">
            {studied.size} of {concepts.length} concepts explored · {bookmarkCount} bookmarks
          </p>
          <div className="mt-6 border-t border-border pt-5">
            {last && lastConcept ? (
              <Link href={studioHref(last.conceptId, last.modeId)} className="group block">
                <span className="text-xs text-muted">Pick up where you left off</span>
                <p className="mt-1 font-medium group-hover:underline">{lastConcept.title} →</p>
              </Link>
            ) : (
              <p className="text-sm leading-relaxed text-muted">
                Start with a concept you’re curious about. Your notes, bookmarks, and mode
                preferences travel with you around the Studio.
              </p>
            )}
          </div>
        </aside>
      </section>
      {studio.storageError && (
        <p role="alert" className="mt-5 rounded-card border border-error p-4 text-sm">
          Browser storage is unavailable or unreadable. Your Studio changes work for this visit;
          export them from My notebook to keep a copy.
        </p>
      )}
      <nav
        aria-label="Studio sections"
        className="my-8 flex flex-wrap gap-2 border-b border-border pb-3"
      >
        {STUDIO_TABS.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={tab === item}
            disabled={!studio.ready}
            onClick={() => changeTab(item)}
            className={`min-h-11 rounded-control px-4 text-sm font-medium disabled:opacity-50 ${tab === item ? "bg-foreground text-background" : "text-muted hover:bg-surface hover:text-foreground"}`}
          >
            {STUDIO_TAB_LABELS[item]}
          </button>
        ))}
      </nav>
      {tab === "library" && (
        <section aria-labelledby="library-heading">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <h2 id="library-heading" className="text-2xl font-bold">
                What do you want to understand?
              </h2>
              <p className="mt-2 text-muted">
                Every pack has a worked example, alternate explanation, checks, and a project brief.
              </p>
            </div>
            <label className="min-w-52 text-xs font-medium text-muted">
              Open concepts in
              <select
                value={activeMode}
                disabled={!studio.ready}
                className={`${control} mt-2 text-foreground`}
                onChange={(event) => studio.setPreferredMode(event.target.value as StudioModeId)}
              >
                {(enabled.length ? enabled : STUDIO_MODES).map((mode) => (
                  <option key={mode.id} value={mode.id}>
                    {mode.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!enabled.length && (
            <p className="mt-4 text-sm text-muted">
              All modes are hidden from plans. You can still explore concepts, or restore your modes
              in Mode lab.
            </p>
          )}
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
            <label>
              <span className="sr-only">Search concepts</span>
              <input
                type="search"
                disabled={!studio.ready}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setVisibleCount(48);
                }}
                placeholder="Search concepts, ideas, or keywords…"
                className={control}
              />
            </label>
            <label>
              <span className="sr-only">Filter by topic</span>
              <select
                value={track}
                disabled={!studio.ready}
                onChange={(event) => {
                  setTrack(event.target.value);
                  setVisibleCount(48);
                }}
                className={control}
              >
                <option value="all">All topics</option>
                {tracks.map((track) => (
                  <option key={track.id} value={track.id}>
                    {track.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Filter by level</span>
              <select
                value={level}
                disabled={!studio.ready}
                onChange={(event) => {
                  setLevel(event.target.value);
                  setVisibleCount(48);
                }}
                className={control}
              >
                <option value="all">All levels</option>
                {["beginner", "intermediate", "advanced"].map((level) => (
                  <option key={level} value={level}>
                    {level[0]!.toUpperCase() + level.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Filter by progress</span>
              <select
                value={status}
                disabled={!studio.ready}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setVisibleCount(48);
                }}
                className={control}
              >
                <option value="all">Any progress</option>
                <option value="new">Not tried yet</option>
                <option value="review">Needs another look</option>
                <option value="bookmarked">Bookmarked</option>
              </select>
            </label>
          </div>
          <p className="mt-4 text-xs text-muted" role="status">
            {filtered.length} concept packs · {filtered.length * STUDIO_MODES.length} mode
            activities
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.slice(0, visibleCount).map((concept) => {
              const done = completed.filter((item) => item.conceptId === concept.id).length;
              const saved = studio.data.bookmarks.includes(concept.id);
              return (
                <article
                  key={concept.id}
                  className="group flex flex-col rounded-card border border-border bg-surface p-5 transition-colors hover:border-control-border"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="pt-2 text-xs font-medium text-accent-text">
                      {tracks.find((track) => track.id === concept.track)?.title ?? concept.track}
                    </span>
                    <button
                      type="button"
                      aria-label={`${saved ? "Remove bookmark for" : "Bookmark"} ${concept.title}`}
                      aria-pressed={saved}
                      onClick={() => studio.toggleBookmark(concept.id)}
                      className={`flex size-10 shrink-0 items-center justify-center rounded-control border ${saved ? "border-accent bg-accent text-on-accent" : "border-border text-muted hover:border-control-border"}`}
                    >
                      <svg
                        width="16"
                        height="18"
                        viewBox="0 0 16 18"
                        aria-hidden
                        fill={saved ? "currentColor" : "none"}
                      >
                        <path
                          d="M3 2h10v14l-5-3-5 3V2Z"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </div>
                  <h3 className="mt-3 text-xl font-bold">
                    <Link
                      href={studioHref(concept.id, activeMode)}
                      prefetch={false}
                      className="rounded-control hover:underline underline-offset-4"
                    >
                      {concept.title}
                    </Link>
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">
                    {concept.summary}
                  </p>
                  <div className="mt-5 flex items-center justify-between border-t border-border pt-4 text-xs">
                    <span className="capitalize text-muted">{concept.level}</span>
                    <Link
                      href={studioHref(concept.id, activeMode)}
                      prefetch={false}
                      aria-label={`Study ${concept.title}`}
                      className="font-medium text-accent-text"
                    >
                      {done
                        ? `${done}/${STUDIO_MODES.length} finished`
                        : `Explore ${STUDIO_MODES.length} modes`}{" "}
                      →
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
          {filtered.length > visibleCount && (
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                className="min-h-11 rounded-control border border-control-border bg-surface px-5 py-3 font-medium"
                onClick={() => setVisibleCount((value) => value + 48)}
              >
                Show more concepts
              </button>
              <p className="text-sm text-muted">
                Showing {visibleCount} of {filtered.length}. Search and filters include the whole
                library.
              </p>
            </div>
          )}
          {!filtered.length && (
            <div className="my-6 rounded-card border border-dashed border-control-border p-8 text-center">
              <p className="font-medium">No concepts match these filters.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setTrack("all");
                  setLevel("all");
                  setStatus("all");
                }}
                className="mt-4 font-medium text-accent-text underline"
              >
                Clear all filters
              </button>
            </div>
          )}
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <Link
              href="/practice"
              className="rounded-card border border-border bg-surface p-6 hover:border-control-border"
            >
              <h3 className="font-bold">Put it into code →</h3>
              <p className="mt-2 text-sm text-muted">
                {practice.variants.toLocaleString("en-US")} generated practice variations across{" "}
                {practice.families} problem families, checked in your browser.
              </p>
            </Link>
            <Link
              href="/learn"
              className="rounded-card border border-border bg-surface p-6 hover:border-control-border"
            >
              <h3 className="font-bold">Follow the full curriculum →</h3>
              <p className="mt-2 text-sm text-muted">
                {curriculum.lessons} lessons, {curriculum.projects} guided projects, and{" "}
                {curriculum.challenges} challenges, with exercises, review, and a step-through
                visualizer.
              </p>
            </Link>
          </div>
        </section>
      )}
      {tab === "planner" && <StudyPlanner concepts={concepts} tracks={tracks} />}
      {tab === "workshop" && <StudyWorkshop concepts={concepts} tracks={tracks} />}
      {tab === "recipes" && <SessionRecipes concepts={concepts} tracks={tracks} />}
      {tab === "insights" && <StudyInsights concepts={concepts} />}
      {tab === "trials" && <ModeTrials concepts={concepts} tracks={tracks} />}
      {tab === "paths" && <LearningPaths concepts={concepts} tracks={tracks} />}
      {tab === "review" && <ReviewDesk concepts={concepts} tracks={tracks} />}
      {tab === "collections" && <Collections concepts={concepts} />}
      {tab === "modes" && <ModeLab />}
      {tab === "notebook" && <StudioNotebook concepts={concepts} />}
    </div>
  );
}
