"use server";

/**
 * Review card content on demand (milestone 12, SSR size). The review page used to render every
 * card any lesson can add (about 550 quiz prompts and predict exercises with the full
 * curriculum) into its HTML and RSC payload; now the client asks for the due cards only.
 *
 * A server function may return React elements, so prompts are still MDX rendered on the server
 * with the same glossary tooltips as the lesson player.
 *
 * Entitlement (SPEC 5.17, DECISIONS M11/M12): while billing is on, cards from Pro lessons are
 * returned only to a signed-in Pro learner (lib/access/entitlement.ts), so a Pro lesson's quiz
 * and predict prompts never reach a browser that could not open the lesson itself. The session
 * is looked up only when a requested card belongs to a Pro lesson and billing is on.
 */
import type { ReviewCardContent } from "@/components/review/ReviewSession";
import { canAccess } from "@/lib/access/entitlement";
import { billingEnabled, currentUser } from "@/lib/access/server";
import { getContent, getTerm } from "@/lib/content/loader";
import type { GlossaryTerm, Lesson } from "@/lib/content/schemas";
import { createMdxRenderer } from "@/lib/mdx/render";

/**
 * Most cards one request may ask for (a session is 15; the client asks for a few spares). Not
 * exported: a "use server" module may only export async functions.
 */
const MAX_CARDS_PER_REQUEST = 60;

const CARD_ID = /^[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+$/;

function linkedTerms(texts: string[]): GlossaryTerm[] {
  const slugs = new Set<string>();
  for (const text of texts) {
    for (const m of text.matchAll(/\(\/reference\/([a-z0-9-]+)\)|slug="([a-z0-9-]+)"/g)) {
      slugs.add(m[1] ?? m[2]!);
    }
  }
  return [...slugs].map((s) => getTerm(s)).filter((t): t is GlossaryTerm => !!t);
}

function findCard(lesson: Lesson, itemId: string) {
  const question = lesson.quiz.find((q) => q.id === itemId);
  if (question) return { kind: "quiz" as const, question };
  for (const section of lesson.sections) {
    if (section.kind !== "exercise" || section.exercise.type !== "predict") continue;
    if (section.exercise.id === itemId)
      return { kind: "predict" as const, exercise: section.exercise };
  }
  return null;
}

/**
 * The content of the cards named by `cardIds` (`<track>/<lesson>/<item>`), rendered. Ids that
 * do not match a lesson, question or predict exercise are left out (the lesson may have been
 * rewritten), and so are Pro lessons' cards the learner may not open while billing is on (they
 * stay in the deck, unseen, and come back after an upgrade); malformed ids and oversized
 * requests are refused.
 */
export async function loadReviewCards(
  cardIds: string[],
): Promise<Record<string, ReviewCardContent>> {
  if (!Array.isArray(cardIds) || cardIds.length > MAX_CARDS_PER_REQUEST) {
    throw new Error(`loadReviewCards: expected up to ${MAX_CARDS_PER_REQUEST} card ids`);
  }
  const ids = [...new Set(cardIds.filter((id) => typeof id === "string" && CARD_ID.test(id)))];
  const { lessons } = getContent();
  const byId = new Map(lessons.map((l) => [`${l.track}/${l.slug}`, l]));

  const found: {
    cardId: string;
    lessonId: string;
    card: NonNullable<ReturnType<typeof findCard>>;
    access: Lesson["access"];
  }[] = [];
  for (const cardId of ids) {
    const [track, slug, item] = cardId.split("/") as [string, string, string];
    const lessonId = `${track}/${slug}`;
    const lesson = byId.get(lessonId);
    const card = lesson && findCard(lesson, item);
    if (card) found.push({ cardId, lessonId, card, access: lesson.access });
  }

  let allowed = found;
  if (found.some((f) => f.access === "pro") && (await billingEnabled())) {
    const user = await currentUser();
    allowed = found.filter((f) => canAccess({ access: f.access }, user, true));
  }

  const prompts = allowed.map(({ card }) =>
    card.kind === "quiz" ? card.question.prompt : card.exercise.prompt,
  );
  const mdx = await createMdxRenderer({ glossary: linkedTerms(prompts) });

  const cards: Record<string, ReviewCardContent> = {};
  for (const { cardId, lessonId, card } of allowed) {
    cards[cardId] =
      card.kind === "quiz"
        ? {
            kind: "quiz",
            lessonId,
            question: card.question,
            prompt: await mdx.render(card.question.prompt),
          }
        : {
            kind: "predict",
            lessonId,
            exercise: card.exercise,
            prompt: await mdx.render(card.exercise.prompt),
          };
  }
  return cards;
}
