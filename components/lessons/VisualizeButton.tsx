"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonClasses } from "@/components/ui/Button";
import type { Files, RunMode } from "@/lib/content/schemas";
import { encodeShare } from "@/lib/share/encode";

/**
 * "Visualize" for runnable lesson examples (SPEC 5.4: opens the example in the tracer).
 *
 * TODO(M7): open the step-through visualizer (lib/tracer) with these files instead of the
 * playground. Milestone 7 replaces this component's link target; callers pass the example's
 * current files and mode, which is all the tracer needs.
 */
export function VisualizeButton({ files, mode }: { files: Files; mode: RunMode }) {
  const [href, setHref] = useState("/playground");
  useEffect(() => {
    let cancelled = false;
    void encodeShare({ mode, files }).then((encoded) => {
      if (!cancelled) setHref(`/playground#${encoded}`);
    });
    return () => {
      cancelled = true;
    };
  }, [files, mode]);
  return (
    <Link href={href} className={buttonClasses("ghost", "sm")} data-testid="visualize">
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        aria-hidden
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path d="M4 6h10M4 12h16M4 18h7" />
        <circle cx="18" cy="6" r="2" />
      </svg>
      Visualize
    </Link>
  );
}
