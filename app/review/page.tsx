import type { Metadata } from "next";
import { ReviewSession, type ReviewCardContent } from "@/components/review/ReviewSession";
import { getContent, getTerm } from "@/lib/content/loader";
import type { GlossaryTerm } from "@/lib/content/schemas";
import { createMdxRenderer } from "@/lib/mdx/render";

export const metadata: Metadata = {
  title: "Review",
  description: "A short spaced-review session of questions from lessons you have finished.",
};

/** `?today=YYYY-MM-DD` works in development and on dev-harness builds only. */
const ALLOW_TODAY_OVERRIDE =
  process.env.NODE_ENV !== "production" || process.env.HOIST_DEV_HARNESS === "1";

function linkedTerms(texts: string[]): GlossaryTerm[] {
  const slugs = new Set<string>();
  for (const text of texts) {
    for (const m of text.matchAll(/\(\/reference\/([a-z0-9-]+)\)|slug="([a-z0-9-]+)"/g)) {
      slugs.add(m[1] ?? m[2]!);
    }
  }
  return [...slugs].map((s) => getTerm(s)).filter((t): t is GlossaryTerm => !!t);
}

/**
 * Every card any lesson can add (quiz questions and predict exercises), rendered on the server;
 * the client picks the due ones from the learner's deck.
 */
export default async function Page() {
  const { lessons } = getContent();
  const prompts = lessons.flatMap((l) => [
    ...l.quiz.map((q) => q.prompt),
    ...l.sections.flatMap((s) =>
      s.kind === "exercise" && s.exercise.type === "predict" ? [s.exercise.prompt] : [],
    ),
  ]);
  const mdx = await createMdxRenderer({ glossary: linkedTerms(prompts) });

  const cards: Record<string, ReviewCardContent> = {};
  const lessonLinks: Record<string, { title: string; href: string }> = {};
  for (const lesson of lessons) {
    const lessonId = `${lesson.track}/${lesson.slug}`;
    lessonLinks[lessonId] = { title: lesson.title, href: `/lessons/${lessonId}` };
    for (const question of lesson.quiz) {
      cards[`${lessonId}/${question.id}`] = {
        kind: "quiz",
        lessonId,
        question,
        prompt: await mdx.render(question.prompt),
      };
    }
    for (const section of lesson.sections) {
      if (section.kind !== "exercise" || section.exercise.type !== "predict") continue;
      cards[`${lessonId}/${section.exercise.id}`] = {
        kind: "predict",
        lessonId,
        exercise: section.exercise,
        prompt: await mdx.render(section.exercise.prompt),
      };
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:py-12">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold sm:text-4xl">Review</h1>
        <p className="text-muted">
          A few questions from lessons you have finished, spaced out so they stick. Up to 15 cards a
          session; each right answer moves a card to a longer wait.
        </p>
      </header>
      <ReviewSession
        cards={cards}
        lessons={lessonLinks}
        allowTodayOverride={ALLOW_TODAY_OVERRIDE}
      />
    </div>
  );
}
