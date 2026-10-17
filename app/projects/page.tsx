import type { Metadata } from "next";
import { CATALOGUE_PAGE } from "@/components/catalogue/layout";
import { ProjectCatalogue } from "@/components/catalogue/ProjectCatalogue";
import { toCardData } from "@/components/catalogue/ProjectCard";
import { billingEnabled } from "@/lib/access/server";
import { getContent } from "@/lib/content/loader";
import { orderedProjects, projectConcepts } from "@/lib/content/queries";

export const metadata: Metadata = {
  title: "Projects",
  description:
    "Guided JavaScript projects that build something you can see, one checked task at a time.",
  openGraph: {
    title: "Projects · Hoist",
    description:
      "Guided JavaScript projects that build something you can see, one checked task at a time.",
  },
};

export default async function Page() {
  const billing = await billingEnabled();
  const content = getContent();
  const projects = orderedProjects(content);
  const trackOf = (slug: string) => content.tracks.find((t) => t.slug === slug);
  const cards = projects.map((p) => toCardData(p, trackOf(p.track)));
  const tracks = [...content.tracks]
    .sort((a, b) => a.order - b.order)
    .filter((t) => projects.some((p) => p.track === t.slug))
    .map((t) => ({ slug: t.slug, title: t.title, order: t.order }));

  return (
    <div className={CATALOGUE_PAGE}>
      <h1 className="text-3xl font-bold sm:text-4xl">Projects</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">
        Each project builds one finished program in small steps, and every task changes something
        you can see. Pick one that matches what you have learned so far.
      </p>
      <div className="mt-8">
        <ProjectCatalogue
          projects={cards}
          tracks={tracks}
          concepts={projectConcepts(projects)}
          billing={billing}
        />
      </div>
    </div>
  );
}
