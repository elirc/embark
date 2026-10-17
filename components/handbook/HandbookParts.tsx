/**
 * Server-rendered pieces of a handbook page: breadcrumbs, the header card, the table of
 * contents (a side column on wide screens, an "On this page" disclosure below xl) and the
 * previous and next links. Server-rendered; the only client parts are the small read marks
 * (./ReadingProgress.tsx) after prerequisites and page titles.
 */
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import type {
  HandbookEntry,
  HandbookHeading,
  HandbookKind,
  HandbookLinkRef,
  HandbookNeighbours,
} from "@/lib/handbook/types";
import { ReadMark } from "./ReadingProgress";

export const KIND_LABEL: Record<HandbookKind, string> = {
  chapter: "Chapter",
  exercise: "Exercise",
  template: "Template",
  section: "Section",
  page: "Page",
};

const CRUMB_LINK =
  "inline-flex min-h-6 items-center underline underline-offset-2 hover:text-foreground";

export function Breadcrumbs({ trail }: { trail: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-muted" data-testid="handbook-breadcrumbs">
      <ol className="flex flex-wrap items-center gap-x-1.5">
        {trail.map((crumb, i) => (
          <li key={`${crumb.label}-${i}`} className="flex items-center gap-x-1.5">
            {i > 0 ? <span aria-hidden>/</span> : null}
            {crumb.href ? (
              <Link href={crumb.href} prefetch={false} className={CRUMB_LINK}>
                {crumb.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-foreground">
                {crumb.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/**
 * Comma-separated, directly in the running text (so the links read, and size, as inline). A
 * prerequisite already marked as read is followed by a check mark and "(read)".
 */
function PrerequisiteLinks({ refs }: { refs: HandbookLinkRef[] }) {
  return (
    <>
      {refs.map((ref, i) => (
        <Fragment key={`${ref.title}-${i}`}>
          {i > 0 ? ", " : null}
          {ref.href ? (
            <Link
              href={ref.href}
              prefetch={false}
              className="text-accent-text underline underline-offset-2"
            >
              {ref.title}
            </Link>
          ) : (
            ref.title
          )}
          {ref.slug ? <ReadMark slug={ref.slug} /> : null}
        </Fragment>
      ))}
    </>
  );
}

/** The card at the top of a page: kind and section, title, summary and the header fields. */
export function HeaderCard({
  eyebrow,
  title,
  summary,
  meta,
  prerequisites,
  prerequisitesLabel = "Prerequisites",
  prerequisitesText,
}: {
  eyebrow: string;
  title: string;
  summary?: string | null;
  meta: { label: string; value: string }[];
  prerequisites?: HandbookLinkRef[];
  prerequisitesLabel?: string;
  prerequisitesText?: string | null;
}) {
  const hasPrereq = (prerequisites?.length ?? 0) > 0 || !!prerequisitesText;
  return (
    <header
      className="space-y-3 rounded-card border border-border bg-surface p-5 sm:p-6"
      data-testid="handbook-header"
    >
      <p className="text-sm font-medium text-muted">{eyebrow}</p>
      <h1 className="text-3xl font-bold break-words sm:text-4xl">{title}</h1>
      {summary ? (
        <p className="text-lg" data-testid="handbook-summary">
          {summary}
        </p>
      ) : null}
      {meta.length > 0 || hasPrereq ? (
        // Each dt/dd pair is a direct div child of the dl (axe: definition-list, dlitem).
        <dl className="flex flex-wrap gap-x-6 gap-y-1.5 text-sm">
          {meta.map((m) => (
            <div key={m.label} className="flex gap-1.5">
              <dt className="text-muted">{m.label}:</dt>
              <dd className="font-medium">{m.value}</dd>
            </div>
          ))}
          {hasPrereq ? (
            <div className="basis-full" data-testid="handbook-prerequisites">
              <dt className="inline text-muted">{prerequisitesLabel}: </dt>
              <dd className="inline">
                {prerequisites && prerequisites.length > 0 ? (
                  <PrerequisiteLinks refs={prerequisites} />
                ) : (
                  prerequisitesText
                )}
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}
    </header>
  );
}

function TocList({ headings }: { headings: HandbookHeading[] }) {
  return (
    <ol className="space-y-0.5 text-sm">
      {headings.map((h) => (
        <li key={h.id}>
          <a
            href={`#${h.id}`}
            className="block rounded-control px-2 py-1 leading-snug text-muted hover:bg-surface hover:text-foreground"
          >
            {h.text}
          </a>
        </li>
      ))}
    </ol>
  );
}

/** The side-column table of contents (xl and up). */
export function DesktopToc({ headings }: { headings: HandbookHeading[] }) {
  const top = headings.filter((h) => h.depth === 2);
  if (top.length === 0) return null;
  return (
    <nav aria-label="On this page" data-testid="handbook-toc">
      <p className="mb-2 px-2 text-sm font-semibold">On this page</p>
      <TocList headings={top} />
    </nav>
  );
}

/** The "On this page" disclosure shown above the body below xl. */
export function MobileToc({ headings }: { headings: HandbookHeading[] }) {
  const top = headings.filter((h) => h.depth === 2);
  if (top.length === 0) return null;
  return (
    <details
      className="rounded-card border border-border bg-surface xl:hidden"
      data-testid="handbook-toc-mobile"
    >
      <summary className="flex min-h-11 cursor-pointer items-center px-4 font-medium">
        On this page
      </summary>
      <nav aria-label="Table of contents" className="px-2 pb-3">
        <TocList headings={top} />
      </nav>
    </details>
  );
}

function NeighbourLink({
  entry,
  rel,
  label,
  align,
}: {
  entry: HandbookEntry;
  rel: "prev" | "next";
  label: string;
  align: string;
}) {
  return (
    <Link
      href={entry.href}
      prefetch={false}
      rel={rel}
      className={`block rounded-card border border-border bg-surface p-4 hover:border-accent ${align}`}
      data-testid={`handbook-${rel}`}
    >
      <span className="block text-sm text-muted">{label}</span>
      <span className="block font-medium break-words">{entry.title}</span>
    </Link>
  );
}

export function PrevNext({ neighbours }: { neighbours: HandbookNeighbours }) {
  const { previous, next } = neighbours;
  if (!previous && !next) return null;
  return (
    <nav aria-label="Previous and next" className="grid gap-3 sm:grid-cols-2">
      {previous ? <NeighbourLink entry={previous} rel="prev" label="Previous" align="" /> : null}
      {next ? (
        <NeighbourLink entry={next} rel="next" label="Next" align="sm:col-start-2 sm:text-right" />
      ) : null}
    </nav>
  );
}

/** The page layout: sidebar, article and (on wide screens) the table of contents. */
export function HandbookShell({
  sidebar,
  toc,
  children,
}: {
  sidebar: ReactNode;
  toc?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:py-10 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[15rem_minmax(0,1fr)_13rem]">
      <div className="mb-6 lg:sticky lg:top-20 lg:mb-0 lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto lg:pr-1">
        {sidebar}
      </div>
      <div className="min-w-0">{children}</div>
      {toc ? (
        <div className="hidden xl:sticky xl:top-20 xl:block xl:max-h-[calc(100dvh-6rem)] xl:self-start xl:overflow-y-auto">
          {toc}
        </div>
      ) : null}
    </div>
  );
}

/** One page in a list of pages (section pages, the home's sections). */
export function EntryCard({ entry }: { entry: HandbookEntry }) {
  const meta = [entry.level ? `Level ${entry.level}` : null, entry.readingTime]
    .filter(Boolean)
    .join(" · ");
  return (
    <Link
      href={entry.href}
      prefetch={false}
      className="block rounded-card border border-border bg-surface p-4 hover:border-accent"
    >
      <span className="block font-medium break-words">
        {entry.title}
        <ReadMark slug={entry.slug} label />
      </span>
      <span className="mt-1 block text-sm text-muted">{entry.summary}</span>
      {meta ? <span className="mt-2 block text-xs text-muted">{meta}</span> : null}
    </Link>
  );
}
