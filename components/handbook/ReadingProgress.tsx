"use client";

/**
 * Reading progress on handbook pages, from the browser-local store (lib/handbook/progress.ts):
 * the "Mark as read" toggle at the end of a chapter, the read marks in the sidebar, lists and
 * prerequisites, the section count, the last-visited recorder and card, and reading-path
 * progress on the home. Everything renders nothing (or a neutral placeholder) until the store
 * is read after hydration, so the server HTML never disagrees with the client.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { handbookActions, useHandbookProgress } from "@/lib/handbook/progress";

const EMPTY_READ: Record<string, string> = {};

/** "17 October 2026", in the reader's own time zone. */
export function formatReadDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}

export function CheckIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`shrink-0 ${className}`}
    >
      <path d="M5 12.5 10 17.5 19 7" />
    </svg>
  );
}

function useReadMap(): { read: Record<string, string>; ready: boolean } {
  const read = useHandbookProgress((s) => s.data.read);
  const ready = useHandbookProgress((s) => s.ready);
  return { read: ready ? read : EMPTY_READ, ready };
}

/**
 * Shown when the browser refused to save (quota, privacy mode). Fixed to the bottom of the
 * window, so someone typing in a reflection near the top of an exercise sees it rather than
 * only a screen reader announcing it far down the page. Each page renders one.
 */
export function HandbookStorageNotice() {
  const storageError = useHandbookProgress((s) => s.storageError);
  if (!storageError) return null;
  return (
    <p
      role="alert"
      className="fixed inset-x-4 bottom-4 z-40 mx-auto max-w-xl rounded-card border border-border bg-surface p-4 text-sm shadow-lg"
      data-testid="handbook-storage-error"
    >
      This browser did not save your latest change: its storage is full or blocked. The change stays
      on this page until you leave it. Export your handbook data from the{" "}
      <Link href="/handbook#handbook-data" prefetch={false} className="underline">
        handbook home
      </Link>{" "}
      to keep a copy.
    </p>
  );
}

/**
 * "Mark as read" at the end of a chapter or template. One button whose label flips between
 * "Mark as read" and "Mark as unread", so focus stays on it; the read date shows beside it and
 * the change is announced.
 */
export function ReadToggle({ slug, title }: { slug: string; title: string }) {
  const readAt = useHandbookProgress((s) => s.data.read[slug]);
  const ready = useHandbookProgress((s) => s.ready);
  const [announcement, setAnnouncement] = useState("");
  const isRead = ready && !!readAt;
  return (
    <section
      aria-label="Reading progress"
      className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface p-4"
      data-testid="read-toggle"
      data-read={isRead ? "true" : "false"}
    >
      <p className="flex min-h-6 items-center gap-2 font-medium" data-testid="read-state">
        {isRead ? (
          <>
            <CheckIcon className="text-success-text" />
            Read on {formatReadDate(readAt!)}
          </>
        ) : (
          <span className="font-normal text-muted">Finished reading? Keep track here.</span>
        )}
      </p>
      <Button
        variant="secondary"
        size="sm"
        disabled={!ready}
        onClick={() => {
          if (isRead) {
            handbookActions.markUnread(slug);
            setAnnouncement(`${title} marked as unread.`);
          } else {
            handbookActions.markRead(slug);
            setAnnouncement(`${title} marked as read.`);
          }
        }}
      >
        {isRead ? "Mark as unread" : "Mark as read"}
      </Button>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <HandbookStorageNotice />
    </section>
  );
}

/**
 * A check mark after a read page's title (sidebar, page lists, prerequisites), with the word
 * "read" for screen readers, so the state never rests on colour or a symbol alone.
 */
export function ReadMark({ slug, label = false }: { slug: string; label?: boolean }) {
  const readAt = useHandbookProgress((s) => s.data.read[slug]);
  const ready = useHandbookProgress((s) => s.ready);
  if (!ready || !readAt) return null;
  return (
    <span
      className="ml-1.5 inline-flex items-center gap-1 align-[-0.15em] text-success-text"
      data-testid="read-mark"
    >
      <CheckIcon />
      {label ? (
        <span className="text-xs font-medium">Read</span>
      ) : (
        <span className="sr-only"> (read)</span>
      )}
    </span>
  );
}

