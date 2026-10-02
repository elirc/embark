/**
 * Keeps `lib/content/registry.generated.ts` in step with the files under `content/`.
 * Node-only; used by `scripts/build-content-index.ts` and `scripts/validate-content.ts`.
 */
import fs from "node:fs";
import path from "node:path";
import { discoverContent, registrySource, type LayoutIssue } from "./discover";

/** Posix path relative to the repo root. */
export const REGISTRY_FILE = "lib/content/registry.generated.ts";

export interface SyncResult {
  /** True when the file on disk differed (and, unless `check` was set, was rewritten). */
  changed: boolean;
  entries: number;
  layoutIssues: LayoutIssue[];
}

/**
 * Regenerate the registry. With `check: true` nothing is written; `changed` reports staleness.
 * @param repoRoot the repository root (defaults to the current directory)
 */
export function syncRegistry(options: { repoRoot?: string; check?: boolean } = {}): SyncResult {
  const repoRoot = options.repoRoot ?? process.cwd();
  const { entries, issues } = discoverContent(path.join(repoRoot, "content"));
  const target = path.join(repoRoot, REGISTRY_FILE);
  const next = registrySource(entries);
  const current = fs.existsSync(target)
    ? fs.readFileSync(target, "utf8").replace(/\r\n?/g, "\n")
    : null;
  const changed = current !== next;
  if (changed && !options.check) fs.writeFileSync(target, next);
  return { changed, entries: entries.length, layoutIssues: issues };
}
