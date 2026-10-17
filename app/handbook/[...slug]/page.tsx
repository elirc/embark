import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExerciseBody } from "@/components/handbook/ExerciseBody";
import { HandbookSidebar } from "@/components/handbook/HandbookSidebar";
import {
  Breadcrumbs,
  DesktopToc,
  EntryCard,
  HandbookShell,
  HeaderCard,
  KIND_LABEL,
  MobileToc,
  PrevNext,
} from "@/components/handbook/HandbookParts";
import { ReadToggle, SectionReadCount, VisitRecorder } from "@/components/handbook/ReadingProgress";
import { WorksheetSummary } from "@/components/handbook/Worksheet";
import { STANDALONE_TEXT_LINK } from "@/components/ui/text-link";
import {
  getAllSlugs,
  getChapter,
  getHandbookTree,
  getNeighbours,
  getSection,
  type HandbookPage,
  type HandbookSection,
} from "@/lib/handbook/loader";
import { renderHandbookMarkdown } from "@/lib/handbook/render";
import { splitWorksheet } from "@/lib/handbook/worksheet";

interface Params {
  slug: string[];
}

export const dynamicParams = false;

/** Every chapter, exercise, template and section page under /handbook/. */
export function generateStaticParams(): Params[] {
  return getAllSlugs().map((slug) => ({ slug: slug.split("/") }));
}

function resolve(parts: string[]): { page: HandbookPage } | { section: HandbookSection } | null {
  const slug = parts.map((p) => decodeURIComponent(p)).join("/");
  const section = getSection(slug);
  if (section) return { section };
  const page = slug === "index" ? undefined : getChapter(slug);
  return page ? { page } : null;
}

