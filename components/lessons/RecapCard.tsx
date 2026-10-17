import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";

export interface RecapLink {
  href: string;
  title: string;
}

/** The end-of-lesson recap (SPEC 5.4): concepts, glossary terms, next lesson, matching project. */
export function RecapCard({
  complete,
  concepts,
  terms,
  next,
  project,
  track,
  xp,
}: {
  complete: boolean;
  concepts: { slug: string; title: string }[];
  terms: { slug: string; title: string }[];
  next: RecapLink | null;
  project: RecapLink | null;
  track: RecapLink;
  xp: number;
}) {
  return (
    <section
      aria-labelledby="recap-heading"
      className="space-y-6 rounded-card border border-border bg-surface p-5"
      data-testid="recap"
    >
      <div>
        <h3 id="recap-heading" className="text-2xl font-bold">
          {complete ? "Lesson complete" : "Recap"}
        </h3>
        {complete ? (
          <p className="mt-1 text-success-text" data-testid="lesson-complete">
            You finished every section and the quiz. {xp > 0 ? `${xp} XP from this lesson.` : ""}
          </p>
        ) : (
          <p className="mt-1 text-muted">
            Finish every section and the quiz to complete the lesson.
          </p>
        )}
      </div>
      <div>
        <h3 className="font-bold">Concepts you practised</h3>
        <ul className="mt-2 flex flex-wrap gap-2">
          {concepts.map((c) => (
            <li key={c.slug} className="rounded-pill border border-border px-3 py-1 text-sm">
              {c.title}
            </li>
          ))}
        </ul>
      </div>
      {terms.length > 0 ? (
        <div>
          <h3 className="font-bold">Terms to remember</h3>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {terms.map((t) => (
              <li key={t.slug}>
                <Link
                  href={`/reference/${t.slug}`}
                  className="text-accent-text underline underline-offset-2"
                >
                  {t.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-3">
        {next ? (
          <Link href={next.href} className={buttonClasses("primary")} data-testid="next-lesson">
            Next lesson: {next.title}
          </Link>
        ) : null}
        {project ? (
          <Link
            href={project.href}
            className={buttonClasses(next ? "secondary" : "primary")}
            data-testid="matching-project"
          >
            Build the project: {project.title}
          </Link>
        ) : null}
        <Link href={track.href} className={buttonClasses("ghost")}>
          Back to {track.title}
        </Link>
      </div>
    </section>
  );
}
