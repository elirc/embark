/**
 * Module linker (SPEC 4: "Link modules by rewriting specifiers to blob URLs in dependency order").
 *
 * Runs on the host, before anything executes:
 * 1. Parse every module reachable from the entries (acorn, sourceType "module"). A parse failure
 *    is reported as a `syntax` error with file, line and column.
 * 2. Resolve each `import`/`export ... from` specifier: relative paths to workspace files,
 *    `hoist/*` to helper modules; anything else is a friendly error. Literal dynamic `import()`
 *    targets are linked too, and every `import(...)` call is rewritten to the runtime's
 *    resolver so computed specifiers resolve the same way.
 * 3. Check named imports against the target's exports (the browser would only say "does not
 *    provide an export named"; this says which file and line).
 * 4. Detect import cycles (blob URLs cannot point at each other) and report the circle.
 * 5. Order modules dependencies-first and apply the transforms: binding capture (entries),
 *    loop guards, specifier placeholders. All edits keep line numbers.
 *
 * The sandbox swaps each placeholder for a blob URL it creates itself (see `program.ts`).
 */
import { parse, type Node, type Program } from "acorn";
import { GLOBALS } from "./constants";
import { SourceEditor } from "./edits";
import { bindingRegistration, patternNames, topLevelBindings } from "./globals";
import { addLoopGuards } from "./loop-guard";
import { resolveSpecifier } from "./paths";
import type { ModuleLink, PreparedModule, PreparedProgram, ProgramIssue } from "./program";
import { walk } from "./walk";
import { helperExportNames } from "@/lib/helpers/exports";

export interface SourceModule {
  id: string;
  file: string;
  code: string;
}

type Loc = { line: number; column: number };
type WithLoc = Node & { loc?: { start: Loc } | null };

interface Dependency {
  kind: "module" | "helper";
  target: string;
  /** The specifier literal node. */
  source: Node;
  dynamic: boolean;
  /** Names imported or re-exported by name: `[name, node]` (node for error position). */
  names: [string, Node][];
}

interface ParsedModule extends SourceModule {
  ast: Program;
  deps: Dependency[];
  /** `import(...)` expressions to rewrite. */
  dynamicCalls: Node[];
  ownExports: Set<string>;
  /** Targets of `export * from`. */
  starFrom: { kind: "module" | "helper"; target: string }[];
}

export const PARSE_OPTIONS = {
  ecmaVersion: "latest",
  sourceType: "module",
  locations: true,
} as const;

/** Parse a learner module or return a syntax issue. */
export function parseModule(
  code: string,
  file: string,
): { ast: Program; error?: undefined } | { ast?: undefined; error: ProgramIssue } {
  try {
    return { ast: parse(code, PARSE_OPTIONS) };
  } catch (error) {
    const e = error as SyntaxError & { loc?: Loc };
    return {
      error: {
        kind: "syntax",
        name: "SyntaxError",
        message: String(e.message).replace(/\s*\(\d+:\d+\)$/, ""),
        file,
        line: e.loc?.line,
        column: e.loc ? e.loc.column + 1 : undefined,
      },
    };
  }
}

function at(node: Node): { line?: number; column?: number } {
  const loc = (node as WithLoc).loc?.start;
  return loc ? { line: loc.line, column: loc.column + 1 } : {};
}

function nameOf(node: Node): string {
  const n = node as Node & { name?: string; value?: unknown };
  return n.type === "Identifier" ? String(n.name) : String(n.value);
}

function displaySpecifier(target: string, kind: "module" | "helper", fromFile: string): string {
  if (kind === "helper") return target;
  const fromDir = fromFile.includes("/") ? fromFile.slice(0, fromFile.lastIndexOf("/") + 1) : "";
  return fromDir && target.startsWith(fromDir)
    ? `./${target.slice(fromDir.length)}`
    : `./${target}`;
}

/**
 * Milestone 7 (additive): an extra line-preserving transform applied to every module before the
 * loop guard (the step-through tracer's instrumentation, `lib/tracer/instrument.ts`).
 */
export type ModuleTransform = (ast: Program, editor: SourceEditor, file: string) => void;

