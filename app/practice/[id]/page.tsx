import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PracticeWorkbench } from "@/components/practice/PracticeWorkbench";
import { getPracticeChallenge } from "@/lib/practice/catalog";
import { VARIANTS_PER_FAMILY } from "@/lib/practice/metadata";
import { nextPracticeId, previousPracticeId } from "@/lib/practice/selection";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const challenge = getPracticeChallenge((await params).id);
  return {
    title: challenge ? `${challenge.title} | Hoist practice` : "Practice not found | Hoist",
    description: challenge?.statement,
  };
}

/**
 * Generated on demand: do not prerender the entire variant bank at build time. Neighbouring
 * variant IDs are computed here so the 300-family metadata never ships to the browser.
 */
export default async function PracticeVariantPage({ params }: Props) {
  const challenge = getPracticeChallenge((await params).id);
  if (!challenge) notFound();
  return (
    <PracticeWorkbench
      key={challenge.id}
      challengeJson={JSON.stringify(challenge)}
      variantCount={VARIANTS_PER_FAMILY}
      nextId={nextPracticeId(challenge.id)!}
      previousId={previousPracticeId(challenge.id)!}
    />
  );
}
