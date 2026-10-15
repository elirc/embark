import type { Metadata } from "next";
import { StudioHub } from "@/components/studio/StudioHub";
import { STUDIO_TABS, type StudioTab } from "@/lib/studio/navigation";
import { STUDIO_MODES } from "@/lib/studio/modes";
import { STUDIO_CONCEPTS, STUDIO_TRACKS } from "@/content/studio";
import { PRACTICE_COUNT, PRACTICE_FAMILIES } from "@/lib/practice/metadata";
import { getContent } from "@/lib/content/loader";

export const metadata: Metadata = {
  title: "Learning Studio",
  description: `Explore JavaScript through ${STUDIO_MODES.length} teaching modes, learning paths, spaced review, collections, and a learning notebook.`,
};

export default async function StudioPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const content = getContent();
  const initialTab = STUDIO_TABS.includes(tab as StudioTab) ? (tab as StudioTab) : "library";
  const concepts = STUDIO_CONCEPTS.map(({ id, title, track, level, summary, tags }) => ({
    id,
    title,
    track,
    level,
    summary,
    tags,
  }));
  return (
    <StudioHub
      concepts={concepts}
      tracks={STUDIO_TRACKS}
      initialTab={initialTab}
      practice={{ families: PRACTICE_FAMILIES.length, variants: PRACTICE_COUNT }}
      curriculum={{
        lessons: content.lessons.length,
        projects: content.projects.length,
        challenges: content.challenges.length,
      }}
    />
  );
}
