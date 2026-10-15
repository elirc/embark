import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LockScreen } from "@/components/access/LockScreen";
import { ChallengeSolver } from "@/components/challenges/ChallengeSolver";
import { checkAccess } from "@/lib/access/server";
import { conceptLabel, DIFFICULTY_LABELS, plainText } from "@/lib/challenges/filters";
import { getChallenge, getChallenges, getTerm, getTrack } from "@/lib/content/loader";
import type { GlossaryTerm } from "@/lib/content/schemas";
import { createMdxRenderer } from "@/lib/mdx/render";

interface Params {
  id: string;
}

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return getChallenges().map((c) => ({ id: c.id }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { id } = await params;
  const challenge = getChallenge(id);
  if (!challenge)
    return { title: "Challenge not found", description: "This challenge does not exist." };
  const text = plainText(challenge.statement);
  const description = `${challenge.difficulty[0]!.toUpperCase()}${challenge.difficulty.slice(1)} JavaScript challenge: ${
    text.length > 140 ? `${text.slice(0, 139).trimEnd()}…` : text
  }`;
  return {
    title: `${challenge.title} (challenge)`,
    description,
    openGraph: { title: `${challenge.title} · Hoist`, description, type: "article" },
  };
}

/** Glossary terms linked from MDX (`/reference/<slug>` or `<Term slug>`). */
function linkedTerms(...texts: string[]): GlossaryTerm[] {
  const slugs = new Set<string>();
  for (const text of texts) {
    for (const m of text.matchAll(/\(\/reference\/([a-z0-9-]+)\)|slug="([a-z0-9-]+)"/g)) {
      slugs.add(m[1] ?? m[2]!);
    }
  }
  return [...slugs].map((s) => getTerm(s)).filter((t): t is GlossaryTerm => !!t);
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { id } = await params;
  const challenge = getChallenge(id);
  if (!challenge) notFound();
  const track = getTrack(challenge.track);

  // SPEC 5.17: a locked Pro challenge sends no statement, tests or solution to the browser.
  const access = await checkAccess(challenge);
  if (!access.allowed) {
    return (
      <LockScreen
        kind="challenge"
        title={challenge.title}
        details={[
          track ? `Track ${track.order}: ${track.title}` : challenge.track,
          DIFFICULTY_LABELS[challenge.difficulty],
          ...challenge.concepts.map(conceptLabel),
        ]}
        back={{ href: "/challenges", label: "All challenges" }}
        path={`/challenges/${challenge.id}`}
        user={access.user}
      />
    );
  }

  const mdx = await createMdxRenderer({
    glossary: linkedTerms(challenge.statement, challenge.explanation),
  });
  return (
    <ChallengeSolver
      challenge={challenge}
      statement={await mdx.render(challenge.statement)}
      explanation={await mdx.render(challenge.explanation)}
      track={{
        title: track?.title ?? challenge.track,
        href: `/challenges?track=${encodeURIComponent(challenge.track)}`,
      }}
    />
  );
}
