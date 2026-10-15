/**
 * npm run validate:content
 *
 * Validates everything under content/ (SPEC section 7, "Content validator"):
 *   1. layout: every track/lesson/project folder has its module; the static registry is current
 *   2. schemas: every module parses (lib/content/core.ts)
 *   3. references: slugs, prerequisites, glossary terms, internal links, custom checks resolve;
 *      hints, quiz options, task text and check messages compile as inline Markdown with
 *      working links; value paths and hoist/card predicate args are well formed
 *   4. standards: per-lesson, per-project and per-track counts from SPEC section 6; glossary
 *      coverage warnings (a lesson uses a term no lesson so far lists)
 *   5. execution: solutions pass, wrong examples fail, examples run, in headless Chromium through
 *      the /dev/check harness (lib/content/execution.ts, lib/content/playwright-host.ts)
 *
 * Flags
 *   --root <dir>       validate another content folder (e.g. test fixtures); skips the registry sync
 *   --strict-totals    also require the full curriculum totals (11 tracks, 91 lessons, 39 projects,
 *                      300 challenges, ...)
 *   --skip-standards   skip step 4 (useful for small fixture trees)
 *   --check-registry   fail instead of rewriting a stale registry (implied when CI is set)
 *   --no-exec          skip step 5 (no browser or dev server needed)
 *   --summary-only     print the counts and the summary table, not the issue lists
 *   --only <a,b,...>   report and execute only items whose path (relative to content/) starts
 *                      with one of these prefixes, e.g. `--only tracks/the-dom/lessons,glossary`.
 *                      The whole tree still loads so references resolve; a missing lesson,
 *                      project, track, glossary term or link target that would live OUTSIDE the
 *                      prefixes is a warning "(outside --only scope)"; issues of other items are
 *                      not shown; the summary table still covers everything; the exit code
 *                      counts in-scope errors only (lib/content/scope.ts)
 *
 * Environment for step 5: HOIST_VALIDATE_URL (use this running app), HOIST_VALIDATE_CONCURRENCY
 * (pages in parallel, default 4). Without a URL it reuses a dev server on :3000 or :3977, or
 * starts `next dev -p 3977` and stops it afterwards.
 *
 * Exits 1 when any error is found.
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  buildContent,
  formatIssues,
  type Content,
  type ContentIssue,
  type RegistryEntry,
} from "@/lib/content/core";
import { discoverContent } from "@/lib/content/discover";
import {
  hasExecutableContent,
  runExecutionChecks,
  type ExecutionHost,
} from "@/lib/content/execution";
import { dedupeIssues } from "@/lib/content/issues";
import { createPlaywrightHost } from "@/lib/content/playwright-host";
import { checkReferences } from "@/lib/content/references";
import { REGISTRY_FILE, syncRegistry } from "@/lib/content/registry-sync";
import {
  parseScope,
  restrictContent,
  scopeIssues,
  unmatchedPrefixes,
  type ContentScope,
} from "@/lib/content/scope";
import {
  checkCheckDefinitions,
  checkGlossaryCoverage,
  checkInlineMarkdown,
  checkStandards,
} from "@/lib/content/standards";

interface Options {
  root: string;
  customRoot: boolean;
  strictTotals: boolean;
  skipStandards: boolean;
  checkRegistry: boolean;
  exec: boolean;
  only: ContentScope | null;
  summaryOnly: boolean;
}

function parseArgs(argv: string[]): Options {
  const rootIndex = argv.indexOf("--root");
  const rootArg = rootIndex >= 0 ? argv[rootIndex + 1] : undefined;
  if (rootIndex >= 0 && !rootArg) throw new Error("--root needs a folder");
  const onlyIndex = argv.indexOf("--only");
  const onlyInline = argv.find((a) => a.startsWith("--only="));
  const onlyNext = onlyIndex >= 0 ? argv[onlyIndex + 1] : undefined;
  const onlyArg = onlyNext?.startsWith("--")
    ? undefined
    : (onlyNext ?? onlyInline?.slice("--only=".length));
  return {
    root: path.resolve(rootArg ?? "content"),
    customRoot: rootArg !== undefined,
    strictTotals: argv.includes("--strict-totals"),
    skipStandards: argv.includes("--skip-standards"),
    checkRegistry: argv.includes("--check-registry") || Boolean(process.env.CI),
    exec: !argv.includes("--no-exec"),
    only: onlyIndex >= 0 || onlyInline !== undefined ? parseScope(onlyArg) : null,
    summaryOnly: argv.includes("--summary-only"),
  };
}

/**
 * Import a content module. tsx may hand back a CommonJS-shaped namespace
 * (`{ default: { default: value } }`); unwrap it so the core always sees `{ default: value }`.
 */
async function importModule(absolute: string): Promise<unknown> {
  const ns = (await import(pathToFileURL(absolute).href)) as { default?: unknown };
  const inner = ns.default as { __esModule?: boolean; default?: unknown } | undefined;
  if (inner && typeof inner === "object" && inner.__esModule && "default" in inner) {
    return { default: inner.default };
  }
  return ns;
}

