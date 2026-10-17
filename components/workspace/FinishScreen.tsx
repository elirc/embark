"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { buttonClasses } from "@/components/ui/Button";
import type { Files, RunMode } from "@/lib/content/schemas";
import type { RunRequest } from "@/lib/runner/types";
import { usePreviewRunner } from "@/lib/workspace/use-runner";
import { ConsolePanel } from "./ConsolePanel";
import { Preview } from "./Preview";

/**
 * The project finish screen (SPEC 5.6): the learner's result full-size, XP earned, concepts
 * practised, three extension ideas, a link that opens their code in the playground (share
 * format: lib/share/encode.ts) and the way back to the track.
 */
export function FinishScreen({
  title,
  mode,
  helpers,
  files,
  request,
  xp,
  concepts,
  extensions,
  track,
  onBack,
}: {
  title: string;
  mode: RunMode;
  helpers: string[];
  files: Files;
  /** The run that shows the finished result (animated unless motion is reduced). */
  request: RunRequest;
  xp: number;
  concepts: string[];
  extensions: readonly string[];
  track: { href: string; title: string };
  onBack(): void;
}) {
  const runner = usePreviewRunner(mode);
  const [shareHref, setShareHref] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
    void runner.run(request);
    // Run the finished program once when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    // Loaded here (milestone 12, performance): the share codec validates with zod, which the
    // workspace does not otherwise need in its first load.
    void import("@/lib/share/encode")
      .then(({ encodeShare }) => encodeShare({ mode, files, helpers }))
      .then((encoded) => {
        if (!cancelled) setShareHref(`/playground#${encoded}`);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, files, helpers]);

  return (
    <section
      className="mx-auto max-w-5xl space-y-6 px-4 py-8"
      aria-labelledby="finish-heading"
      data-testid="finish-screen"
    >
      <div>
        <h2
          id="finish-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-3xl font-bold focus:outline-none"
        >
          You built {title}
        </h2>
        <p className="mt-2 text-success-text" data-testid="finish-xp">
          {xp} XP earned in this project.
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-3">
          <h3 className="font-bold">Your result</h3>
          {mode === "console" ? null : <Preview runner={runner} mode={mode} className="w-full" />}
          <ConsolePanel
            entries={runner.state.console}
            errors={runner.state.errors}
            files={files}
            status={runner.state.status}
          />
        </div>
        <div className="space-y-6">
          <div>
            <h3 className="font-bold">Concepts you practised</h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {concepts.map((c) => (
                <li key={c} className="rounded-pill border border-border px-3 py-1 text-sm">
                  {c.replace(/-/g, " ")}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-bold">Take it further</h3>
            <ol className="mt-2 list-decimal space-y-2 pl-5">
              {extensions.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ol>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href={shareHref ?? "/playground"}
              className={buttonClasses("primary")}
              data-testid="share-playground"
              aria-disabled={shareHref === null}
            >
              Share in the playground
            </Link>
            <Link href={track.href} className={buttonClasses("secondary")}>
              Back to {track.title}
            </Link>
            <button type="button" className={buttonClasses("secondary")} onClick={onBack}>
              Back to the steps
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