/** Records the page as the one to continue from (on mount). */
export function VisitRecorder({ slug, title }: { slug: string; title: string }) {
  useEffect(() => {
    handbookActions.visit(slug, title);
  }, [slug, title]);
  return null;
}

/** "3 of 12 read" for a section's readable pages. */
export function SectionReadCount({ slugs, noun = "pages" }: { slugs: string[]; noun?: string }) {
  const { read, ready } = useReadMap();
  const n = slugs.filter((s) => read[s]).length;
  return (
    <p className="min-h-6 text-sm text-muted" data-testid="section-read-count">
      {ready ? (
        <>
          <span className="font-medium text-foreground">
            {n} of {slugs.length}
          </span>{" "}
          {noun} read
        </>
      ) : null}
    </p>
  );
}

function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      className="h-2 w-full overflow-hidden rounded-pill bg-background"
    >
      <div className="h-full rounded-pill bg-accent" style={{ width: `${percent}%` }} />
    </div>
  );
}

export { ProgressBar as HandbookProgressBar };

/** "Continue where you left off" on the handbook home, from the last page visited. */
export function ResumeCard() {
  const last = useHandbookProgress((s) => s.data.lastVisited);
  const ready = useHandbookProgress((s) => s.ready);
  if (!ready || !last) return null;
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface p-4"
      data-testid="handbook-resume"
    >
      <div className="min-w-0">
        <h2 className="text-sm font-medium text-muted">Continue where you left off</h2>
        <p className="font-heading text-lg font-bold break-words">{last.title || last.slug}</p>
      </div>
      <Link
        href={`/handbook/${last.slug}`}
        prefetch={false}
        className={buttonClasses("secondary", "md")}
      >
        Continue reading<span className="sr-only"> {last.title}</span>
      </Link>
    </div>
  );
}

export interface PathChapter {
  slug: string;
  title: string;
  href: string;
  step: string;
}

/** A reading path's chapters read out of its total, and a link to the first unread one. */
export function PathProgress({ title, chapters }: { title: string; chapters: PathChapter[] }) {
  const { read, ready } = useReadMap();
  if (chapters.length === 0) return null;
  const n = chapters.filter((c) => read[c.slug]).length;
  const next = chapters.find((c) => !read[c.slug]);
  return (
    <div
      className="space-y-3 rounded-card border border-border bg-surface p-4"
      data-testid="path-progress"
    >
      <p className="font-medium" data-testid="path-read-count">
        {ready ? `${n} of ${chapters.length} chapters read` : `${chapters.length} chapters`}
      </p>
      <ProgressBar value={ready ? n : 0} max={chapters.length} label={`${title}: chapters read`} />
      {next ? (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link
            href={next.href}
            prefetch={false}
            className={buttonClasses("secondary", "sm")}
            data-testid="path-continue"
          >
            {ready && n > 0 ? "Continue" : "Start"}
            <span className="sr-only">
              {" "}
              {title} with {next.title}
            </span>
          </Link>
          <span className="text-sm text-muted">
            {next.step}: {next.title}
          </span>
        </p>
      ) : (
        <p className="flex items-center gap-2 text-sm">
          <CheckIcon className="text-success-text" />
          Every chapter on this path is read.
        </p>
      )}
    </div>
  );
}

/** "2 of 3 read" in a reading-path step's summary. */
export function StepProgress({ slugs }: { slugs: string[] }) {
  const { read, ready } = useReadMap();
  if (!ready || slugs.length === 0) return null;
  const n = slugs.filter((s) => read[s]).length;
  const done = n === slugs.length;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 text-sm font-normal ${done ? "text-success-text" : "text-muted"}`}
      data-testid="step-progress"
    >
      {done ? <CheckIcon /> : null}
      {n} of {slugs.length} read
    </span>
  );
}
