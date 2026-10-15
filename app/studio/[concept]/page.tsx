import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConceptPlayer } from "@/components/studio/ConceptPlayer";
import { STUDIO_CONCEPTS, getStudioConcept } from "@/content/studio";
import { isStudioMode } from "@/lib/studio/modes";

interface Props {
  params: Promise<{ concept: string }>;
  searchParams: Promise<{ mode?: string | string[] }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const concept = getStudioConcept((await params).concept);
  return {
    title: concept ? `${concept.title} · Learning studio` : "Concept not found",
    description: concept?.summary,
  };
}

export default async function StudioConceptPage({ params, searchParams }: Props) {
  const [{ concept: id }, query] = await Promise.all([params, searchParams]);
  const concept = getStudioConcept(id);
  if (!concept) notFound();
  const next = STUDIO_CONCEPTS[STUDIO_CONCEPTS.findIndex((item) => item.id === id) + 1];
  return (
    <ConceptPlayer
      concept={concept}
      initialMode={isStudioMode(query.mode) ? query.mode : "walkthrough"}
      nextConcept={next ? { id: next.id, title: next.title } : undefined}
    />
  );
}
