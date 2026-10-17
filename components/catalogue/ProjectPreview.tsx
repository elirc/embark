"use client";

/**
 * The project overview's animated preview (SPEC 5.5): the finished result, run live from the
 * project's solution files in the sandbox. Read-only (no editor). The pen animates unless the
 * learner prefers reduced motion; Replay draws it again. Runs once the preview scrolls near the
 * viewport, so the page's text is never held up by it.
 */
import { useEffect, useRef } from "react";
import { ConsolePanel } from "@/components/workspace/ConsolePanel";
import { Preview } from "@/components/workspace/Preview";
import { Button } from "@/components/ui/Button";
import { projectRequest } from "@/lib/checker/request";
import type { Files, Project } from "@/lib/content/schemas";
import { useReducedMotion } from "@/lib/settings/use-settings";
import { usePreviewRunner } from "@/lib/workspace/use-runner";

export type PreviewProject = Pick<
  Project,
  "slug" | "title" | "mode" | "entry" | "helpers" | "fixtures" | "seed" | "fakeClock"
> &
  Partial<Pick<Project, "storage">> & { solutionFiles: Files };

export function ProjectPreview({ project }: { project: PreviewProject }) {
  const reduced = useReducedMotion();
  const runner = usePreviewRunner(project.mode);
  const host = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const dom = project.mode === "dom";

  useEffect(() => {
    const el = host.current;
    if (!el || started.current) return;
    const start = () => {
      if (started.current) return;
      started.current = true;
      void runner.run({
        ...projectRequest(project, project.solutionFiles),
        animate: !reduced,
        storageKey: `preview:${project.slug}`,
      });
    };
    if (typeof IntersectionObserver === "undefined") {
      start();
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          start();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [project, reduced, runner]);

  const replay = () => {
    if (project.mode === "canvas" && !reduced) runner.replay();
    else
      void runner.run({
        ...projectRequest(project, project.solutionFiles),
        animate: !reduced,
        storageKey: `preview:${project.slug}`,
      });
  };

  return (
    <section
      ref={host}
      aria-label={`Preview of the finished ${project.title}`}
      className="space-y-2"
      data-testid="project-preview"
      data-status={runner.state.status}
    >
      {project.mode !== "console" ? (
        <Preview
          runner={runner}
          mode={project.mode}
          emptyText="Loading the preview…"
          // A page (dom mode) is taller than the 400 x 400 canvas stage: give it room, and it
          // scrolls inside the frame for the rest.
          size={dom ? "fill" : "square"}
          className={dom ? "h-[28rem] w-full sm:h-[36rem]" : "mx-auto w-full max-w-md"}
        />
      ) : null}
      {project.mode === "console" ? (
        <ConsolePanel
          entries={runner.state.console}
          errors={runner.state.errors}
          files={project.solutionFiles}
          status={runner.state.status}
          truncated={runner.state.result?.truncated}
          label="Finished project console output"
        />
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">
          The finished project, running live.{dom ? " Scroll inside it to see all of it." : ""}
        </p>
        <Button
          variant="ghost"
          size="sm"
          onClick={replay}
          disabled={runner.state.status !== "done"}
          data-testid="preview-replay"
        >
          Replay
        </Button>
      </div>
    </section>
  );
}
