import type { Metadata } from "next";
import { CATALOGUE_PAGE } from "@/components/catalogue/layout";
import { HandbookLearnCard } from "@/components/handbook/HandbookLearnCard";
import { LearnView } from "@/components/learn/LearnView";
import { StudioIntro } from "@/components/studio/StudioIntro";
import type { SkillMapTrack } from "@/components/learn/SkillMap";
import { getContent } from "@/lib/content/loader";
import { trackCounts, trackItems } from "@/lib/content/queries";

export const metadata: Metadata = {
  title: "Learn",
  description: "The skill map: every Hoist track in recommended order, with your progress on each.",
  openGraph: {
    title: "The skill map · Hoist",
    description: "Every Hoist track in recommended order, with your progress on each.",
  },
};

export default function Page() {
  const content = getContent();
  const tracks: SkillMapTrack[] = [...content.tracks]
    .sort((a, b) => a.order - b.order)
    .map((t) => ({
      slug: t.slug,
      title: t.title,
      order: t.order,
      summary: t.summary,
      counts: trackCounts(content, t),
      items: trackItems(content, t).map((i) => ({ kind: i.kind, id: i.id })),
    }));

  return (
    <div className={CATALOGUE_PAGE}>
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold sm:text-4xl">Skill map</h1>
        <p className="mt-3 text-lg text-muted">
          The tracks in the order we recommend. Nothing is locked: start at the beginning, or jump
          to whatever you want to learn next.
        </p>
        <StudioIntro />
        <div className="mt-8">
          <LearnView tracks={tracks} />
        </div>
        <HandbookLearnCard />
      </div>
    </div>
  );
}
