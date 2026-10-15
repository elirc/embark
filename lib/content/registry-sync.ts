/**
 * Keeps `lib/content/registry.generated.ts` in step with the files under `content/`.
 * Node-only; used by `scripts/build-content-index.ts` and `scripts/validate-content.ts`.
 *
 * Content tooling pass 4: several `content:index` runs (authors' `validate:content` calls, the
 * dev server's `predev`) may overlap. The file is therefore written atomically (a temp file in
 * the same folder, then a rename, so a reader never sees a half-written registry), and
 * staleness is decided by comparing the module list the file declares with the modules on disk
 * (`registryEntries`), not by formatting or modification times.
 */
import fs from "node:fs";
import path from "node:path";
import {
  discoverContent,
  registrySource,
  type DiscoveredEntry,
  type LayoutIssue,
} from "./discover";

/** Posix path relative to the repo root. */
export const REGISTRY_FILE = "lib/content/registry.generated.ts";

export interface SyncResult {
  /** True when the file on disk listed other modules (and, unless `check` was set, was rewritten). */
  changed: boolean;
  entries: number;
  layoutIssues: LayoutIssue[];
}

const ENTRY_LINE =
  /^\s*\{\s*kind:\s*("(?:[^"\\]|\\.)*"),\s*file:\s*("(?:[^"\\]|\\.)*"),\s*module:\s*m\d+\s*\},?\s*$/;

/**
 * The modules a registry source declares, in order. Null when the text is not a registry this
 * module can read (a half-written file, a hand edit): callers then treat it as stale.
 */
export function registryEntries(source: string): DiscoveredEntry[] | null {
  const entries: DiscoveredEntry[] = [];
  let inList = false;
  let closed = false;
  for (const line of source.split(/\r?\n/)) {
    if (!inList) {
      if (/^export const registry: readonly RegistryEntry\[\] = \[\];?\s*$/.test(line)) {
        closed = true;
        break;
      }
      if (/^export const registry: readonly RegistryEntry\[\] = \[\s*$/.test(line)) inList = true;
      continue;
    }
    if (/^\];?\s*$/.test(line)) {
      closed = true;
      break;
    }
    const m = ENTRY_LINE.exec(line);
    if (!m) return null;
    try {
      entries.push({
        kind: JSON.parse(m[1]!) as DiscoveredEntry["kind"],
        file: JSON.parse(m[2]!) as string,
      });
    } catch {
      return null;
    }
  }
  if (!closed) return null;
  // Every listed module must also be imported, or the file is not complete.
  for (let i = 0; i < entries.length; i++) {
    if (!source.includes(`import * as m${i} from `)) return null;
  }
  return entries;
}

/** Do two module lists name the same modules in the same order? */
export function sameEntries(a: readonly DiscoveredEntry[], b: readonly DiscoveredEntry[]): boolean {
  return a.length === b.length && a.every((e, i) => e.kind === b[i]!.kind && e.file === b[i]!.file);
}

/** Write `text` to `target` through a temp file and a rename, so readers never see a partial file. */
export function writeFileAtomic(target: string, text: string): void {
  const dir = path.dirname(target);
  const temp = path.join(
    dir,
    `.${path.basename(target)}.${process.pid}.${Date.now().toString(36)}.tmp`,
  );
  fs.writeFileSync(temp, text);
  try {
    fs.renameSync(temp, target);
  } catch (error) {
    // Another writer may hold the file for a moment (Windows); try once more, then give up
    // quietly when the file now says what we wanted to write.
    try {
      fs.renameSync(temp, target);
    } catch {
      try {
        fs.unlinkSync(temp);
      } catch {
        // already gone
      }
      const now = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : null;
      if (now === null || now.replace(/\r\n?/g, "\n") !== text) throw error;
    }
  }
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
  const current = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : null;
  const listed = current === null ? null : registryEntries(current);
  const changed = listed === null || !sameEntries(listed, entries);
  if (changed && !options.check) writeFileAtomic(target, next);
  return { changed, entries: entries.length, layoutIssues: issues };
}
