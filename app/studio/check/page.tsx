import type { Metadata } from "next";
import { STUDIO_CONCEPTS, STUDIO_TRACKS } from "@/content/studio";
import { KnowledgeCheck, type CheckConcept } from "@/components/studio/KnowledgeCheck";

export const metadata: Metadata = {
  title: "Knowledge check",
  description:
    "Sample JavaScript concepts, compare confidence with checked answers, and build a follow-up study session.",
};

export default function KnowledgeCheckPage() {
  // Every concept ships in this page's payload, so send only what a check uses.
  const questions: CheckConcept[] = STUDIO_CONCEPTS.map(
    ({ id, title, track, level, question }) => ({
      id,
      title,
      track,
      level,
      question,
    }),
  );
  return <KnowledgeCheck concepts={questions} tracks={STUDIO_TRACKS} />;
}
