/**
 * npm run glossary:check
 *
 * A read-only glossary report for authors (lib/content/glossary-report.ts):
 *   - glossary slugs referenced from lesson `glossary` lists, or linked as `/reference/<slug>`
 *     from prose, hints, task text, check messages or quiz options, that have no term file;
 *   - terms whose `lessons` list names a lesson that does not exist (or does not load yet).
 *
 * Loads the whole tree the way `npm run validate:content` does, but never writes anything (not
 * even the registry) and exits 0 whatever it finds. Modules that fail to import or to parse are
 * skipped and counted; run `npm run validate:content` for their errors.
 *
 * Flags
 *   --root <dir>   report on another content folder (e.g. test fixtures)
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
import { buildContent, type RegistryEntry } from "@/lib/content/core";
import { discoverContent } from "@/lib/content/discover";
import { formatGlossaryReport, glossaryReport } from "@/lib/content/glossary-report";

/** Same unwrapping as scripts/validate-content.ts: tsx may nest the default export. */
async function importModule(absolute: string): Promise<unknown> {
  const ns = (await import(pathToFileURL(absolute).href)) as { default?: unknown };
  const inner = ns.default as { __esModule?: boolean; default?: unknown } | undefined;
  if (inner && typeof inner === "object" && inner.__esModule && "default" in inner) {
    return { default: inner.default };
  }
  return ns;
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const rootIndex = argv.indexOf("--root");
  const rootArg = rootIndex >= 0 ? argv[rootIndex + 1] : undefined;
  if (rootIndex >= 0 && !rootArg) throw new Error("--root needs a folder");
  const root = path.resolve(rootArg ?? "content");
  const display = (path.relative(process.cwd(), root) || ".").split(path.sep).join("/");
  console.log(`glossary report for ${display}/\n`);

  const { entries: discovered } = discoverContent(root);
  const entries: RegistryEntry[] = [];
  for (const entry of discovered) {
    try {
      entries.push({ ...entry, module: await importModule(path.join(root, entry.file)) });
    } catch {
      // Counted below as a module that did not load.
    }
  }
  const { content, sources } = buildContent(entries, root);
  const report = glossaryReport(
    content,
    sources,
    discovered.map((e) => e.file),
  );
  console.log(formatGlossaryReport(report, `${display}/`));

  const loaded = new Set(sources.values());
  const unloaded = discovered.filter((e) => !loaded.has(e.file)).length;
  console.log(
    `\n${content.glossary.length} terms, ${content.lessons.length} lessons checked` +
      (unloaded > 0
        ? `; ${unloaded} module(s) did not load and were skipped (see npm run validate:content)`
        : ""),
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
