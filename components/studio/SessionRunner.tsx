"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { STUDIO_MODES } from "@/lib/studio/modes";
import type { StudioAttempt, StudioConcept, StudioModeId } from "@/lib/studio/types";
import { ConceptPlayer } from "./ConceptPlayer";

export interface SessionEntry {
  concept: StudioConcept;
  modeId: StudioModeId;
}
type Outcome = StudioAttempt["outcome"];
const modeTitle = (id: StudioModeId) => STUDIO_MODES.find((mode) => mode.id === id)?.title;

/** Use a wall-clock deadline so background tabs do not make the timer run slowly. */
export function FocusTimer() {
  const [seconds, setSeconds] = useState(15 * 60);
  const [deadline, setDeadline] = useState<number | null>(null);
  useEffect(() => {
    if (deadline === null) return;
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(remaining);
      if (remaining === 0) setDeadline(null);
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);
  function toggle() {
    if (deadline === null) setDeadline(Date.now() + seconds * 1000);
    else {
      setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
      setDeadline(null);
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span className="text-muted">Focus timer</span>
      <span
        className="min-w-12 font-mono tabular-nums"
        role="timer"
        aria-label={`${Math.floor(seconds / 60)} minutes ${seconds % 60} seconds remaining`}
      >
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      </span>
      {/* Short visible labels keep the timer on one line at 360 px; the buttons stay together
          if it ever wraps. Accessible names start with the visible text (label in name). */}
      <span className="flex items-center">
        <Button
          variant="ghost"
          size="sm"
          disabled={seconds === 0}
          aria-label={deadline === null ? "Start timer" : "Pause timer"}
          onClick={toggle}
        >
          {deadline === null ? "Start" : "Pause"}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-label="Reset timer"
          onClick={() => {
            setDeadline(null);
            setSeconds(15 * 60);
          }}
        >
          Reset
        </Button>
      </span>
      {seconds === 0 && (
        <span role="status" className="text-success-text">
          Time for a break. Continue whenever you’re ready.
        </span>
      )}
    </div>
  );
}

export function SessionRunner({ entries }: { entries: SessionEntry[] }) {
  const [position, setPosition] = useState(0);
  const [finished, setFinished] = useState(false);
  const [visited, setVisited] = useState<number[]>([0]);
  const [modes, setModes] = useState(() => entries.map((entry) => entry.modeId));
  // Outcomes belong to a queue position AND mode. Work in another tab cannot complete this queue.
  const [results, setResults] = useState<Record<number, Partial<Record<StudioModeId, Outcome>>>>(
    {},
  );
  const locationRef = useRef<HTMLParagraphElement>(null);
  const summaryRef = useRef<HTMLHeadingElement>(null);
  const activity = entries[position];
  const activeMode = modes[position];
  const completions = entries.filter((_, index) => {
    const result = results[index]?.[modes[index]];
    return result === "correct" || result === "completed";
  }).length;

  useEffect(() => {
    if (finished) summaryRef.current?.focus();
    else locationRef.current?.focus({ preventScroll: true });
  }, [position, finished]);

  function navigate(next: number) {
    setPosition(next);
    setVisited((items) => [...new Set([...items, next])]);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  if (!activity || !activeMode)
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <h1 className="text-3xl font-bold">Your session is empty</h1>
        <Link href="/studio?tab=planner" className={buttonClasses("primary", "md", "mt-5")}>
          Build a study session
        </Link>
      </div>
    );

  if (finished)
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <p className="text-xs font-bold tracking-widest text-accent-text uppercase">
          Session wrapped
        </p>
        <h1 ref={summaryRef} tabIndex={-1} className="mt-3 text-3xl font-bold focus:outline-none">
          A little more connected.
        </h1>
        <p className="mt-4 text-lg text-muted">
          You visited {visited.length} of {entries.length} activities and completed {completions}{" "}
          through checked answers or self-assessment. Anything you skipped is ready for another day.
        </p>
        <ul
          aria-label="Session results"
          className="my-8 divide-y divide-border rounded-card border border-border bg-surface px-5"
        >
          {entries.map((entry, index) => {
            const result = results[index]?.[modes[index]];
            const label =
              result === "correct"
                ? "Checked correct"
                : result === "completed"
                  ? "Self-assessed"
                  : result === "revisit"
                    ? "Self-assessed: revisit"
                    : result === "incorrect"
                      ? "Needs practice"
                      : visited.includes(index)
                        ? "Visited"
                        : "Not visited";
            return (
              <li key={index} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <p className="font-medium">{entry.concept.title}</p>
                  <p className="mt-1 text-sm text-muted">
                    {modeTitle(modes[index])}
                    {modes[index] !== entry.modeId && (
                      <span> · Planned: {modeTitle(entry.modeId)}</span>
                    )}
                  </p>
                </div>
                <span className="text-xs text-muted">{label}</span>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap gap-3">
          <Link href="/studio?tab=planner" className={buttonClasses("primary")}>
            Plan another session
          </Link>
          <Link href="/studio?tab=notebook" className={buttonClasses("secondary")}>
            Open my notebook
          </Link>
        </div>
      </div>
    );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
      <div className="mb-7 rounded-card border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/studio?tab=planner" className="text-sm text-muted hover:underline">
            ← Study planner
          </Link>
          <FocusTimer />
        </div>
        <h1 className="mt-5 font-heading text-2xl font-bold">Your study session</h1>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p ref={locationRef} tabIndex={-1} className="font-medium focus:outline-none">
            Activity {position + 1} of {entries.length}{" "}
            <span className="font-normal text-muted">· {modeTitle(activeMode)}</span>
            {activeMode !== activity.modeId && (
              <span className="mt-1 block text-xs font-normal text-muted">
                Planned: {modeTitle(activity.modeId)}
              </span>
            )}
          </p>
          <button
            type="button"
            className="text-sm text-muted underline"
            onClick={() => setFinished(true)}
          >
            Finish session now
          </button>
        </div>
        <div className="mt-3 flex gap-1.5" aria-hidden="true">
          {entries.map((_, index) => (
            <span
              key={index}
              className={`h-1.5 flex-1 rounded-full ${index === position ? "bg-accent" : visited.includes(index) ? "bg-accent/40" : "bg-border"}`}
            />
          ))}
        </div>
      </div>
      <ConceptPlayer
        key={position}
        concept={activity.concept}
        initialMode={activeMode}
        embedded
        onModeChange={(mode) =>
          setModes((previous) =>
            previous.map((value, index) => (index === position ? mode : value)),
          )
        }
        onActivityResult={(mode, outcome) =>
          setResults((previous) => ({
            ...previous,
            [position]: { ...previous[position], [mode]: outcome },
          }))
        }
      />
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
        <Button
          variant="secondary"
          disabled={position === 0}
          onClick={() => navigate(position - 1)}
        >
          ← Previous activity
        </Button>
        <p className="text-xs text-muted">Your notes and results save as you go.</p>
        <Button
          onClick={() => {
            if (position === entries.length - 1) setFinished(true);
            else navigate(position + 1);
          }}
        >
          {position === entries.length - 1 ? "Finish session" : "Next activity →"}
        </Button>
      </div>
    </div>
  );
}
