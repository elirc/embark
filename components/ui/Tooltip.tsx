"use client";

import * as RadixTooltip from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";

/**
 * A tooltip on hover and keyboard focus (Radix). The content is supplementary: never put the
 * only copy of important information or interactive controls in it.
 */
export function Tooltip({
  content,
  children,
  side = "top",
  delay = 300,
}: {
  content: ReactNode;
  /** The trigger: a single focusable element. */
  children: ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  delay?: number;
}) {
  return (
    <RadixTooltip.Provider delayDuration={delay}>
      <RadixTooltip.Root>
        <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
        <RadixTooltip.Portal>
          <RadixTooltip.Content
            side={side}
            sideOffset={6}
            collisionPadding={12}
            className="z-50 max-w-xs rounded-card border border-border bg-surface px-3 py-2 text-sm text-foreground shadow-lg"
          >
            {content}
            <RadixTooltip.Arrow className="fill-surface" />
          </RadixTooltip.Content>
        </RadixTooltip.Portal>
      </RadixTooltip.Root>
    </RadixTooltip.Provider>
  );
}
