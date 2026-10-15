"use client";

import type { ReactNode } from "react";
import { IntentLink } from "@/components/ui/IntentLink";
import { Tooltip } from "@/components/ui/Tooltip";

/**
 * A glossary term in prose: a link to `/reference/<slug>` that shows the definition on hover
 * and on keyboard focus (SPEC 5.4). Milestone 12 (performance round 2): prefetched on intent
 * (hover, focus, touch), so a lesson full of terms does not prefetch them all while it loads.
 */
export function TermLink({
  slug,
  title,
  definition,
  children,
}: {
  slug: string;
  title: string;
  definition: ReactNode;
  children: ReactNode;
}) {
  return (
    <Tooltip
      content={
        <div>
          <div className="font-medium">{title}</div>
          <div className="mt-1 text-muted [&_p]:m-0">{definition}</div>
        </div>
      }
    >
      <IntentLink
        href={`/reference/${slug}`}
        className="text-foreground underline decoration-accent decoration-dotted decoration-2 underline-offset-4 hover:decoration-solid"
        data-term={slug}
      >
        {children}
      </IntentLink>
    </Tooltip>
  );
}
