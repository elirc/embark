"use client";

/**
 * Track page parts that depend on the learner's progress (SPEC 5.3): the Continue button (first
 * item not done, or the first item) with the track's ring, and the ordered lists of lessons,
 * projects and challenges with completion marks. Server HTML shows every item as not started;
 * marks fill in once the progress store loads.
 */
import Link from "next/link";
import { AccessBadge } from "@/components/catalogue/AccessBadge";
import { ProgressRing } from "@/components/learn/ProgressRing";
import { buttonClasses } from "@/components/ui/Button";
import {
  continueTarget,
  formatMinutes,
  itemStatus,
  plural,
  trackProgress,
  type TrackItem,
} from "@/lib/content/queries";
import { StatusMark } from "./StatusMark";
import { useProgressLookup } from "./use-progress";

const KIND_LABEL = { lesson: "Lesson", project: "Project", challenge: "Challenge" } as const;

export function TrackContinue({ title, items }: { title: string; items: readonly TrackItem[] }) {
  const { loaded, progress } = useProgressLookup();
  const target = continueTarget(items, progress);
  const p = trackProgress(items, progress);
  if (!target) return null;
  return (
    // The ring and the status share a row; the button sits under them (full width on phones,
    // beside the ring from `sm`) and wraps its label rather than cutting the lesson title off.
    <div
      className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2"
      data-testid="track-continue"
      data-loaded={loaded ? "true" : "false"}
    >
      <div className="sm:row-span-2">
        <ProgressRing done={p.done} total={p.total} label={title} size={56} />
      </div>
      <p className="text-sm text-muted sm:self-end">
        {p.done === 0 ? "Not started yet." : `${p.done} of ${p.total} done.`}
      </p>
      <Link
        href={target.item.href}
        className={buttonClasses(
          "primary",
          "md",
          "col-span-2 h-auto! min-h-11 py-2 text-center whitespace-normal! sm:col-span-1 sm:col-start-2 sm:justify-self-start",
        )}
        data-testid="continue-button"
        data-target={target.item.id}
      >
        {target.started ? "Continue" : "Start"}: {target.item.title}
      </Link>
    </div>
  );
}

function ItemRow({
  item,
  index,
  billing,
  status,
  next,
}: {
  item: TrackItem;
  index?: number;
  billing: boolean;
  status: ReturnType<typeof itemStatus>;
  next: boolean;
}) {
  const meta = [
    formatMinutes(item.minutes),
    item.steps !== undefined ? plural(item.steps, "step") : null,
    item.tasks !== undefined ? plural(item.tasks, "task") : null,
  ].filter(Boolean);
  return (
    <li
      className={`relative flex gap-3 rounded-card border bg-surface p-3 sm:p-4 hover:border-control-border ${next ? "border-control-border" : "border-border"}`}
      data-testid="track-item"
      data-kind={item.kind}
      data-id={item.id}
      data-status={status}
    >
      <StatusMark status={status} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>
            {KIND_LABEL[item.kind]}
            {index !== undefined ? ` ${index}` : ""}
            {item.difficulty ? ` · ${item.difficulty}` : ""}
          </span>
          <AccessBadge access={item.access} billing={billing} />
          {next ? (
            <span className="rounded-pill border border-control-border px-2 text-foreground">
              Up next
            </span>
          ) : null}
        </p>
        <h3 className="font-heading font-bold">
          <Link
            href={item.href}
            className="after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus focus-visible:after:outline-solid"
          >
            {item.title}
          </Link>
        </h3>
        {item.kind !== "challenge" ? (
          <p className="mt-0.5 line-clamp-2 text-sm">{item.summary}</p>
        ) : null}
        <p className="mt-1 text-xs text-muted">{meta.join(" · ")}</p>
      </div>
    </li>
  );
}

export function TrackItemsList({
  path,
  challenges,
  billing,
}: {
  path: readonly TrackItem[];
  challenges: readonly TrackItem[];
  billing: boolean;
}) {
  const { progress } = useProgressLookup();
  const target = continueTarget([...path, ...challenges], progress);
  const nextId = target?.started ? target.item.id : null;
  const lessonNumbers = path.map(
    (item, i) => path.slice(0, i + 1).filter((x) => x.kind === "lesson").length,
  );
  return (
    <div className="space-y-10">
      <section aria-labelledby="path-heading">
        <h2 id="path-heading" className="text-xl font-bold">
          Lessons and projects
        </h2>
        <p className="mt-1 text-sm text-muted">
          In the recommended order: each project follows the lessons it builds on.
        </p>
        {path.length === 0 ? (
          <p className="mt-4 text-muted">No lessons in this track yet.</p>
        ) : (
          <ol className="mt-4 space-y-2" data-testid="track-path">
            {path.map((item, i) => {
              return (
                <ItemRow
                  key={`${item.kind}:${item.id}`}
                  item={item}
                  index={item.kind === "lesson" ? lessonNumbers[i] : undefined}
                  billing={billing}
                  status={itemStatus(item, progress)}
                  next={item.id === nextId}
                />
              );
            })}
          </ol>
        )}
      </section>
      <section aria-labelledby="challenges-heading">
        <h2 id="challenges-heading" className="text-xl font-bold">
          Challenges
        </h2>
        <p className="mt-1 text-sm text-muted">
          Short problems to practise the track&apos;s ideas, from easy to hard.
        </p>
        {challenges.length === 0 ? (
          <p className="mt-4 text-muted">No challenges in this track yet.</p>
        ) : (
          <ol className="mt-4 grid gap-2 sm:grid-cols-2" data-testid="track-challenges">
            {challenges.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                billing={billing}
                status={itemStatus(item, progress)}
                next={item.id === nextId}
              />
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
