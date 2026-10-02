"use client";

import * as RadixTabs from "@radix-ui/react-tabs";
import type { ComponentProps } from "react";

/** Tabs (Radix): arrow keys move between tabs, the panel follows. */
export const Tabs = RadixTabs.Root;

export function TabsList({ className = "", ...props }: ComponentProps<typeof RadixTabs.List>) {
  return (
    <RadixTabs.List
      className={`flex shrink-0 gap-1 border-b border-border ${className}`}
      {...props}
    />
  );
}

export const tabTriggerClasses =
  "-mb-px inline-flex h-10 items-center gap-2 border-b-2 border-transparent px-3 text-sm font-medium text-muted " +
  "hover:text-foreground data-[state=active]:border-accent data-[state=active]:text-foreground " +
  "aria-selected:border-accent aria-selected:text-foreground";

export function TabsTrigger({
  className = "",
  ...props
}: ComponentProps<typeof RadixTabs.Trigger>) {
  return <RadixTabs.Trigger className={`${tabTriggerClasses} ${className}`} {...props} />;
}

export function TabsContent({
  className = "",
  ...props
}: ComponentProps<typeof RadixTabs.Content>) {
  return <RadixTabs.Content className={`min-h-0 ${className}`} {...props} />;
}
