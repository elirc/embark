/**
 * Load a content tree (the real `content/` or a fixture tree) the way the validator does:
 * discovery, module import, schemas, references and standards. Shared by validator tests.
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
import { buildContent, type ContentIssue, type RegistryEntry } from "@/lib/content/core";
import { discoverContent } from "@/lib/content/discover";
import { checkReferences } from "@/lib/content/references";
import { checkStandards } from "@/lib/content/standards";

export async function loadTree(root: string, options: { standards?: boolean } = {}) {
  const absolute = path.resolve(root);
  const { entries: discovered, issues: layout } = discoverContent(absolute);
  const entries: RegistryEntry[] = await Promise.all(
    discovered.map(async (e) => ({
      ...e,
      module: await import(/* @vite-ignore */ pathToFileURL(path.join(absolute, e.file)).href),
    })),
  );
  const { content, issues, sources } = buildContent(entries, absolute);
  const staticIssues: ContentIssue[] = [
    ...layout.map((l) => ({ file: l.file, message: l.message, severity: "error" as const })),
    ...issues,
    ...checkReferences(content, sources),
    ...(options.standards === false ? [] : checkStandards(content, sources)),
  ];
  return { content, sources, staticIssues };
}
