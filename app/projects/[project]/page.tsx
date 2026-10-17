import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LockedPreview } from "@/components/access/LockedPreview";
import { UpgradeCard } from "@/components/access/UpgradeCard";
import { CATALOGUE_PAGE } from "@/components/catalogue/layout";
import { AccessBadge } from "@/components/catalogue/AccessBadge";
import { ProjectPreview } from "@/components/catalogue/ProjectPreview";
import { Prerequisites, ProjectStart, StepList } from "@/components/catalogue/ProjectProgress";
import { checkAccess } from "@/lib/access/server";
import { getContent, getProject, getTrack } from "@/lib/content/loader";
import {
  conceptLabel,
  formatMinutes,
  plural,
  prerequisitesOf,
  projectStepCount,
  projectTaskCount,
  stepInfos,
} from "@/lib/content/queries";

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
  const track = getTrack(project.track);
  const description = project.pitch;
  const title = `${project.title}: a guided JavaScript project`;
  return {
    title: project.title,
    description,
    openGraph: {
      title: `${title} · Hoist`,
      description,
      type: "article",
      section: track?.title,
      tags: project.concepts.map(conceptLabel),
    },
    twitter: { card: "summary_large_image", title: `${title} · Hoist`, description },
  };
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { project: slug } = await params;
  const project = getProject(slug);
  if (!project) notFound();
  const content = getContent();
  const track = getTrack(project.track);
  // SPEC 5.17: a locked Pro project shows its metadata and step list, but neither the Start
  // button nor the live preview (which would ship the solution files to the browser).
  const { billing, allowed, user } = await checkAccess(project);
  const steps = stepInfos(project);
  const prerequisites = prerequisitesOf(content, project);

  return (
    <div className={CATALOGUE_PAGE}>
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link href="/projects" className="underline underline-offset-4 hover:text-foreground">
          Projects
        </Link>
        {track ? (
          <>
            {" / "}
            <Link
              href={`/tracks/${track.slug}`}
              className="underline underline-offset-4 hover:text-foreground"
            >
              Track {track.order}: {track.title}
            </Link>
          </>
        ) : null}
      </nav>

      <div className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          <div>
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <span data-testid="project-track">
                {track ? `Track ${track.order}: ${track.title}` : project.track}
              </span>
              <AccessBadge access={project.access} billing={billing} />
            </p>
            <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{project.title}</h1>
          </div>
          <dl className="grid grid-cols-3 gap-2 text-sm" data-testid="project-stats">
            <div className="rounded-card border border-border bg-surface p-3">
              <dt className="text-muted">Time</dt>
              <dd className="font-semibold">{formatMinutes(project.minutes)}</dd>
            </div>
            <div className="rounded-card border border-border bg-surface p-3">
              <dt className="text-muted">Steps</dt>
              <dd className="font-semibold">{projectStepCount(project)}</dd>
            </div>
            <div className="rounded-card border border-border bg-surface p-3">
              <dt className="text-muted">Tasks</dt>
              <dd className="font-semibold">{projectTaskCount(project)}</dd>
            </div>
          </dl>
          {project.concepts.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5" aria-label="Concepts you will practise">
              {project.concepts.map((c) => (
                <li
                  key={c}
                  className="rounded-pill border border-border bg-surface px-2 py-0.5 text-xs"
                >
                  {conceptLabel(c)}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-lg" data-testid="project-pitch">
            {project.pitch}
          </p>
          {allowed ? (
            <ProjectStart slug={project.slug} steps={steps} />
          ) : (
            <UpgradeCard
              kind="project"
              path={`/projects/${project.slug}`}
              user={user}
              headingLevel={2}
            />
          )}
        </div>
        <div className="min-w-0">
          {allowed ? (
            <ProjectPreview
              project={{
                slug: project.slug,
                title: project.title,
                mode: project.mode,
                entry: project.entry,
                helpers: project.helpers,
                fixtures: project.fixtures,
                seed: project.seed,
                fakeClock: project.fakeClock,
                storage: project.storage,
                solutionFiles: project.solutionFiles,
              }}
            />
          ) : (
            <LockedPreview title={project.title} stepCount={steps.length} />
          )}
        </div>
      </div>

      {/* "Before you start" comes first in the document (and on phones, where it would
          otherwise sit under every step); from `lg` it is the right-hand column. */}
      <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <aside aria-labelledby="prereq-heading" className="min-w-0 lg:col-start-2 lg:row-start-1">
          <h2 id="prereq-heading" className="text-xl font-bold">
            Before you start
          </h2>
          <p className="mt-1 mb-4 text-sm text-muted">
            These lessons teach what the project uses. They are recommended, not required.
          </p>
          <Prerequisites items={prerequisites} />
        </aside>
        <section aria-labelledby="steps-heading" className="min-w-0 lg:col-start-1 lg:row-start-1">
          <h2 id="steps-heading" className="text-xl font-bold">
            The steps
          </h2>
          <p className="mt-1 mb-4 text-sm text-muted">
            {plural(steps.length, "step")}, {plural(projectTaskCount(project), "task")}. Each task
            is checked as you go.
          </p>
          <StepList slug={project.slug} steps={steps} />
        </section>
      </div>
    </div>
  );
}
