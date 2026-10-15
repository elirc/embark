export const STUDIO_TABS = [
  "library",
  "workshop",
  "recipes",
  "insights",
  "trials",
  "paths",
  "review",
  "collections",
  "planner",
  "modes",
  "notebook",
] as const;
export type StudioTab = (typeof STUDIO_TABS)[number];
export const STUDIO_TAB_LABELS: Record<StudioTab, string> = {
  library: "Concept library",
  workshop: "Study workshop",
  recipes: "Session recipes",
  insights: "Study insights",
  trials: "Mode trials",
  paths: "Learning paths",
  review: "Review desk",
  collections: "Collections",
  planner: "Study planner",
  modes: "Mode lab",
  notebook: "My notebook",
};