export interface LinkOptions {
  transform?: ModuleTransform;
}

/**
 * Link `entries` (and everything they import) from `files`.
 * `entries` are source modules (a file, or an inline script of index.html); other modules are
 * loaded from `files` by path.
 */
export function linkProgram(
  entries: SourceModule[],
  files: Record<string, string>,
  options: LinkOptions = {},
): PreparedProgram {
  const errors: ProgramIssue[] = [];
  const parsed = new Map<string, ParsedModule>();
  const failed = new Set<string>();
  const queue: SourceModule[] = [...entries];
  const exists = (path: string) => Object.prototype.hasOwnProperty.call(files, path);

  while (queue.length > 0) {
    const source = queue.shift()!;
    if (parsed.has(source.id) || failed.has(source.id)) continue;
    const result = parseModule(source.code, source.file);
    if (result.error) {
      errors.push(result.error);
      failed.add(source.id);
      continue;
    }
    const mod: ParsedModule = {
      ...source,
      ast: result.ast,
      deps: [],
      dynamicCalls: [],
      ownExports: new Set(),
      starFrom: [],
    };
    parsed.set(source.id, mod);

    const resolve = (specNode: Node, dynamic: boolean): Dependency | null => {
      const spec = String((specNode as Node & { value: unknown }).value);
      const r = resolveSpecifier(spec, source.file, exists);
      if (r.kind === "error") {
        errors.push({
          kind: "syntax",
          name: "ImportError",
          message: r.message,
          file: source.file,
          ...at(specNode),
        });
        return null;
      }
      const dep: Dependency =
        r.kind === "helper"
          ? { kind: "helper", target: r.name, source: specNode, dynamic, names: [] }
          : { kind: "module", target: r.path, source: specNode, dynamic, names: [] };
      if (dep.kind === "module")
        queue.push({ id: dep.target, file: dep.target, code: files[dep.target]! });
      mod.deps.push(dep);
      return dep;
    };

    for (const statement of result.ast.body) {
      switch (statement.type) {
        case "ImportDeclaration": {
          const dep = resolve(statement.source, false);
          if (!dep) break;
          for (const s of statement.specifiers) {
            if (s.type === "ImportSpecifier") dep.names.push([nameOf(s.imported), s.imported]);
            else if (s.type === "ImportDefaultSpecifier") dep.names.push(["default", s]);
          }
          break;
        }
        case "ExportNamedDeclaration": {
          if (statement.declaration) {
            const d = statement.declaration;
            if (d.type === "VariableDeclaration") {
              for (const v of d.declarations)
                patternNames(v.id).forEach((n) => mod.ownExports.add(n));
            } else if (d.id) {
              mod.ownExports.add(d.id.name);
            }
          }
          for (const s of statement.specifiers) mod.ownExports.add(nameOf(s.exported));
          if (statement.source) {
            const dep = resolve(statement.source, false);
            if (dep)
              for (const s of statement.specifiers) dep.names.push([nameOf(s.local), s.local]);
          }
          break;
        }
        case "ExportDefaultDeclaration":
          mod.ownExports.add("default");
          break;
        case "ExportAllDeclaration": {
          const dep = resolve(statement.source, false);
          if (statement.exported) mod.ownExports.add(nameOf(statement.exported));
          else if (dep) mod.starFrom.push({ kind: dep.kind, target: dep.target });
          break;
        }
        default:
          break;
      }
    }

    walk(result.ast, (node) => {
      if (node.type !== "ImportExpression") return;
      mod.dynamicCalls.push(node);
      const spec = (node as Node & { source: Node & { value?: unknown } }).source;
      if (spec.type === "Literal" && typeof spec.value === "string") resolve(spec, true);
    });
  }

  if (errors.length > 0) return { modules: [], entries: [], errors, warnings: [] };

  // Named imports must exist.
  const exportCache = new Map<string, Set<string>>();
  const exportsOf = (
    kind: "module" | "helper",
    target: string,
    seen = new Set<string>(),
  ): Set<string> => {
    if (kind === "helper") return new Set(helperExportNames(target) ?? []);
    const cached = exportCache.get(target);
    if (cached) return cached;
    const m = parsed.get(target)!;
    const names = new Set(m.ownExports);
    if (!seen.has(target)) {
      seen.add(target);
      for (const star of m.starFrom) {
        for (const n of exportsOf(star.kind, star.target, seen)) if (n !== "default") names.add(n);
      }
    }
    exportCache.set(target, names);
    return names;
  };
  for (const m of parsed.values()) {
    for (const dep of m.deps) {
      if (dep.dynamic || dep.names.length === 0) continue;
      const available = exportsOf(dep.kind, dep.target);
      for (const [name, node] of dep.names) {
        if (available.has(name)) continue;
        const spec = displaySpecifier(dep.target, dep.kind, m.file);
        const list = [...available].filter((n) => n !== "default");
        const what = name === "default" ? "a default export" : `anything called "${name}"`;
        errors.push({
          kind: "syntax",
          name: "SyntaxError",
          message:
            `"${spec}" does not export ${what}. ` +
            (list.length > 0 ? `It exports: ${list.join(", ")}.` : "It has no named exports."),
          file: m.file,
          ...at(node),
        });
      }
    }
  }
  if (errors.length > 0) return { modules: [], entries: [], errors, warnings: [] };

  // Cycles and dependency order (static imports only; dynamic imports resolve at call time).
  const order: string[] = [];
  const state = new Map<string, "visiting" | "done">();
  const stack: string[] = [];
  const visit = (id: string): boolean => {
    const s = state.get(id);
    if (s === "done") return true;
    if (s === "visiting") {
      const cycle = [...stack.slice(stack.indexOf(id)), id];
      const first = parsed.get(cycle[0]!)!;
      const dep = first.deps.find(
        (d) => d.kind === "module" && !d.dynamic && d.target === cycle[1],
      );
      errors.push({
        kind: "syntax",
        name: "ImportError",
        message:
          `These files import each other in a circle: ${cycle.join(" → ")}. ` +
          "Hoist links files one after another, so it cannot link a circle. " +
          "Move the code they share into a separate file that both can import.",
        file: first.file,
        ...(dep ? at(dep.source) : {}),
      });
      return false;
    }
    state.set(id, "visiting");
    stack.push(id);
    for (const dep of parsed.get(id)!.deps) {
      if (dep.kind === "module" && !dep.dynamic && !visit(dep.target)) return false;
    }
    stack.pop();
    state.set(id, "done");
    order.push(id);
    return true;
  };
  for (const entry of entries) if (!visit(entry.id)) break;
  if (errors.length === 0) for (const id of parsed.keys()) if (!visit(id)) break;
  if (errors.length > 0) return { modules: [], entries: [], errors, warnings: [] };

  const entryIds = new Set(entries.map((e) => e.id));
  const modules: PreparedModule[] = order.map((id) => {
    const m = parsed.get(id)!;
    const editor = new SourceEditor(m.code);
    if (entryIds.has(id)) editor.insert(0, bindingRegistration(id, topLevelBindings(m.ast)));
    options.transform?.(m.ast, editor, m.file);
    addLoopGuards(m.ast, editor, m.file);
    const linkIds: { id: number; dep: Dependency }[] = [];
    for (const dep of m.deps) {
      if (dep.dynamic) continue;
      const id = editor.replace(
        dep.source.start,
        dep.source.end,
        JSON.stringify(`@hoist:${dep.target}`),
      );
      linkIds.push({ id, dep });
    }
    const importer = JSON.stringify(m.file);
    for (const call of m.dynamicCalls) {
      editor.replace(
        call.start,
        call.start + "import".length,
        `${GLOBALS.dynamicImport}(${importer})`,
      );
    }
    const applied = editor.apply();
    const links: ModuleLink[] = linkIds.map(({ id, dep }) => {
      const p = applied.placed[id]!;
      return { start: p.start, end: p.end, edit: p.editIndex, kind: dep.kind, target: dep.target };
    });
    return { id, file: m.file, code: applied.code, links, edits: applied.edits };
  });

  return { modules, entries: entries.map((e) => e.id), errors: [], warnings: [] };
}
