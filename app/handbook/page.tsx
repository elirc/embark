import type { Metadata } from "next";
import Link from "next/link";
import { CATALOGUE_PAGE } from "@/components/catalogue/layout";
import { HandbookDataBlock } from "@/components/handbook/HandbookDataBlock";
import {
  PathProgress,
  ResumeCard,
  StepProgress,
  type PathChapter,
} from "@/components/handbook/ReadingProgress";
import { SearchBox } from "@/components/handbook/SearchBox";
import { buttonClasses } from "@/components/ui/Button";
import { getHandbook, getHandbookTree } from "@/lib/handbook/loader";
import { markdownLinks, resolveDocLink } from "@/lib/handbook/parse";
import { renderHandbookMarkdown } from "@/lib/handbook/render";
import type { HandbookSection } from "@/lib/handbook/types";

export const metadata: Metadata = {
  title: "Engineering handbook",
  description:
    "The Hoist engineering handbook: chapters, graded exercises and templates for growing from junior to senior engineer, with reading paths and a skills matrix.",
};

const README = "README.md";

const PLURAL: Record<string, [string, string]> = {
  chapter: ["chapter", "chapters"],
  exercise: ["exercise", "exercises"],
  template: ["template", "templates"],
  page: ["page", "pages"],
};

/** "26 chapters" or "42 exercises, 1 page". */
function countLabel(section: HandbookSection): string {
  const counts = new Map<string, number>();
  for (const c of section.chapters) counts.set(c.kind, (counts.get(c.kind) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(([kind, n]) => {
      const [one, many] = PLURAL[kind] ?? ["page", "pages"];
      return `${n} ${n === 1 ? one : many}`;
    })
    .join(", ");
}

/**
 * The chapters (and templates) a reading-path step links to, in order, for its progress: the
 * pages that can be marked as read. Exercises are left out (they have worksheets instead).
 */
function stepChapters(markdown: string): { slug: string; title: string; href: string }[] {
  const { files, pages } = getHandbook();
  const out: { slug: string; title: string; href: string }[] = [];
  for (const link of markdownLinks(markdown)) {
    const resolved = resolveDocLink(README, link.target, files);
    if (resolved.type !== "page") continue;
    const page = pages.get(resolved.slug);
    if (!page || (page.kind !== "chapter" && page.kind !== "template")) continue;
    if (!out.some((c) => c.slug === page.slug)) {
      out.push({ slug: page.slug, title: page.title, href: page.href });
    }
  }
  return out;
}

export default async function HandbookHome() {
  const { home, sections } = getHandbookTree();
  const lead = home.lead ? await renderHandbookMarkdown(home.lead, README) : null;
  const intro = await Promise.all(
    home.intro.map(async (b) => ({ ...b, body: await renderHandbookMarkdown(b.markdown, README) })),
  );
  const paths = await Promise.all(
    home.paths.map(async (p) => ({
      ...p,
      body: p.intro ? await renderHandbookMarkdown(p.intro, README) : null,
      steps: await Promise.all(
        p.steps.map(async (s) => ({
          ...s,
          body: await renderHandbookMarkdown(s.markdown, README),
          chapters: stepChapters(s.markdown),
        })),
      ),
    })),
  );
  /** Each path's chapters in step order, each counted once (at its first step). */
  const pathChapters = (path: (typeof paths)[number]): PathChapter[] => {
    const seen = new Set<string>();
    return path.steps.flatMap((step) =>
      step.chapters
        .filter((c) => !seen.has(c.slug) && seen.add(c.slug))
        .map((c) => ({ ...c, step: step.title })),
    );
  };
  const overview = await Promise.all(
    home.pathsOverview.map(async (b) => ({
      ...b,
      body: await renderHandbookMarkdown(b.markdown, README),
    })),
  );
  const more = await Promise.all(
    home.more.map(async (b) => ({ ...b, body: await renderHandbookMarkdown(b.markdown, README) })),
  );
  const first = sections[0]?.chapters[0];
  const total = sections.reduce((n, s) => n + s.chapters.length, 0);

  return (
    <div className={CATALOGUE_PAGE}>
      <div className="space-y-12" data-testid="handbook-home">
        <header className="max-w-3xl space-y-4">
          <p className="text-sm font-medium text-muted">For engineers · {total} pages</p>
          <h1 className="text-3xl font-bold sm:text-4xl">{home.title}</h1>
          {/* The home has no sidebar: its own search field (and the "/" shortcut) live here. */}
          <SearchBox className="max-w-md" />
          {lead ? <div className="text-lg [&_p]:my-3">{lead}</div> : null}
          {first ? (
            <p>
              <Link href={first.href} prefetch={false} className={buttonClasses("primary", "md")}>
                Start with {first.title}
              </Link>
            </p>
          ) : null}
          <ResumeCard />
        </header>

        {intro.map((block) => (
          <section key={block.id} aria-labelledby={block.id} className="max-w-3xl">
            <h2 id={block.id} className="scroll-mt-24 text-2xl font-bold">
              {block.title}
            </h2>
            {block.body}
          </section>
        ))}

        <section aria-labelledby="sections" className="space-y-4">
          <h2 id="sections" className="scroll-mt-24 text-2xl font-bold">
            Sections
          </h2>
          <ul
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            data-testid="handbook-section-grid"
          >
            {sections.map((section) => (
              <li key={section.id} id={section.id} className="scroll-mt-24">
                <Link
                  href={section.href}
                  prefetch={false}
                  className="flex h-full flex-col rounded-card border border-border bg-surface p-5 hover:border-accent"
                >
                  <span className="font-heading text-lg font-bold">
                    {section.number !== null ? `${section.number}. ` : ""}
                    {section.title}
                  </span>
                  {section.description ? (
                    <span className="mt-1 text-sm text-muted">{section.description}</span>
                  ) : null}
                  <span className="mt-auto pt-3 text-sm font-medium" data-testid="section-count">
                    {countLabel(section)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {overview.map((block) => (
          <section key={block.id} aria-labelledby={block.id} className="max-w-3xl">
            <h2 id={block.id} className="scroll-mt-24 text-2xl font-bold">
              {block.title}
            </h2>
            {block.body}
          </section>
        ))}

        {paths.length > 0 ? (
          paths.map((path) => (
            <section key={path.id} aria-labelledby={path.id} className="max-w-3xl space-y-4">
              <h2 id={path.id} className="scroll-mt-24 text-2xl font-bold">
                {path.title}
              </h2>
              {path.body}
              <PathProgress title={path.title} chapters={pathChapters(path)} />
              <ol className="space-y-2" data-testid="handbook-path-steps">
                {path.steps.map((step) => (
                  <li key={step.id}>
                    <details
                      id={step.id}
                      className="scroll-mt-24 rounded-card border border-border bg-surface"
                    >
                      <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2 font-medium">
                        <span>{step.title}</span>
                        <StepProgress slugs={step.chapters.map((c) => c.slug)} />
                      </summary>
                      <div className="border-t border-border px-4 pb-2 [&_ul]:pl-5">
                        {step.body}
                      </div>
                    </details>
                  </li>
                ))}
              </ol>
            </section>
          ))
        ) : overview.length > 0 ? null : (
          <section aria-labelledby="reading-paths" className="max-w-3xl space-y-3">
            <h2 id="reading-paths" className="scroll-mt-24 text-2xl font-bold">
              Reading paths
            </h2>
            <p>Read the sections in order, one exercise from the practice set each week.</p>
          </section>
        )}

        {more.map((block) => (
          <section key={block.id} aria-labelledby={block.id}>
            <h2 id={block.id} className="scroll-mt-24 text-2xl font-bold">
              {block.title}
            </h2>
            <div className="max-w-none">{block.body}</div>
          </section>
        ))}

        <HandbookDataBlock />
      </div>
    </div>
  );
}
