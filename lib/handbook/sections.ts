/**
 * Section titles and one-line descriptions for the handbook's folders. Folders this map does
 * not know still appear: their title is the folder name without its number, de-kebabed.
 */

export const START_SECTION = "start";

const SECTIONS: Record<string, { title: string; description: string }> = {
  [START_SECTION]: {
    title: "Start here",
    description: "How to study so that reading turns into skill.",
  },
  "01-foundations": {
    title: "Foundations",
    description: "Reading code, debugging, the runtime, types, concurrency and the network.",
  },
  "02-design": {
    title: "Design",
    description: "Boundaries, data models, protocols, state, errors and writing designs down.",
  },
  "03-quality": {
    title: "Quality",
    description: "Testing strategy, refactoring, review, tooling and technical debt.",
  },
  "04-systems": {
    title: "Systems",
    description: "Performance, security, accessibility, resilience, observability and data.",
  },
  "05-delivery": {
    title: "Delivery",
    description: "Git, CI/CD, dependencies, flags, incidents, estimates and safe rollouts.",
  },
  "06-people": {
    title: "People",
    description: "Communication, influence, mentoring, ownership and career growth.",
  },
  "07-practice": {
    title: "Practice",
    description: "Graded exercises with acceptance criteria and a self-review rubric.",
  },
  "08-system-design": {
    title: "System design",
    description: "What changes when Hoist outgrows one server, and how to reason about it.",
  },
  "09-system-design-case-studies": {
    title: "System design case studies",
    description: "Classic design problems worked end to end, from requirements to trade-offs.",
  },
  "10-ai-engineering": {
    title: "AI engineering",
    description: "Building, evaluating and operating features backed by language models.",
  },
  "11-ai-system-design": {
    title: "AI system design",
    description: "Model-backed features for Hoist designed end to end.",
  },
  templates: {
    title: "Templates",
    description: "Design docs, ADRs, postmortems, checklists and review notes to copy.",
  },
};

const ACRONYMS = new Map(
  ["ai", "api", "ci", "cd", "cdn", "css", "html", "js", "ml", "sql", "ui", "ux"].map((w) => [
    w,
    w.toUpperCase(),
  ]),
);

/** "09-system-design-case-studies" to "System design case studies". */
export function deKebab(folder: string): string {
  const words = folder
    .replace(/^\d+-/, "")
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => ACRONYMS.get(w.toLowerCase()) ?? w.toLowerCase());
  if (words.length === 0) return folder;
  const [first, ...rest] = words;
  return [first!.charAt(0).toUpperCase() + first!.slice(1), ...rest].join(" ");
}

export function sectionTitle(id: string): string {
  return SECTIONS[id]?.title ?? deKebab(id);
}

export function sectionDescription(id: string): string | null {
  return SECTIONS[id]?.description ?? null;
}

/** The folder's number prefix, or null. */
export function folderNumber(name: string): number | null {
  const m = /^(\d+)-/.exec(name);
  return m ? Number(m[1]) : null;
}

/**
 * Section order: "Start here", then numbered folders by number, then unnumbered folders by
 * name, with Templates last.
 */
export function compareSections(a: string, b: string): number {
  const rank = (id: string) =>
    id === START_SECTION ? 0 : folderNumber(id) !== null ? 1 : id === "templates" ? 3 : 2;
  const ra = rank(a);
  const rb = rank(b);
  if (ra !== rb) return ra - rb;
  if (ra === 1) return folderNumber(a)! - folderNumber(b)!;
  return a.localeCompare(b);
}
