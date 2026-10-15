import type { Metadata } from "next";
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
  const challenges = sortChallenges(getChallenges().map((c) => toSummary(c, tracks.get(c.track))));
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:py-12">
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
