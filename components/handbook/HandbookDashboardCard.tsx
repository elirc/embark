"use client";

/**
 * The dashboard's handbook card. With chapters read: "n of 140 chapters read" and a link to the
 * chapter to continue with (lib/handbook/progress-data.ts `chapterProgress`), the counts coming
 * from `/handbook/outline.json` (fetched only then). With nothing read: a quiet "Start the
 * handbook" card. Handbook progress is browser-local, so this reads the handbook store, not the
 * synced progress store.
 */
import Link from "next/link";
import { useEffect, useState } from "react";
import { Card } from "@/components/dashboard/Widgets";
import { SkeletonBar } from "@/components/dashboard/Skeleton";
import { buttonClasses } from "@/components/ui/Button";
import { STANDALONE_TEXT_LINK } from "@/components/ui/text-link";
import { useHandbookProgress } from "@/lib/handbook/progress";
import { chapterProgress, type HandbookOutlineEntry } from "@/lib/handbook/progress-data";
import { HandbookProgressBar } from "./ReadingProgress";

type Outline =
  | { status: "loading" }
  | { status: "ready"; chapters: HandbookOutlineEntry[] }
  | { status: "error" };

/** Fetched once per page load and shared by every mount. */
let outlinePromise: Promise<HandbookOutlineEntry[]> | null = null;
function loadOutline(): Promise<HandbookOutlineEntry[]> {
  outlinePromise ??= fetch("/handbook/outline.json")
    .then((response) => {
      if (!response.ok) throw new Error(String(response.status));
      return response.json() as Promise<{ chapters: HandbookOutlineEntry[] }>;
    })
    .then((body) => body.chapters)
    .catch((error: unknown) => {
      outlinePromise = null; // try again on the next mount
      throw error;
    });
  return outlinePromise;
}

export function HandbookDashboardCard({ className = "" }: { className?: string }) {
  const read = useHandbookProgress((s) => s.data.read);
  const lastVisited = useHandbookProgress((s) => s.data.lastVisited);
  const ready = useHandbookProgress((s) => s.ready);
  const readCount = ready ? Object.keys(read).length : 0;
  const [outline, setOutline] = useState<Outline>({ status: "loading" });

  useEffect(() => {
    if (readCount === 0) return;
    let cancelled = false;
    loadOutline().then(
      (chapters) => {
        if (!cancelled) setOutline({ status: "ready", chapters });
      },
      () => {
        if (!cancelled) setOutline({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [readCount]);

  if (readCount === 0) {
    return (
      <Card title="Engineering handbook" testId="handbook-card" className={className}>
        <p className="text-sm text-muted">
          Chapters, graded exercises and templates for growing from junior to senior engineer. What
          you read is tracked in this browser.
        </p>
        <p className="mt-2">
          <Link href="/handbook" prefetch={false} className={STANDALONE_TEXT_LINK}>
            Start the handbook
          </Link>
        </p>
      </Card>
    );
  }

  if (outline.status === "loading") {
    return (
      <Card title="Engineering handbook" testId="handbook-card" className={className}>
        <div aria-busy="true" className="space-y-3">
          <span className="sr-only">Loading your handbook progress…</span>
          <SkeletonBar className="h-7 w-56" />
          <SkeletonBar className="h-2 w-full" />
          <SkeletonBar className="h-11 w-60" />
        </div>
      </Card>
    );
  }

  if (outline.status === "error") {
    return (
      <Card title="Engineering handbook" testId="handbook-card" className={className}>
        <p className="font-heading text-xl font-bold">
          {readCount} {readCount === 1 ? "page" : "pages"} read
        </p>
        <p className="mt-2">
          <Link href="/handbook" prefetch={false} className={STANDALONE_TEXT_LINK}>
            Open the handbook
          </Link>
        </p>
      </Card>
    );
  }

  const progress = chapterProgress(outline.chapters, read, lastVisited);
  return (
    <Card title="Engineering handbook" testId="handbook-card" className={className}>
      <p className="font-heading text-xl font-bold" data-testid="handbook-card-count">
        {progress.read} of {progress.total} chapters read
      </p>
      <div className="mt-3">
        <HandbookProgressBar
          value={progress.read}
          max={progress.total}
          label="Handbook chapters read"
        />
      </div>
      {progress.next ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 text-sm text-muted">
            Next: <span className="font-medium text-foreground">{progress.next.title}</span>
          </p>
          <Link
            href={progress.next.href}
            prefetch={false}
            className={buttonClasses("secondary", "md", "max-w-full")}
            data-testid="handbook-card-continue"
          >
            Continue<span className="sr-only"> with {progress.next.title}</span>
          </Link>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">
          You have read every chapter.{" "}
          <Link href="/handbook/07-practice" prefetch={false} className="underline">
            Try the practice exercises
          </Link>
          .
        </p>
      )}
    </Card>
  );
}
