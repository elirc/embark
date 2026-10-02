"use client";

/**
 * Parts of the project overview that depend on the learner (SPEC 5.5): the Start / Continue
 * button, the numbered step list with the next step marked, and prerequisite lessons with
 * completion ticks. The next step comes from the saved code's `stepId` (where the workspace will
 * reopen) and the task completions; see `nextStepIndex` in lib/content/queries.ts.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusMark } from "@/components/tracks/StatusMark";
import { useProgressLookup } from "@/components/tracks/use-progress";
import { buttonClasses } from "@/components/ui/Button";
import {
  itemStatus,
  nextStepIndex,
  plural,
  type PrerequisiteInfo,
  type StepInfo,
} from "@/lib/content/queries";
import { loadCode } from "@/lib/progress/local";

interface SavedState {
  loaded: boolean;
  stepId?: string;
  hasCode: boolean;
}

/** The saved workspace state of one project (step id), read once from the progress store. */
function useSavedProject(slug: string): SavedState {
  const [state, setState] = useState<SavedState>({ loaded: false, hasCode: false });
  useEffect(() => {
    let cancelled = false;
    loadCode("project", slug)
      .then((saved) => {
        if (!cancelled) setState({ loaded: true, stepId: saved?.stepId, hasCode: !!saved });
      })
      .catch(() => {
        if (!cancelled) setState({ loaded: true, hasCode: false });
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);
  return state;
}

/** Everything the overview needs to know about the learner and this project. */
export function useProjectState(slug: string, steps: readonly StepInfo[]) {
  const { loaded: progressLoaded, progress } = useProgressLookup();
  const saved = useSavedProject(slug);
  const loaded = progressLoaded && saved.loaded;
  const status = itemStatus({ kind: "project", id: slug }, progress);
  const next = loaded ? nextStepIndex({ slug, steps }, progress, saved.stepId) : null;
  const started = loaded && (saved.hasCode || status !== "new");
  const stepDone = (s: StepInfo) =>
    s.taskIds.length > 0 && s.taskIds.every((t) => progress.isDone("task", `${slug}/${t}`));
  return { loaded, status, next, started, stepDone };
}

export function ProjectStart({ slug, steps }: { slug: string; steps: readonly StepInfo[] }) {
  const { loaded, status, next, started } = useProjectState(slug, steps);
  const label =
    status === "done" ? "Open the project again" : started ? "Continue" : "Start the project";
  const nextStep = next !== null ? steps[next] : undefined;
  return (
    <div className="space-y-2" data-testid="project-start" data-loaded={loaded ? "true" : "false"}>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={`/projects/${slug}/build`}
          className={buttonClasses("primary", "md")}
          data-testid="project-start-button"
        >
          {label}
        </Link>
        {status === "done" ? <StatusMark status="done" showLabel /> : null}
      </div>
      {started && nextStep && next !== null ? (
        <p className="text-sm text-muted" data-testid="project-next-line">
          Next: step {next + 1}, {nextStep.title}
        </p>
      ) : null}
      <p className="text-sm text-muted">Progress saves on this device. An account keeps it.</p>
    </div>
  );
}

const KIND_LABEL: Record<StepInfo["kind"], string> = {
  intro: "Introduction",
  concept: "Concept",
  practice: "Practice",
  recap: "Recap",
};

export function StepList({ slug, steps }: { slug: string; steps: readonly StepInfo[] }) {
  const { loaded, next, stepDone } = useProjectState(slug, steps);
  // A first-time visitor's next step is step 1; nothing is marked once the project is done.
  const marked = next;
  return (
    <ol className="space-y-2" data-testid="step-list" data-loaded={loaded ? "true" : "false"}>
      {steps.map((step, i) => {
        const isNext = marked === i;
        const done = stepDone(step);
        return (
          <li
            key={step.id}
            className={`flex gap-3 rounded-card border p-3 ${isNext ? "border-control-border bg-surface" : "border-border"}`}
            aria-current={isNext ? "step" : undefined}
            data-step={step.id}
            data-next={isNext ? "true" : "false"}
            data-done={done ? "true" : "false"}
          >
            <span
              aria-hidden
              className="grid h-7 w-7 shrink-0 place-items-center rounded-pill border border-control-border text-xs font-semibold"
            >
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-medium">
                  <span className="sr-only">Step {i + 1}: </span>
                  {step.title}
                </span>
                {isNext ? (
                  <span
                    className="rounded-pill bg-accent px-2 text-xs font-semibold text-on-accent"
                    data-testid="next-step-marker"
                  >
                    Your next step
                  </span>
                ) : null}
                {done ? <StatusMark status="done" /> : null}
              </p>
              <p className="text-sm">{step.summary}</p>
              <p className="text-xs text-muted">
                {KIND_LABEL[step.kind]}
                {step.taskIds.length > 0 ? ` · ${plural(step.taskIds.length, "task")}` : ""}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function Prerequisites({ items }: { items: readonly PrerequisiteInfo[] }) {
  const { progress } = useProgressLookup();
  if (items.length === 0) {
    return <p className="text-sm text-muted">None: this project is a fine place to begin.</p>;
  }
  return (
    <ul className="space-y-2" data-testid="prerequisites">
      {items.map((p) => {
        const status = itemStatus({ kind: "lesson", id: p.ref }, progress);
        return (
          <li
            key={p.ref}
            className="flex items-start gap-2 text-sm"
            data-ref={p.ref}
            data-status={status}
          >
            <StatusMark status={status} />
            {p.exists ? (
              <Link href={p.href} className="underline underline-offset-4">
                {p.title}
              </Link>
            ) : (
              <span>{p.title}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
