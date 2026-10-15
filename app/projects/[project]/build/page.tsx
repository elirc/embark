import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { LockScreen } from "@/components/access/LockScreen";
import { ProjectWorkspace, type WorkspaceProject } from "@/components/workspace/ProjectWorkspace";
import { checkAccess } from "@/lib/access/server";
import { getContent, getProject, getTerm, getTrack } from "@/lib/content/loader";
import { formatMinutes, plural, projectStepCount, projectTaskCount } from "@/lib/content/queries";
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

  // SPEC 5.17: a locked Pro project sends no steps, starter or solution files to the browser.
  const access = await checkAccess(project);
  if (!access.allowed) {
    return (
      <LockScreen
        kind="project"
        title={project.title}
        summary={project.pitch}
        details={[
          track ? `Track ${track.order}: ${track.title}` : project.track,
          formatMinutes(project.minutes),
          plural(projectStepCount(project), "step"),
          plural(projectTaskCount(project), "task"),
        ]}
        back={{ href: `/projects/${project.slug}`, label: `Back to ${project.title}` }}
        path={`/projects/${project.slug}/build`}
        user={access.user}
      />
    );
  }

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
