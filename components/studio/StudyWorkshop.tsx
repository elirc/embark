"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { useStudio } from "@/lib/studio/store";
import { STUDIO_MODES, studioHref } from "@/lib/studio/modes";
import { latestAttempts } from "@/lib/studio/data";
import { sessionHref, type ConceptSummary } from "@/lib/studio/planner";
import {
  courseSchedule,
  mistakeEntries,
  portfolioMarkdown,
  relatedConcepts,
  topicEvidence,
  worksheetHref,
} from "@/lib/studio/workspace";
import type { StudioModeId } from "@/lib/studio/types";
import { ProgressBar } from "./ProgressBar";
import {
  MAX_REFLECTIONS,
  type StudioCourse,
  type StudioExperiment,
  type StudioReflection,
} from "@/lib/studio/workspace-data";

const control =
  "min-h-11 w-full rounded-control border border-control-border bg-background px-3 py-2 text-sm text-foreground";
const card = "min-w-0 rounded-card border border-border bg-surface p-5";
const tools = [
  { id: "courses", title: "Course builder" },
  { id: "mistakes", title: "Mistake journal" },
  { id: "explore", title: "Topic explorer" },
  { id: "experiments", title: "Experiment board" },
  { id: "sheets", title: "Study sheets" },
  { id: "portfolio", title: "Learning portfolio" },
];
type Props = { concepts: ConceptSummary[]; tracks: { id: string; title: string }[] };

export function StudyWorkshop(props: Props) {
  const studio = useStudio();
  const params = useSearchParams();
  const requested = params?.get("tool");
  const tool = tools.some((t) => t.id === requested) ? requested : "courses";
  const navRef = useRef<HTMLElement>(null);
  // On phones the tool nav is one scrolling row: bring the current tool into view.
  useEffect(() => {
    const nav = navRef.current;
    const current = nav?.querySelector<HTMLElement>("[aria-current=page]");
    if (!nav || !current || nav.scrollWidth <= nav.clientWidth) return;
    const left = current.offsetLeft - nav.offsetLeft;
    if (left < nav.scrollLeft || left + current.offsetWidth > nav.scrollLeft + nav.clientWidth)
      nav.scrollLeft = Math.max(0, left - 16);
  }, [tool]);
  return (
    <section aria-labelledby="workshop-heading" className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="workshop-heading" className="text-2xl font-bold">
            Your study workshop
          </h2>
          <p className="mt-2 max-w-2xl text-muted">
            Build a longer course, learn from mistakes, and collect evidence about the learning
            methods you want to keep.
          </p>
        </div>
        <Link href="/studio/cards" className={buttonClasses("secondary")}>
          Open flashcard decks
        </Link>
      </div>
      <nav
        ref={navRef}
        aria-label="Study workshop tools"
        className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
      >
        {tools.map((item) => (
          <Link
            key={item.id}
            href={`/studio?tab=workshop&tool=${item.id}`}
            prefetch={false}
            aria-current={tool === item.id ? "page" : undefined}
            // Same selected pill as the Studio section nav above it, so both navs read alike.
            className={`inline-flex min-h-11 shrink-0 snap-start items-center rounded-control border px-4 py-2 text-sm whitespace-nowrap transition-colors duration-150 ${tool === item.id ? "border-foreground bg-foreground font-medium text-background" : "border-control-border bg-surface text-foreground hover:bg-background"}`}
          >
            {item.title}
          </Link>
        ))}
      </nav>
      {studio.storageError && (
        <p role="alert">
          Your latest changes could not be saved to this browser. Export a backup from My notebook.
        </p>
      )}
      {!studio.ready ? (
        // Fill the screen while the store loads, so the footer does not jump (CLS).
        <p role="status" className="min-h-screen">
          Loading your saved workshop…
        </p>
      ) : (
        <div key={tool}>
          {tool === "courses" && <CourseBuilder {...props} />}
          {tool === "mistakes" && <MistakeJournal {...props} />}
          {tool === "explore" && <TopicExplorer {...props} />}
          {tool === "experiments" && <ExperimentBoard {...props} />}
          {tool === "sheets" && <StudySheets {...props} />}
          {tool === "portfolio" && <LearningPortfolio concepts={props.concepts} />}
        </div>
      )}
    </section>
  );
}

