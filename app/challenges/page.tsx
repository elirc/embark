import type { Metadata } from "next";
import { CATALOGUE_PAGE } from "@/components/catalogue/layout";
import { markdownSummary } from "@/components/catalogue/summary";
import { ChallengeList } from "@/components/challenges/ChallengeList";
import { billingEnabled } from "@/lib/access/server";
import { sortChallenges, toSummary } from "@/lib/challenges/filters";
import { getChallenges, getTracks } from "@/lib/content/loader";

export const metadata: Metadata = {
  title: "Challenges",
  description:
    "Standalone JavaScript problems by track, concept and difficulty, plus a daily challenge.",
};

export default async function Page() {
  const billing = await billingEnabled();
  const tracks = new Map(getTracks().map((t) => [t.slug, t]));
  // The card blurb is the statement's first paragraph, readable as a sentence (no example table).
  const challenges = sortChallenges(
    getChallenges().map((c) => ({
      ...toSummary(c, tracks.get(c.track)),
      blurb: markdownSummary(c.statement, 200),
    })),
  );
  return (
    <div className={`${CATALOGUE_PAGE} space-y-6`}>
      <header className="max-w-prose space-y-2">
        <h1 className="text-3xl font-bold sm:text-4xl">Challenges</h1>
        <p className="text-muted">
          Small problems to practise on your own. Each one has examples, tests you can run as often
          as you like, and hidden tests that check the edge cases when you submit.
        </p>
      </header>
      <ChallengeList challenges={challenges} billing={billing} />
    </div>
  );
}
