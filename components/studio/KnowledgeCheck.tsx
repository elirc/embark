"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { EMPTY_STUDIO } from "@/lib/studio/data";
import {
  buildStudyPlan,
  localDateKey,
  sessionHref,
  type ConceptSummary,
} from "@/lib/studio/planner";
import { studioHref } from "@/lib/studio/modes";
import { useStudio } from "@/lib/studio/store";
import type { StudioConcept } from "@/lib/studio/types";
import { CodePanel } from "./activities/shared";

/** Only the fields a check uses: the page sends this for all concepts in its first load. */
export type CheckConcept = Pick<ConceptSummary, "id" | "title" | "track" | "level"> &
  Pick<StudioConcept, "question">;
type CheckResult = { id: string; correct: boolean; confidence: number };
const control =
  "mt-2 min-h-11 w-full min-w-0 rounded-control border border-control-border bg-surface px-3 py-2 text-sm";

export function KnowledgeCheck({
  concepts,
  tracks,
}: {
  concepts: CheckConcept[];
  tracks: { id: string; title: string }[];
}) {
  const studio = useStudio();
  const [track, setTrack] = useState("all");
  const [level, setLevel] = useState("all");
  const [count, setCount] = useState(6);
  const [run, setRun] = useState<CheckConcept[]>([]);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [confidence, setConfidence] = useState(0);
  const [results, setResults] = useState<CheckResult[]>([]);
  const [finished, setFinished] = useState(false);
  const [round, setRound] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const available = concepts.filter(
    (concept) =>
      (track === "all" || concept.track === track) && (level === "all" || concept.level === level),
  );
  const current = run[index];
  const response = current && results.find((item) => item.id === current.id);
  const misses = results.filter((item) => !item.correct);
  useEffect(() => {
    heading.current?.focus();
  }, [index, run.length, finished]);
  function start() {
    const selected = buildStudyPlan(available, EMPTY_STUDIO, {
      track: "all",
      focus: "mixed",
      mode: "quiz",
      count,
      seed: `check:${localDateKey()}:${round}`,
    });
    setRun(selected.map((item) => concepts.find((concept) => concept.id === item.conceptId)!));
    setIndex(0);
    setChoice(null);
    setConfidence(0);
    setResults([]);
    setFinished(false);
    setRound((value) => value + 1);
  }
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
      <Link href="/studio" className="text-sm font-medium text-muted">
        ← Learning Studio
      </Link>
      <h1 className="mt-6 font-heading text-3xl font-bold sm:text-4xl">
        Find your next learning step
      </h1>
      {studio.storageError && (
        <p role="alert" className="mt-4 rounded-control border border-error p-4 text-sm">
          Your answers are available for this visit, but browser storage could not save them. Export
          your Studio data from My notebook before leaving.
        </p>
      )}
      <p className="mt-3 max-w-3xl text-muted">
        A short knowledge check samples the concept library. Answers count as checked quiz practice;
        optional confidence ratings stay separate. This is a snapshot, not a certification or a
        complete assessment.
      </p>
      {!run.length ? (
        <section
          className="mt-8 rounded-card border border-border bg-surface p-5 sm:p-7"
          aria-labelledby="check-setup"
        >
          <h2 id="check-setup" className="text-xl font-bold">
            Set up your knowledge check
          </h2>
          <fieldset disabled={!studio.ready} className="mt-5 grid gap-4 sm:grid-cols-3">
            <legend className="sr-only">Check settings</legend>
            <label className="min-w-0 text-sm font-medium">
              Check topic
              <select
                value={track}
                className={control}
                onChange={(event) => setTrack(event.target.value)}
              >
                <option value="all">All topics</option>
                {tracks.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium">
              Check level
              <select
                value={level}
                className={control}
                onChange={(event) => setLevel(event.target.value)}
              >
                <option value="all">All levels</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </label>
            <label className="text-sm font-medium">
              Question count
              <select
                value={count}
                className={control}
                onChange={(event) => setCount(Number(event.target.value))}
              >
                <option value={6}>6 questions</option>
                <option value={12}>12 questions</option>
              </select>
            </label>
          </fieldset>
          <p className="mt-4 text-sm text-muted">
            {available.length} concepts available · {Math.min(count, available.length)} questions in
            this check. Answers save as you go; the check itself restarts if you reload.
          </p>
          <Button className="mt-5" disabled={!studio.ready || !available.length} onClick={start}>
            Start knowledge check
          </Button>
          {!available.length && (
            <p className="mt-3 text-sm text-muted">
              Choose another topic or level to find questions.
            </p>
          )}
        </section>
      ) : finished ? (
        <section className="mt-8 rounded-card border border-border bg-surface p-5 sm:p-7">
          <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold">
            Your knowledge check results
          </h2>
          <p className="mt-4 text-3xl font-bold text-accent-text">
            {results.length - misses.length} / {run.length} correct
          </p>
          <p className="mt-3 text-sm text-muted">
            {results.filter((item) => item.confidence === 3 && !item.correct).length} confident
            answers need another look. Use the reasoning below to choose a useful follow-up.
          </p>
          <ul className="mt-5 space-y-3">
            {results.map((item) => {
              const concept = concepts.find((concept) => concept.id === item.id)!;
              return (
                <li key={item.id} className="rounded-control border border-border p-4">
                  <p className="text-xs font-medium text-accent-text">
                    {item.correct ? "Correct" : "Revisit"}
                    {item.confidence
                      ? ` · Confidence: ${["", "unsure", "getting there", "confident"][item.confidence]}`
                      : ""}
                  </p>
                  <Link
                    href={studioHref(item.id, "walkthrough")}
                    prefetch={false}
                    className="mt-1 inline-block font-semibold hover:underline"
                  >
                    {concept.title} →
                  </Link>
                  <p className="mt-2 text-sm text-muted">{concept.question.explanation}</p>
                </li>
              );
            })}
          </ul>
          <div className="mt-5 flex flex-wrap gap-3">
            {misses.length > 0 && studio.data.ratings.walkthrough !== "hide" && (
              <Link
                prefetch={false}
                href={sessionHref(
                  misses.map((item) => ({ conceptId: item.id, modeId: "walkthrough" })),
                )}
                className="rounded-control bg-accent px-4 py-3 font-medium text-on-accent"
              >
                Study the {misses.length} gaps →
              </Link>
            )}
            <Button
              variant="secondary"
              onClick={() => {
                setRun([]);
                setFinished(false);
              }}
            >
              Set up another check
            </Button>
            <Link
              href="/studio?tab=insights"
              className="inline-flex min-h-11 items-center font-medium text-accent-text"
            >
              See study insights →
            </Link>
          </div>
          {misses.length > 0 && studio.data.ratings.walkthrough === "hide" && (
            <p className="mt-3 text-sm text-muted">
              Step by step is hidden from plans. Open a concept above directly or restore the mode
              to build a follow-up session.
            </p>
          )}
        </section>
      ) : (
        current && (
          <section className="mt-8 rounded-card border border-border bg-surface p-5 sm:p-7">
            <p className="text-xs font-medium text-accent-text">
              Question {index + 1} of {run.length} · {current.title}
            </p>
            <h2 ref={heading} tabIndex={-1} className="mt-3 text-xl font-bold">
              {current.question.prompt}
            </h2>
            {current.question.code && (
              <div className="mt-4">
                <CodePanel code={current.question.code} label="Question code" />
              </div>
            )}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (choice === null || response) return;
                const correct = choice === current.question.answer;
                setResults((old) => [...old, { id: current.id, correct, confidence }]);
                studio.recordAttempt(current.id, "quiz", correct ? "correct" : "incorrect");
                if (confidence) studio.setConfidence(current.id, confidence as 1 | 2 | 3);
              }}
            >
              <fieldset disabled={Boolean(response)} className="mt-5 space-y-3">
                <legend className="sr-only">Choose your answer</legend>
                {current.question.options.map((option, optionIndex) => (
                  <label
                    key={optionIndex}
                    className={`flex cursor-pointer items-start gap-3 rounded-control border p-4 text-sm ${choice === optionIndex ? "border-accent bg-accent/10" : "border-border"}`}
                  >
                    <input
                      type="radio"
                      name="check-answer"
                      value={optionIndex}
                      checked={choice === optionIndex}
                      onChange={() => setChoice(optionIndex)}
                      className="mt-0.5 size-4 shrink-0 accent-accent"
                    />
                    <span className="min-w-0 [overflow-wrap:anywhere]">{option}</span>
                  </label>
                ))}
              </fieldset>
              <label className="mt-5 block text-sm font-medium">
                Confidence before checking (optional)
                <select
                  disabled={Boolean(response)}
                  value={confidence}
                  className={control}
                  onChange={(event) => setConfidence(Number(event.target.value))}
                >
                  <option value={0}>Skip confidence rating</option>
                  <option value={1}>Unsure</option>
                  <option value={2}>Getting there</option>
                  <option value={3}>Confident</option>
                </select>
              </label>
              {!response && (
                <Button className="mt-5" type="submit" disabled={choice === null}>
                  Check answer
                </Button>
              )}
            </form>
            {response && (
              <div
                role="status"
                className="mt-5 rounded-control border border-border bg-background p-4"
              >
                <p className="font-bold">{response.correct ? "Correct" : "Worth another look"}</p>
                <p className="mt-2 text-sm">{current.question.explanation}</p>
                <p className="mt-2 text-sm text-muted">
                  Reference answer: {current.question.options[current.question.answer]}
                </p>
              </div>
            )}
            {response && (
              <Button
                className="mt-5"
                onClick={() => {
                  if (index === run.length - 1) setFinished(true);
                  else {
                    setIndex((value) => value + 1);
                    setChoice(null);
                    setConfidence(0);
                  }
                }}
              >
                {index === run.length - 1 ? "See my results" : "Next question"}
              </Button>
            )}
          </section>
        )
      )}
    </div>
  );
}
