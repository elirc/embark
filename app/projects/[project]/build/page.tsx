import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { ProjectWorkspace, type WorkspaceProject } from "@/components/workspace/ProjectWorkspace";
import { getContent, getProject, getTerm, getTrack } from "@/lib/content/loader";
import type { GlossaryTerm } from "@/lib/content/schemas";
import { createMdxRenderer } from "@/lib/mdx/render";

interface Params {
  project: string;
}

export function generateStaticParams(): Params[] {
  return getContent().projects.map((p) => ({ project: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { project: slug } = await params;
  const project = getProject(slug);
  if (!project) return { title: "Project not found", description: "This project does not exist." };
  return {
    title: `Build: ${project.title}`,
    description: project.pitch,
    openGraph: { title: `Build ${project.title} · Hoist`, description: project.pitch },
  };
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { project: slug } = await params;
  const project = getProject(slug);
  if (!project) notFound();
  const track = getTrack(project.track);

  // Glossary terms linked from the steps get a definition on hover and focus.
  const linked = new Set<string>();
  for (const step of project.steps) {
    for (const m of step.body.matchAll(/\(\/reference\/([a-z0-9-]+)\)|slug="([a-z0-9-]+)"/g)) {
      linked.add(m[1] ?? m[2]!);
    }
  }
  const glossary = [...linked].map((s) => getTerm(s)).filter((t): t is GlossaryTerm => !!t);
  const mdx = await createMdxRenderer({ glossary });
  const stepBodies = [];
  for (const step of project.steps) {
    stepBodies.push(<Fragment key={step.id}>{await mdx.render(step.body)}</Fragment>);
  }

  const { pitch: _pitch, ...rest } = project;
  const data: WorkspaceProject = {
    ...rest,
    steps: project.steps.map(({ body: _body, ...step }) => step),
  };

  return (
    <ProjectWorkspace
      project={data}
      stepBodies={stepBodies}
      track={{ href: `/tracks/${project.track}`, title: track?.title ?? "the track" }}
    />
  );
}