function pad(value: string | number, width: number): string {
  return String(value).padEnd(width);
}

function printSummary(content: Content): void {
  const rows = content.tracks.map((t) => {
    const challenges = content.challenges.filter((c) => c.track === t.slug);
    const by = (d: string) => challenges.filter((c) => c.difficulty === d).length;
    return [
      String(t.order),
      t.slug,
      String(content.lessons.filter((l) => l.track === t.slug).length),
      String(content.projects.filter((p) => p.track === t.slug).length),
      `${challenges.length} (${by("easy")}/${by("medium")}/${by("hard")})`,
      String(content.cheatsheets.filter((s) => s.track === t.slug).length),
    ];
  });
  const header = ["#", "track", "lessons", "projects", "challenges (e/m/h)", "cheat sheets"];
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)) + 2);
  console.log(`\n${content.tracks.length} tracks`);
  if (rows.length > 0) {
    console.log(header.map((h, i) => pad(h, widths[i]!)).join(""));
    for (const row of rows) console.log(row.map((c, i) => pad(c, widths[i]!)).join(""));
  }
  console.log(
    `totals: ${content.lessons.length} lessons, ${content.projects.length} projects, ` +
      `${content.challenges.length} challenges, ${content.glossary.length} glossary terms, ` +
      `${content.cheatsheets.length} cheat sheets`,
  );
}

async function main(): Promise<number> {
  const options = parseArgs(process.argv.slice(2));
  const issues: ContentIssue[] = [];
  const display = (path.relative(process.cwd(), options.root) || ".").split(path.sep).join("/");
  console.log(`validating ${display}/`);

  // 1. Layout and registry
  const { entries: discovered, issues: layout } = discoverContent(options.root);
  if (options.only) {
    console.log(`--only: ${options.only.prefixes.map((p) => p || "(everything)").join(", ")}`);
    const files = discovered.map((e) => e.file);
    for (const prefix of unmatchedPrefixes(options.only, files))
      console.warn(`--only: "${prefix}" matches no content file under ${display}/`);
  }
  issues.push(
    ...layout.map((l) => ({ file: l.file, message: l.message, severity: "error" as const })),
  );
  if (!options.customRoot) {
    const sync = syncRegistry({ check: options.checkRegistry });
    if (sync.changed && options.checkRegistry) {
      issues.push({
        file: `../${REGISTRY_FILE}`,
        message: "registry is stale; run `npm run content:index` and commit the result",
        severity: "error",
      });
    } else if (sync.changed) {
      console.log(`updated ${REGISTRY_FILE}`);
    }
  }

  // 2. Schemas
  const entries: RegistryEntry[] = [];
  for (const entry of discovered) {
    try {
      entries.push({ ...entry, module: await importModule(path.join(options.root, entry.file)) });
    } catch (error) {
      issues.push({
        file: entry.file,
        message: `failed to import: ${error instanceof Error ? error.message : String(error)}`,
        severity: "error",
      });
    }
  }
  const { content, issues: schemaIssues, sources } = buildContent(entries, options.root);
  issues.push(...schemaIssues);

  // 3. References
  issues.push(...checkReferences(content, sources));
  issues.push(...checkInlineMarkdown(content, sources));
  issues.push(...checkCheckDefinitions(content, sources));

  // 4. Standards
  if (!options.skipStandards) {
    issues.push(...checkStandards(content, sources, { strictTotals: options.strictTotals }));
    issues.push(...checkGlossaryCoverage(content, sources));
  }

  // 5. Execution (items that failed their schema are already left out of `content`)
  let host: ExecutionHost | null = null;
  if (!options.exec) {
    console.log("execution pass skipped (--no-exec)");
  } else if (
    hasExecutableContent(
      options.only ? restrictContent(content, sources, options.only.includes) : content,
    )
  ) {
    host = createPlaywrightHost({ log: (m) => console.log(m) });
  }
  try {
    const started = Date.now();
    const exec = await runExecutionChecks(content, sources, host, {
      only: options.only?.includes,
    });
    issues.push(...exec);
    if (host)
      console.log(`execution pass finished in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  } finally {
    await host?.close();
  }

  printSummary(content);

  let reported = dedupeIssues(issues);
  if (options.only) {
    const scoped = scopeIssues(reported, options.only, content);
    reported = scoped.issues;
    console.log(`--only: ${scoped.hidden} issue(s) outside the scope not shown`);
  }
  const errors = reported.filter((i) => i.severity === "error");
  const warnings = reported.filter((i) => i.severity === "warning");
  const prefix = `${display}/`;
  const list = (items: ContentIssue[]) =>
    options.summaryOnly ? " (hidden by --summary-only)" : `:\n${formatIssues(items, prefix)}`;
  if (warnings.length > 0) console.warn(`\n${warnings.length} warning(s)${list(warnings)}`);
  if (errors.length > 0) {
    console.error(`\n${errors.length} error(s)${list(errors)}`);
    console.error("\ncontent validation failed");
    return 1;
  }
  console.log("\ncontent valid");
  return 0;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  },
);