function ConceptPicker({
  concepts,
  tracks,
  selected,
  onChange,
  limit,
}: Props & { selected: string[]; onChange: (ids: string[]) => void; limit: number }) {
  const [query, setQuery] = useState("");
  const [track, setTrack] = useState("all");
  const matches = concepts.filter(
    (c) =>
      (track === "all" || c.track === track) &&
      `${c.title} ${c.summary} ${c.tags.join(" ")}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          Find concepts
          <input
            type="search"
            className={`${control} mt-1`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label className="text-sm">
          Choose a topic
          <select
            className={`${control} mt-1`}
            value={track}
            onChange={(e) => setTrack(e.target.value)}
          >
            <option value="all">All topics</option>
            {tracks.map((t) => (
              <option value={t.id} key={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-xs text-muted">
        {selected.length} of {limit} selected · showing up to 20 of {matches.length} matches. Use
        search to find any concept.
      </p>
      <div className="grid max-h-72 gap-2 overflow-y-auto rounded-control border border-border p-3 sm:grid-cols-2">
        {matches.slice(0, 20).map((c) => (
          <label key={c.id} className="flex min-h-11 items-start gap-2 p-1 text-sm">
            <input
              type="checkbox"
              className="mt-1 shrink-0 accent-accent"
              checked={selected.includes(c.id)}
              disabled={!selected.includes(c.id) && selected.length >= limit}
              onChange={(e) =>
                onChange(
                  e.target.checked ? [...selected, c.id] : selected.filter((id) => id !== c.id),
                )
              }
            />
            <span>{c.title}</span>
          </label>
        ))}
        {!matches.length && <p>No concepts match. Try another topic or search.</p>}
      </div>
    </div>
  );
}

function ModePicker({
  value,
  onChange,
}: {
  value: StudioModeId[];
  onChange: (modes: StudioModeId[]) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Teaching stages (choose one to three)</legend>
      <div className="grid max-h-48 gap-2 overflow-y-auto rounded-control border border-border p-3 sm:grid-cols-2">
        {STUDIO_MODES.map((mode) => (
          <label key={mode.id} className="flex min-h-9 items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="accent-accent"
              checked={value.includes(mode.id)}
              disabled={!value.includes(mode.id) && value.length >= 3}
              onChange={(e) =>
                onChange(
                  e.target.checked ? [...value, mode.id] : value.filter((id) => id !== mode.id),
                )
              }
            />
            {mode.title}
          </label>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">
        Stages follow selection order. Hidden modes are skipped when a session starts.
      </p>
    </fieldset>
  );
}

function CourseBuilder(props: Props) {
  const studio = useStudio();
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [modes, setModes] = useState<StudioModeId[]>(["walkthrough", "quiz", "build"]);
  const [minutes, setMinutes] = useState(20);
  const [editing, setEditing] = useState<string>();
  const [notice, setNotice] = useState("");
  function edit(course: StudioCourse) {
    setEditing(course.id);
    setName(course.name);
    setSelected(course.conceptIds);
    setModes(course.modes);
    setMinutes(course.dailyMinutes);
    setNotice("Course loaded in the editor. Save to apply your changes.");
  }
  function move(index: number, direction: number) {
    const next = [...selected];
    [next[index], next[index + direction]] = [next[index + direction]!, next[index]!];
    setSelected(next);
  }
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className={`${card} space-y-4`}>
          <h3 className="text-lg font-bold">
            {editing ? "Edit your course" : "Design a personal course"}
          </h3>
          <p className="text-sm text-muted">
            Arrange up to 60 concepts. Each one gets your chosen teaching stages; remaining
            activities are divided into study days.
          </p>
          <label className="block text-sm">
            Course name
            <input
              className={`${control} mt-1`}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <ConceptPicker {...props} selected={selected} onChange={setSelected} limit={60} />
          <Button
            variant="secondary"
            onClick={() =>
              setSelected(
                [
                  ...new Set([
                    ...selected,
                    ...studio.data.bookmarks.filter((id) =>
                      props.concepts.some((c) => c.id === id),
                    ),
                  ]),
                ].slice(0, 60),
              )
            }
          >
            Add my bookmarks
          </Button>
        </div>
        <div className={`${card} space-y-4`}>
          <ModePicker value={modes} onChange={setModes} />
          <label className="block text-sm">
            Daily study budget
            <select
              className={`${control} mt-1`}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            >
              {[...new Set([10, 15, 20, 30, 45, 60, 90, minutes])]
                .sort((a, b) => a - b)
                .map((n) => (
                  <option key={n} value={n}>
                    {n} minutes
                  </option>
                ))}
            </select>
          </label>
          <h4 className="font-medium">Your concept order</h4>
          {selected.length === 0 && (
            <p className="rounded-control border border-dashed border-control-border p-4 text-sm text-muted">
              Tick concepts in the concept list to add them here, then use the arrows to set the
              order you want to study them in.
            </p>
          )}
          <ol aria-label="Course concept order" className="max-h-60 space-y-2 overflow-y-auto">
            {selected.map((id, index) => (
              <li
                key={id}
                className="flex items-center gap-2 rounded-control border border-border p-2"
              >
                <span className="min-w-0 flex-1 text-sm">
                  {index + 1}. {props.concepts.find((c) => c.id === id)?.title ?? id}
                </span>
                <button
                  className="min-h-11 min-w-11 disabled:opacity-40"
                  aria-label={`Move ${id} earlier`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                >
                  ↑
                </button>
                <button
                  className="min-h-11 min-w-11 disabled:opacity-40"
                  aria-label={`Move ${id} later`}
                  disabled={index === selected.length - 1}
                  onClick={() => move(index, 1)}
                >
                  ↓
                </button>
                <button
                  className="min-h-11 min-w-11"
                  aria-label={`Remove ${id} from course`}
                  onClick={() => setSelected(selected.filter((value) => value !== id))}
                >
                  ×
                </button>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-3">
            <Button
              disabled={!name.trim() || !selected.length || !modes.length}
              onClick={() => {
                try {
                  studio.saveCourse({
                    id: editing,
                    name,
                    conceptIds: selected,
                    modes,
                    dailyMinutes: minutes,
                  });
                  setNotice("Course saved. Its schedule updates as you finish activities.");
                  setEditing(undefined);
                  setName("");
                  setSelected([]);
                } catch (error) {
                  setNotice(error instanceof Error ? error.message : "Could not save course.");
                }
              }}
            >
              Save course
            </Button>
            {editing && (
              <Button
                variant="secondary"
                onClick={() => {
                  setEditing(undefined);
                  setName("");
                  setSelected([]);
                }}
              >
                Cancel editing
              </Button>
            )}
          </div>
          <p className="text-xs text-muted">
            Estimates use the mode durations. A single activity longer than your budget gets its own
            day. No calendar events or reminders are created.
          </p>
        </div>
      </div>
      {notice && (
        <p role="status" className="text-sm">
          {notice}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {studio.data.workspace.courses.map((course) => {
          const schedule = courseSchedule(course, props.concepts, studio.data);
          return (
            <article key={course.id} className={card}>
              <h3 className="text-xl font-bold">{course.name}</h3>
              <p className="mt-2 text-sm text-muted">
                {schedule.completed} / {schedule.total} enabled activities completed ·{" "}
                {schedule.days.length} study days remaining
              </p>
              <ProgressBar
                className="mt-3"
                value={schedule.completed}
                max={schedule.total}
                label={`${course.name} activity progress`}
              />
              <div className="mt-4 flex flex-wrap gap-3">
                {schedule.days[0] && (
                  <Link href={sessionHref(schedule.days[0].items)} className={buttonClasses()}>
                    Continue course
                  </Link>
                )}
                <Button variant="secondary" onClick={() => edit(course)}>
                  Edit course
                </Button>
                <Button variant="ghost" onClick={() => studio.removeCourse(course.id)}>
                  Remove course
                </Button>
              </div>
              {schedule.days.length > 0 ? (
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-medium">
                    Preview remaining study days
                  </summary>
                  <ol className="mt-3 space-y-2 text-sm">
                    {schedule.days.map((day, index) => (
                      <li key={index}>
                        <Link className="underline" href={sessionHref(day.items)}>
                          Study day {index + 1}
                        </Link>{" "}
                        · {day.items.length} activities · about {day.minutes} minutes
                      </li>
                    ))}
                  </ol>
                </details>
              ) : (
                <p className="mt-4 text-sm">
                  {schedule.total
                    ? "All currently enabled stages are complete. Add concepts or try a new stage."
                    : "Enable one of this course’s teaching modes in Mode lab to start."}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

function MistakeJournal({ concepts }: Props) {
  const studio = useStudio();
  const [query, setQuery] = useState("");
  const [showResolved, setShowResolved] = useState(false);
  const [addId, setAddId] = useState(concepts[0]?.id ?? "");
  const [removeId, setRemoveId] = useState("");
  const [error, setError] = useState("");
  const savedIds = Object.keys(studio.data.workspace.reflections);
  function saveReflection(id: string, reflection: Pick<StudioReflection, "text" | "resolved">) {
    try {
      studio.setReflection(id, reflection);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save this reflection.");
    }
  }
  const entries = mistakeEntries(concepts, studio.data).filter(
    (item) =>
      (showResolved || !item.resolved) &&
      item.concept.title.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div className="space-y-5">
      <h3 className="text-xl font-bold">Turn a wrong turn into a useful note</h3>
      <p className="max-w-3xl text-sm text-muted">
        Missed checks and requests for another look appear here. Write the assumption, a
        counterexample, and your revised rule. Resolving a note does not change checked results; a
        later miss reopens it.
      </p>
      {savedIds.length >= MAX_REFLECTIONS && (
        <p role="status">
          All 1,200 reflection slots are in use. Existing reflections can still be edited. Use
          Manage saved reflections below to delete one before adding another.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {savedIds.length > 0 && (
        <details className="rounded-control border border-border p-3">
          <summary className="cursor-pointer font-medium">Manage saved reflections</summary>
          <p className="mt-3 text-sm text-muted">
            Delete only a reflection&apos;s text and reviewed status. Activity history stays saved.
            Imported concepts outside this library appear by their identifier.
          </p>
          <label className="mt-3 block text-sm">
            Saved reflection to delete
            <select
              className={`${control} mt-1`}
              value={removeId}
              onChange={(e) => setRemoveId(e.target.value)}
            >
              <option value="">Choose a saved reflection</option>
              {savedIds.map((id) => (
                <option key={id} value={id}>
                  {concepts.find((c) => c.id === id)?.title ?? id}
                </option>
              ))}
            </select>
          </label>
          <Button
            className="mt-3"
            variant="secondary"
            disabled={!removeId}
            onClick={() => {
              studio.removeReflection(removeId);
              setRemoveId("");
              setError("");
            }}
          >
            Delete saved reflection
          </Button>
        </details>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          Search reflections
          <input
            type="search"
            className={`${control} mt-1`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showResolved}
            onChange={(e) => setShowResolved(e.target.checked)}
          />
          Include resolved reflections
        </label>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 text-sm">
          Add a reflection for
          <select
            className={`${control} mt-1`}
            value={addId}
            onChange={(e) => setAddId(e.target.value)}
          >
            {concepts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <Button
          variant="secondary"
          disabled={!addId}
          onClick={() => {
            const old = studio.data.workspace.reflections[addId];
            saveReflection(addId, { text: old?.text ?? "", resolved: false });
          }}
        >
          Add reflection
        </Button>
      </div>
      <p className="text-xs text-muted">
        {entries.length} matching reflections. Showing the most recent 24.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {entries.slice(0, 24).map((entry) => (
          <article key={entry.concept.id} className={`${card} space-y-3`}>
            <h4 className="text-lg font-bold">{entry.concept.title}</h4>
            <p className="text-xs text-muted">
              {entry.count} retained misses or revisit requests · {entry.pendingModes.length}{" "}
              activities still marked for review
            </p>
            <label className="block text-sm">
              Reflection on {entry.concept.title}
              <textarea
                className={`${control} mt-2`}
                rows={5}
                maxLength={6000}
                placeholder="My assumption… A case that challenged it… My revised rule…"
                value={entry.reflection?.text ?? ""}
                onChange={(e) =>
                  saveReflection(entry.concept.id, {
                    text: e.target.value,
                    resolved: entry.resolved,
                  })
                }
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={entry.resolved}
                onChange={(e) =>
                  saveReflection(entry.concept.id, {
                    text: entry.reflection?.text ?? "",
                    resolved: e.target.checked,
                  })
                }
              />
              I have reviewed this reflection
            </label>
            <Link
              href={studioHref(
                entry.concept.id,
                entry.pendingModes.find((id) => studio.data.ratings[id] !== "hide") ??
                  "walkthrough",
              )}
              className="inline-block text-sm font-medium underline"
            >
              Revisit this concept
            </Link>
          </article>
        ))}
      </div>
      {!entries.length && (
        <p className={card}>
          No matching reflections. Add one above or return after a practice attempt.
        </p>
      )}
    </div>
  );
}

/** Topics shown before "Show all topics": enough to scan without a 17,000 px phone page. */
const TOPIC_PAGE = 9;

function TopicExplorer({ concepts, tracks }: Props) {
  const studio = useStudio();
  const [selected, setSelected] = useState(concepts[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const concept = concepts.find((c) => c.id === selected);
  const evidence = topicEvidence(concepts, studio.data);
  const matching = evidence.filter((row) =>
    (tracks.find((t) => t.id === row.track)?.title ?? row.track)
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  // A search always shows every match; otherwise start with a short list.
  const rows = showAll || query.trim() ? matching : matching.slice(0, TOPIC_PAGE);
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-bold">Explore the shape of your study</h3>
        <p className="mt-2 text-sm text-muted">
          See topic coverage and discover neighboring ideas through shared authored tags. These
          connections are suggestions, not prerequisites or mastery scores.
        </p>
      </div>
      <label className="block text-sm">
        Find a topic
        <input
          type="search"
          className={`${control} mt-1`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((row) => (
          <article key={row.track} className={card}>
            <h4 className="font-bold">
              {tracks.find((t) => t.id === row.track)?.title ?? row.track}
            </h4>
            <p className="mt-2 text-sm">
              {row.explored} / {row.total} concepts explored
            </p>
            <ProgressBar
              label={`${tracks.find((t) => t.id === row.track)?.title ?? row.track} exploration`}
              value={row.explored}
              max={row.total}
              className="mt-2"
            />
            <p className="mt-2 text-xs text-muted">
              {row.checked} with a checked success · {row.revisit} with an activity to revisit
            </p>
            <button
              type="button"
              className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-accent-text underline-offset-4 hover:underline"
              onClick={() => setSelected(concepts.find((c) => c.track === row.track)!.id)}
            >
              Explore a concept in this topic →
            </button>
          </article>
        ))}
      </div>
      {rows.length < matching.length && (
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="secondary" onClick={() => setShowAll(true)}>
            Show all {matching.length} topics
          </Button>
          <p className="text-sm text-muted">
            Showing {rows.length} of {matching.length}. Search to find a topic by name.
          </p>
        </div>
      )}
      <div className={`${card} space-y-4`}>
        <label className="block text-sm">
          Find related concepts for
          <select
            className={`${control} mt-1`}
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            {concepts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        {concept && (
          <>
            <Link
              href={studioHref(concept.id, studio.data.preferredMode)}
              className="text-lg font-bold underline"
            >
              {concept.title}
            </Link>
            <p className="text-sm text-muted">{concept.summary}</p>
            <ul className="grid gap-3 sm:grid-cols-2">
              {relatedConcepts(concept, concepts).map((item) => (
                <li key={item.concept.id} className="rounded-control border border-border p-3">
                  <Link
                    href={studioHref(item.concept.id, studio.data.preferredMode)}
                    className="font-medium underline"
                  >
                    {item.concept.title}
                  </Link>
                  <p className="mt-1 text-xs text-muted">
                    {item.tags.length ? `Shared tags: ${item.tags.join(", ")}` : "Same topic"}
                    {item.tags.length > 0 && item.sameTopic ? " · same topic" : ""}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

function ExperimentBoard({ concepts }: Props) {
  const studio = useStudio();
  const [name, setName] = useState("");
  const [question, setQuestion] = useState("");
  const [modes, setModes] = useState<StudioModeId[]>(["predict", "teach"]);
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("all");
  function patch(experiment: StudioExperiment, next: Partial<StudioExperiment>) {
    studio.saveExperiment({ ...experiment, ...next });
  }
  return (
    <div className="space-y-5">
      <h3 className="text-xl font-bold">Keep a learning experiment backlog</h3>
      <p className="max-w-3xl text-sm text-muted">
        Write a question about your learning, choose a sequence, and record a keep/change/drop
        decision after trying it. These are personal observations, not controlled comparisons.
      </p>
      <div className={`${card} grid gap-5 lg:grid-cols-2`}>
        <div className="space-y-3">
          <label className="block text-sm">
            Experiment name
            <input
              className={`${control} mt-1`}
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="block text-sm">
            What do you want to find out?
            <textarea
              rows={3}
              className={`${control} mt-1`}
              value={question}
              maxLength={1000}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </label>
          <Button
            disabled={!name.trim() || !modes.length}
            onClick={() => {
              try {
                studio.saveExperiment({ name, question, modes, verdict: "trying", notes: "" });
                setName("");
                setQuestion("");
                setNotice("Experiment saved.");
              } catch (error) {
                setNotice(error instanceof Error ? error.message : "Could not save experiment.");
              }
            }}
          >
            Add experiment
          </Button>
        </div>
        <ModePicker value={modes} onChange={setModes} />
      </div>
      {notice && <p role="status">{notice}</p>}
      {studio.data.workspace.experiments.length === 0 ? (
        <div className="rounded-card border border-dashed border-control-border p-6 text-center">
          <p className="font-medium">No experiments yet.</p>
          <p className="mx-auto mt-2 max-w-xl text-sm text-muted">
            Name one above, write the question you want answered, and pick the teaching modes to try
            in order. It will appear here with a session link and space for your observations.
          </p>
        </div>
      ) : (
        <label className="block max-w-sm text-sm">
          Show experiments
          <select
            className={`${control} mt-1`}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            {["all", "trying", "keep", "change", "drop"].map((value) => (
              <option key={value} value={value}>
                {value === "all" ? "All decisions" : value}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {studio.data.workspace.experiments
          .filter((e) => filter === "all" || e.verdict === filter)
          .map((experiment) => {
            const enabled = experiment.modes.filter((mode) => studio.data.ratings[mode] !== "hide");
            const selected = concepts
              .filter((c) => studio.data.bookmarks.includes(c.id))
              .slice(0, 3);
            const sample = selected.length ? selected : concepts.slice(0, 3);
            const items = sample.flatMap((c) =>
              enabled.map((modeId) => ({ conceptId: c.id, modeId })),
            );
            return (
              <article key={experiment.id} className={`${card} space-y-3`}>
                <h4 className="text-xl font-bold">{experiment.name}</h4>
                <p className="text-sm text-muted">{experiment.question}</p>
                <p className="text-xs">
                  {experiment.modes
                    .map((id) => STUDIO_MODES.find((m) => m.id === id)?.title)
                    .join(" → ")}
                </p>
                <label className="block text-sm">
                  Decision for {experiment.name}
                  <select
                    className={`${control} mt-1`}
                    value={experiment.verdict}
                    onChange={(e) =>
                      patch(experiment, { verdict: e.target.value as StudioExperiment["verdict"] })
                    }
                  >
                    {["trying", "keep", "change", "drop"].map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">
                  Observations for {experiment.name}
                  <textarea
                    rows={4}
                    className={`${control} mt-1`}
                    value={experiment.notes}
                    maxLength={6000}
                    onChange={(e) => patch(experiment, { notes: e.target.value })}
                  />
                </label>
                <p className="text-xs text-muted">
                  Trial uses up to three bookmarked concepts, or the first three library concepts
                  when no bookmarks are available.
                </p>
                <div className="flex flex-wrap gap-3">
                  {items.length > 0 ? (
                    <Link href={sessionHref(items)} className={buttonClasses("secondary")}>
                      Try this experiment
                    </Link>
                  ) : (
                    <p className="text-sm">Enable one of these modes in Mode lab to try it.</p>
                  )}
                  <Button variant="ghost" onClick={() => studio.removeExperiment(experiment.id)}>
                    Remove experiment
                  </Button>
                </div>
              </article>
            );
          })}
      </div>
    </div>
  );
}

function StudySheets(props: Props) {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <div className={`${card} max-w-4xl space-y-5`}>
      <h3 className="text-xl font-bold">Make a printable study sheet</h3>
      <p className="text-sm text-muted">
        Choose up to six concepts. The question sheet includes recall prompts, code predictions, and
        room for notes. Open the reference sheet separately when you are ready to check your work.
      </p>
      <ConceptPicker {...props} selected={selected} onChange={setSelected} limit={6} />
      <div className="flex flex-wrap gap-3">
        {selected.length > 0 && (
          <>
            <Link href={worksheetHref(selected)} className={buttonClasses()}>
              Open question sheet
            </Link>
            <Link href={worksheetHref(selected, true)} className={buttonClasses("secondary")}>
              Open reference sheet
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

function LearningPortfolio({ concepts }: { concepts: ConceptSummary[] }) {
  const studio = useStudio();
  const [notice, setNotice] = useState("");
  const valid = new Set(concepts.map((c) => c.id));
  const latest = latestAttempts(studio.data).filter((a) => valid.has(a.conceptId));
  const stats = [
    { label: "Concepts explored", value: new Set(latest.map((a) => a.conceptId)).size },
    {
      label: "Finished activities",
      value: latest.filter((a) => a.outcome === "correct" || a.outcome === "completed").length,
    },
    {
      label: "Written reflections",
      value: Object.entries(studio.data.workspace.reflections).filter(
        ([id, r]) => valid.has(id) && r.text.trim(),
      ).length,
    },
    { label: "Learning experiments", value: studio.data.workspace.experiments.length },
  ];
  return (
    <div className="space-y-6">
      <h3 className="text-xl font-bold">Your learning portfolio</h3>
      <p className="max-w-3xl text-sm text-muted">
        Keep a readable record of your notes, reflections, and experiment decisions. This personal
        record describes retained activity; it is not a certificate or a mastery assessment. Use My
        notebook for a complete restorable backup.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className={card}>
            <p className="text-3xl font-bold text-accent-text">{stat.value}</p>
            <p className="mt-2 text-sm">{stat.label}</p>
          </div>
        ))}
      </div>
      <Button
        onClick={() => {
          studio.flush();
          const url = URL.createObjectURL(
            new Blob([portfolioMarkdown(concepts, studio.data)], {
              type: "text/markdown;charset=utf-8",
            }),
          );
          const anchor = document.createElement("a");
          anchor.href = url;
          anchor.download = "hoist-learning-portfolio.md";
          anchor.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          setNotice(
            "Portfolio downloaded. It includes your personal notes and reflections; review it before sharing.",
          );
        }}
      >
        Download learning portfolio
      </Button>
      {notice && <p role="status">{notice}</p>}
      <div className={`${card} space-y-3`}>
        <h4 className="font-bold">Recent activity</h4>
        <ol className="space-y-3">
          {[...latest]
            .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
            .slice(0, 12)
            .map((a) => (
              <li
                key={`${a.conceptId}:${a.modeId}`}
                className="flex flex-wrap justify-between gap-2 border-b border-border pb-2 text-sm"
              >
                <Link className="underline" href={studioHref(a.conceptId, a.modeId)}>
                  {concepts.find((c) => c.id === a.conceptId)!.title} ·{" "}
                  {STUDIO_MODES.find((m) => m.id === a.modeId)?.title}
                </Link>
                <span>
                  {a.outcome === "completed"
                    ? "Self-assessed completion"
                    : a.outcome === "correct"
                      ? "Checked correct"
                      : "Revisit"}
                </span>
              </li>
            ))}
        </ol>
        {!latest.length && (
          <p className="text-sm text-muted">Your first Studio activity will appear here.</p>
        )}
      </div>
    </div>
  );
}
