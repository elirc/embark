import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATALOGUE_PAGE } from "@/components/catalogue/layout";
import { TrackContinue, TrackItemsList } from "@/components/tracks/TrackContents";
import { billingEnabled } from "@/lib/access/server";
import { getContent, getTrack, getTracks } from "@/lib/content/loader";
import {
  challengeItem,
  formatMinutes,
  plural,
  trackChallenges,
  trackCounts,
  trackPath,
} from "@/lib/content/queries";

interface Params {
  track: string;
}

export function generateStaticParams(): Params[] {
  return getTracks().map((t) => ({ track: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { track: slug } = await params;
  const track = getTrack(slug);
  if (!track) return { title: "Track not found", description: "This track does not exist." };
  return {
    title: track.title,
    description: track.summary,
    openGraph: { title: `${track.title} · Hoist`, description: track.summary },
  };
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { track: slug } = await params;
  const track = getTrack(slug);
  if (!track) notFound();
  const content = getContent();
  const path = trackPath(content, track);
  const challenges = trackChallenges(content, track).map(challengeItem);
  const counts = trackCounts(content, track);
  const billing = await billingEnabled();

  return (
    <div className={CATALOGUE_PAGE}>
      <div className="max-w-3xl">
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <Link href="/learn" className="underline underline-offset-4 hover:text-foreground">
            Skill map
          </Link>{" "}
          / Track {track.order}
        </nav>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{track.title}</h1>
        <p className="mt-3 text-lg">{track.summary}</p>
        <p className="mt-2 text-sm text-muted" data-testid="track-counts">
          {plural(counts.lessons, "lesson")} · {plural(counts.projects, "project")} ·{" "}
          {plural(counts.challenges, "challenge")} · about {formatMinutes(counts.minutes)}
        </p>

        <div className="mt-6">
          <TrackContinue title={track.title} items={[...path, ...challenges]} />
        </div>

        <section aria-labelledby="outcomes-heading" className="mt-10">
          <h2 id="outcomes-heading" className="text-xl font-bold">
            By the end you will be able to
          </h2>
          <ul className="mt-3 list-disc space-y-1 pl-6">
            {track.outcomes.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ul>
        </section>

        <div className="mt-10">
          <TrackItemsList path={path} challenges={challenges} billing={billing} />
        </div>
      </div>
    </div>
  );
}
