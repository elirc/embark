import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATALOGUE_PAGE } from "@/components/catalogue/layout";
import { markdownSummary } from "@/components/catalogue/summary";
import { PrintButton } from "@/components/reference/PrintButton";
import { TermExample } from "@/components/reference/TermExample";
import {
  getCheatSheet,
  getCheatSheets,
  getGlossary,
  getLesson,
  getTerm,
  getTrack,
} from "@/lib/content/loader";
import type { CheatSheet, GlossaryTerm } from "@/lib/content/schemas";
import { createMdxRenderer } from "@/lib/mdx/render";

interface Params {
  term: string;
}

export const dynamicParams = false;

/** Every glossary term and every cheat sheet (terms win if a slug were ever shared). */
export function generateStaticParams(): Params[] {
  const slugs = new Set([
    ...getGlossary().map((t) => t.slug),
    ...getCheatSheets().map((s) => s.slug),
  ]);
  return [...slugs].map((term) => ({ term }));
}

function resolve(slug: string): { term: GlossaryTerm } | { sheet: CheatSheet } | null {
  const term = getTerm(slug);
  if (term) return { term };
  const sheet = getCheatSheet(slug);
  return sheet ? { sheet } : null;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { term: slug } = await params;
  const found = resolve(slug);
  if (!found) return { title: "Not found", description: "This reference page does not exist." };
  if ("term" in found) {
    const description = markdownSummary(found.term.definition, 155);
    return {
      title: `${found.term.title} (glossary)`,
      description,
      openGraph: { title: `${found.term.title} · Hoist glossary`, description, type: "article" },
    };
  }
  const track = getTrack(found.sheet.track);
  const description = `Everything the ${track?.title ?? found.sheet.track} track teaches, on one printable page.`;
  return { title: found.sheet.title, description };
}

/** Glossary terms linked from MDX (`/reference/<slug>` or `<Term slug>`). */
function linkedTerms(...texts: string[]): GlossaryTerm[] {
  const slugs = new Set<string>();
  for (const text of texts) {
    for (const m of text.matchAll(/\(\/reference\/([a-z0-9-]+)\)|slug="([a-z0-9-]+)"/g)) {
      slugs.add(m[1] ?? m[2]!);
    }
  }
  return [...slugs].map((s) => getTerm(s)).filter((t): t is GlossaryTerm => !!t);
}

/** Terms taught in the same lessons, most shared lessons first (at most six). */
function relatedTerms(term: GlossaryTerm): GlossaryTerm[] {
  const lessons = new Set(term.lessons);
  return getGlossary()
    .filter((t) => t.slug !== term.slug)
    .map((t) => ({ t, shared: t.lessons.filter((l) => lessons.has(l)).length }))
    .filter((x) => x.shared > 0)
    .sort((a, b) => b.shared - a.shared || a.t.title.localeCompare(b.t.title))
    .slice(0, 6)
    .map((x) => x.t);
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { term: slug } = await params;
  const found = resolve(slug);
  if (!found) notFound();
  return "term" in found ? <TermPage term={found.term} /> : <SheetPage sheet={found.sheet} />;
}

async function TermPage({ term }: { term: GlossaryTerm }) {
  const mdx = await createMdxRenderer({ glossary: linkedTerms(term.definition, ...term.mistakes) });
  const definition = await mdx.render(term.definition);
  const mistakes = [];
  for (const m of term.mistakes) mistakes.push(await mdx.render(m));
  const lessons = term.lessons.flatMap((ref) => {
    const [track, lesson] = ref.split("/") as [string, string];
    const found = getLesson(track, lesson);
    return found
      ? [
          {
            href: `/lessons/${track}/${lesson}`,
            title: found.title,
            track: getTrack(track)?.title ?? track,
          },
        ]
      : [];
  });
  const related = relatedTerms(term);

  return (
    <div className={CATALOGUE_PAGE}>
      <article className="max-w-3xl space-y-8" data-testid="term-page">
        <header className="space-y-2">
          <nav aria-label="Breadcrumb" className="text-sm text-muted">
            <Link href="/reference" className="underline underline-offset-2">
              Reference
            </Link>
            <span aria-hidden> / </span>
            <span>Glossary</span>
          </nav>
          <h1 className="text-3xl font-bold sm:text-4xl">{term.title}</h1>
          <div className="text-lg [&_p]:my-2" data-testid="term-definition">
            {definition}
          </div>
        </header>

        <section aria-labelledby="example-heading" className="space-y-3">
          <h2 id="example-heading" className="text-xl font-bold">
            Try it
          </h2>
          <p className="text-sm text-muted">Run the example, change it, and run it again.</p>
          <TermExample example={term.example} title={term.title} />
        </section>

        <section aria-labelledby="mistakes-heading" className="space-y-3">
          <h2 id="mistakes-heading" className="text-xl font-bold">
            Common mistakes
          </h2>
          <ul className="list-disc space-y-2 pl-6 [&_p]:my-0">
            {mistakes.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </section>

        {lessons.length > 0 ? (
          <section aria-labelledby="lessons-heading" className="space-y-3">
            <h2 id="lessons-heading" className="text-xl font-bold">
              Lessons that teach it
            </h2>
            <ul className="space-y-1" data-testid="term-lessons">
              {lessons.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="font-medium underline underline-offset-2">
                    {l.title}
                  </Link>{" "}
                  <span className="text-sm text-muted">· {l.track}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {related.length > 0 ? (
          <section aria-labelledby="related-heading" className="space-y-3">
            <h2 id="related-heading" className="text-xl font-bold">
              Related terms
            </h2>
            <ul className="flex flex-wrap gap-2">
              {related.map((t) => (
                <li key={t.slug}>
                  <Link
                    href={`/reference/${t.slug}`}
                    className="inline-flex h-9 items-center rounded-pill border border-border px-3 text-sm hover:border-accent"
                  >
                    {t.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </article>
    </div>
  );
}

async function SheetPage({ sheet }: { sheet: CheatSheet }) {
  const mdx = await createMdxRenderer({ glossary: linkedTerms(sheet.body) });
  const body = await mdx.render(sheet.body);
  const track = getTrack(sheet.track);
  return (
    <div className={`${CATALOGUE_PAGE} print:p-0`}>
      <article className="max-w-4xl space-y-6" data-print-root data-testid="cheatsheet-page">
        <header className="space-y-2">
          <nav aria-label="Breadcrumb" className="text-sm text-muted" data-print-hide>
            <Link href="/reference" className="underline underline-offset-2">
              Reference
            </Link>
            <span aria-hidden> / </span>
            <span>Cheat sheets</span>
          </nav>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h1 className="text-3xl font-bold sm:text-4xl">{sheet.title}</h1>
            <PrintButton />
          </div>
          {track ? (
            <p className="text-muted">
              Track:{" "}
              <Link href={`/tracks/${track.slug}`} className="underline underline-offset-2">
                {track.title}
              </Link>
            </p>
          ) : null}
        </header>
        <div
          className="cheatsheet max-w-none [&_h2]:mt-8 [&_h2]:border-b [&_h2]:border-border [&_h2]:pb-1 [&_h2]:text-2xl [&_h2]:font-bold [&_td_code]:whitespace-nowrap"
          data-testid="cheatsheet-body"
        >
          {body}
        </div>
      </article>
    </div>
  );
}
