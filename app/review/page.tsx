import type { Metadata } from "next";
import { ReviewSession } from "@/components/review/ReviewSession";
import { getContent } from "@/lib/content/loader";
import { loadReviewCards } from "./actions";

export const metadata: Metadata = {
  title: "Review",
  description: "A short spaced-review session of questions from lessons you have finished.",
};

/** `?today=YYYY-MM-DD` works in development and on dev-harness builds only. */
const ALLOW_TODAY_OVERRIDE =
  process.env.NODE_ENV !== "production" || process.env.HOIST_DEV_HARNESS === "1";

/**
 * The page renders only lesson metadata (titles and links); the client reads the learner's deck
 * from IndexedDB and fetches the due cards' content through `loadReviewCards` (milestone 12:
 * the page no longer ships every possible card).
 */
export default function Page() {
  const lessonLinks: Record<string, { title: string; href: string }> = {};
  for (const lesson of getContent().lessons) {
    const lessonId = `${lesson.track}/${lesson.slug}`;
    lessonLinks[lessonId] = { title: lesson.title, href: `/lessons/${lessonId}` };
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
        loadCards={loadReviewCards}
        lessons={lessonLinks}
        allowTodayOverride={ALLOW_TODAY_OVERRIDE}
      />
    </div>
  );
}