const clip = (text: string, max = 160) =>
  text.length <= max ? text : `${text.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const found = resolve((await params).slug);
  if (!found) return { title: "Not found", description: "This handbook page does not exist." };
  if ("section" in found) {
    const { section } = found;
    const description = clip(
      section.description
        ? `${section.description} ${section.chapters.length} pages in the Hoist engineering handbook.`
        : `The ${section.title} section of the Hoist engineering handbook: ${section.chapters.length} pages.`,
    );
    return { title: `${section.title} (handbook)`, description };
  }
  const { page } = found;
  const description = clip(page.summary);
  return {
    title: `${page.title} (handbook)`,
    description,
    openGraph: { title: `${page.title} · Hoist handbook`, description, type: "article" },
  };
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const found = resolve((await params).slug);
  if (!found) notFound();
  return "section" in found ? (
    <SectionView section={found.section} />
  ) : (
    <ChapterView page={found.page} />
  );
}

async function ChapterView({ page }: { page: HandbookPage }) {
  const { sections } = getHandbookTree();
  const section = sections.find((s) => s.id === page.section);
  const { header } = page;
  const exercise = page.kind === "exercise";
  // An exercise's acceptance criteria, rubric and reflection questions become a worksheet.
  const worksheet = exercise ? splitWorksheet(page.body) : null;
  const body = worksheet ? (
    <ExerciseBody slug={page.slug} file={page.file} worksheet={worksheet} />
  ) : (
    await renderHandbookMarkdown(page.body, page.file)
  );
  const readable = page.kind === "chapter" || page.kind === "template";
  const meta = [
    header.level ? { label: "Level", value: header.level } : null,
    header.readingTime
      ? { label: exercise ? "Time" : "Reading time", value: header.readingTime }
      : null,
  ].filter((m): m is { label: string; value: string } => m !== null);
  const sectionTitle = section?.title ?? "Handbook";

  return (
    <HandbookShell
      sidebar={
        <HandbookSidebar
          sections={sections}
          currentSlug={page.slug}
          currentSection={page.section}
        />
      }
      toc={<DesktopToc headings={page.headings} />}
    >
      <article className="max-w-3xl space-y-6" data-testid="handbook-page" data-kind={page.kind}>
        <Breadcrumbs
          trail={[
            { label: "Handbook", href: "/handbook" },
            ...(section ? [{ label: section.title, href: section.href }] : []),
            { label: page.title },
          ]}
        />
        <HeaderCard
          eyebrow={`${KIND_LABEL[page.kind]} · ${sectionTitle}`}
          title={page.title}
          summary={header.summary}
          meta={meta}
          prerequisites={header.prerequisites}
          prerequisitesLabel={
            header.fields["draws on"] !== undefined ? "Draws on" : "Prerequisites"
          }
          prerequisitesText={header.prerequisitesText}
        />
        <VisitRecorder slug={page.slug} title={page.title} />
        {worksheet ? (
          <WorksheetSummary slug={page.slug} keys={worksheet.keys} anchors={worksheet.anchors} />
        ) : null}
        <MobileToc headings={page.headings} />
        <div className="min-w-0 break-words" data-testid="handbook-body">
          {body}
        </div>
        {readable ? <ReadToggle slug={page.slug} title={page.title} /> : null}
        <footer className="space-y-4 border-t border-border pt-6">
          <PrevNext neighbours={getNeighbours(page.slug)} />
          {section ? (
            <p>
              <Link href={section.href} prefetch={false} className={STANDALONE_TEXT_LINK}>
                Back to {section.title}
              </Link>
            </p>
          ) : null}
        </footer>
      </article>
    </HandbookShell>
  );
}

async function SectionView({ section }: { section: HandbookSection }) {
  const { sections } = getHandbookTree();
  const readme = section.readmeSlug ? getChapter(section.readmeSlug) : undefined;
  const intro = readme ? await renderHandbookMarkdown(readme.body, readme.file) : null;
  const counts = new Map<string, number>();
  for (const c of section.chapters) counts.set(c.kind, (counts.get(c.kind) ?? 0) + 1);
  const readable = section.chapters
    .filter((c) => c.kind === "chapter" || c.kind === "template")
    .map((c) => c.slug);
  const minutes = section.chapters
    .filter((c) => c.kind === "chapter")
    .reduce((n, c) => n + (c.readingMinutes ?? 0), 0);
  const meta = [
    { label: "Pages", value: String(section.chapters.length) },
    ...(counts.get("exercise")
      ? [{ label: "Exercises", value: String(counts.get("exercise")) }]
      : []),
    ...(minutes > 0
      ? [
          {
            label: "Reading time",
            value:
              minutes >= 120 ? `about ${Math.round(minutes / 60)} hours` : `${minutes} minutes`,
          },
        ]
      : []),
  ];
  return (
    <HandbookShell
      sidebar={
        <HandbookSidebar sections={sections} currentSlug={section.id} currentSection={section.id} />
      }
      toc={readme ? <DesktopToc headings={readme.headings} /> : undefined}
    >
      <article
        className="max-w-3xl space-y-6"
        data-testid="handbook-section"
        data-section={section.id}
      >
        <Breadcrumbs trail={[{ label: "Handbook", href: "/handbook" }, { label: section.title }]} />
        <HeaderCard
          eyebrow="Section"
          title={readme?.title || section.title}
          summary={section.description}
          meta={meta}
        />
        {readme ? <MobileToc headings={readme.headings} /> : null}
        {intro ? (
          <div className="min-w-0 break-words" data-testid="handbook-body">
            {intro}
          </div>
        ) : null}
        <section aria-labelledby="section-pages" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="section-pages" className="text-2xl font-bold">
              {readme ? "All pages" : "Pages"}
            </h2>
            {readable.length > 0 ? (
              <SectionReadCount
                slugs={readable}
                noun={readable.length === section.chapters.length ? "pages" : "chapters"}
              />
            ) : null}
          </div>
          <ol className="space-y-3" data-testid="handbook-section-pages">
            {section.chapters.map((entry) => (
              <li key={entry.slug}>
                <EntryCard entry={entry} />
              </li>
            ))}
          </ol>
        </section>
        <footer className="space-y-4 border-t border-border pt-6">
          <PrevNext neighbours={getNeighbours(section.id)} />
          <p>
            <Link href="/handbook" prefetch={false} className={STANDALONE_TEXT_LINK}>
              Back to the handbook
            </Link>
          </p>
        </footer>
      </article>
    </HandbookShell>
  );
}
