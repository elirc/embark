import type { Metadata } from "next";
import Link from "next/link";
import { SessionRunner } from "@/components/studio/SessionRunner";
import { STUDIO_CONCEPTS } from "@/content/studio";
import { parsePlan } from "@/lib/studio/planner";

export const metadata: Metadata = {
  title: "Studio study session",
  description: "A personal JavaScript study queue with varied teaching modes and a focus timer.",
};

export default async function SessionPage({
  searchParams,
}: {
  searchParams: Promise<{ items?: string }>;
}) {
  const { items } = await searchParams;
  const plan = parsePlan(
    typeof items === "string" ? items : undefined,
    new Set(STUDIO_CONCEPTS.map((concept) => concept.id)),
  );
  if (!plan.length)
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <h1 className="text-3xl font-bold">Build a session first</h1>
        <p className="mt-4 text-muted">
          Choose a topic, teaching mode, and session size. Your plan will be ready to work through
          here.
        </p>
        <Link
          href="/studio?tab=planner"
          className="mt-6 inline-block rounded-control bg-accent px-5 py-3 font-medium text-on-accent"
        >
          Open study planner →
        </Link>
      </div>
    );
  const entries = plan.map((item) => ({
    concept: STUDIO_CONCEPTS.find((concept) => concept.id === item.conceptId)!,
    modeId: item.modeId,
  }));
  return <SessionRunner key={items} entries={entries} />;
}
