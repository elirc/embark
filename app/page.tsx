import type { Metadata } from "next";
import { toCardData } from "@/components/catalogue/ProjectCard";
import {
  FeaturedProjects,
  FinalCta,
  HowItWorks,
  TrackList,
  type TrackSummary,
} from "@/components/landing/Sections";
import { StaticDrawing } from "@/components/landing/StaticDrawing";
import { TryIt } from "@/components/landing/TryIt";
import VisualizerDemo from "@/components/landing/VisualizerDemo";
import { StudioIntro } from "@/components/studio/StudioIntro";
import { billingEnabled } from "@/lib/access/server";
import { getContent } from "@/lib/content/loader";
import { featuredProjects, firstProject, trackCounts } from "@/lib/content/queries";
import { StaticCodeEditor } from "@/lib/editor/StaticCodeEditor";
import { starterPicture } from "@/lib/landing/starter-drawing";
import { TUTORIAL_STARTER } from "@/lib/landing/tutorial";

export const metadata: Metadata = {
  title: { absolute: "Hoist: learn JavaScript by building" },
  description:
    "Write real JavaScript in your browser within seconds. Build visible things one small, checked task at a time. No account needed.",
  openGraph: {
    title: "Hoist: learn JavaScript by building",
    description:
      "Write real JavaScript in your browser within seconds. Build visible things one small, checked task at a time.",
    type: "website",
  },
};

function SectionHeading({ id, title, lead }: { id: string; title: string; lead?: string }) {
  return (
    <div className="mb-5">
      <h2 id={id} className="text-2xl font-bold">
        {title}
      </h2>
      {lead ? <p className="mt-1 text-muted">{lead}</p> : null}
    </div>
  );
}

export default async function HomePage() {
  const content = getContent();
  const billing = await billingEnabled();
  const tracks: TrackSummary[] = [...content.tracks]
    .sort((a, b) => a.order - b.order)
    .map((t) => ({
      slug: t.slug,
      title: t.title,
      order: t.order,
      summary: t.summary,
      counts: trackCounts(content, t),
    }));
  const trackOf = (slug: string) => content.tracks.find((t) => t.slug === slug);
  const featured = featuredProjects(content, 3).map((p) => toCardData(p, trackOf(p.track)));
  const first = firstProject(content);
  // Milestone 12 (performance round 2): the tutorial's first paint, rendered here so neither
  // CodeMirror nor the runner is needed to show it (components/landing/TryIt.tsx).
  const picture = starterPicture();

  return (
    <div className="mx-auto max-w-6xl px-4">
      <section aria-labelledby="hero-heading" className="pt-8 pb-12 sm:pt-12">
        <div className="max-w-3xl">
          <h1 id="hero-heading" className="text-3xl font-bold sm:text-4xl">
            Learn JavaScript by building things you can see
          </h1>
          <p className="mt-3 text-lg text-muted">
            Write real code in your browser, watch it draw, and get a specific nudge at every small
            step. No account, no setup: start typing below.
          </p>
        </div>
        <div className="mt-6">
          <TryIt
            project={first ? { href: `/projects/${first.slug}`, title: first.title } : null}
            staticEditor={
              <StaticCodeEditor
                code={TUTORIAL_STARTER}
                label="Code editor, main.js"
                height="17rem"
                noteId="landing-editor-note"
              />
            }
            staticDrawing={{
              content: <StaticDrawing picture={picture} />,
              description: picture.description,
            }}
          />
        </div>
      </section>

      <StudioIntro />
      <section aria-labelledby="how-heading" className="py-10">
        <SectionHeading id="how-heading" title="How it works" />
        <HowItWorks />
      </section>

      <section aria-labelledby="tracks-heading" className="py-10">
        <SectionHeading
          id="tracks-heading"
          title="The tracks"
          lead="From your first line of code to algorithms, in order. Nothing is locked: jump in anywhere."
        />
        <TrackList tracks={tracks} />
      </section>

      <section aria-labelledby="projects-heading" className="py-10">
        <SectionHeading
          id="projects-heading"
          title="Build real projects"
          lead="Guided projects break a finished program into small, checked steps."
        />
        <FeaturedProjects projects={featured} billing={billing} />
      </section>

      <section aria-labelledby="visualizer-heading" className="py-10">
        <SectionHeading
          id="visualizer-heading"
          title="See how your code runs"
          lead="The visualizer replays a program step by step, so the rules of JavaScript stop being a mystery."
        />
        <VisualizerDemo />
      </section>

      <section aria-label="Get started" className="py-12">
        <FinalCta />
      </section>
    </div>
  );
}
