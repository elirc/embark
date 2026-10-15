/**
 * Parsing learner files for structure checks (acorn, ecmaVersion "latest", sourceType
 * "module", locations on) and small AST helpers shared by the checkers.
 */
import { parse as acornParse, type AnyNode, type Node, type Options, type Program } from "acorn";
import type { Files } from "@/lib/content/schemas";

export const PARSE_OPTIONS: Options = {
  ecmaVersion: "latest",
  sourceType: "module",
  locations: true,
  allowHashBang: true,
};

/** Parse JavaScript source, or return undefined when it does not parse. */
export function parseSource(source: string): Program | undefined {
  try {
    return acornParse(source, PARSE_OPTIONS);
  } catch {
    return undefined;
  }
}

/** The acorn error for source that does not parse, or null. */
export function syntaxErrorOf(source: string): { message: string; line?: number } | null {
  try {
    acornParse(source, PARSE_OPTIONS);
    return null;
  } catch (error) {
    const e = error as { message?: string; loc?: { line: number } };
    return { message: e.message ?? "Syntax error", line: e.loc?.line };
  }
}

export const isScriptFile = (path: string) => /\.(m?js|cjs)$/.test(path);

/** Inline `<script>` blocks of an HTML file (no `src`), concatenated. */
export function inlineScripts(html: string): string {
  const out: string[] = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=/.test(m[1] ?? "")) continue;
    out.push(m[2] ?? "");
  }
  return out.join("\n");
}

/** Source text that structure checks treat as `file` (HTML files contribute inline scripts). */
export function scriptSource(files: Files, file: string): string | undefined {
  const source = files[file];
  if (source === undefined) return undefined;
  return /\.html?$/.test(file) ? inlineScripts(source) : source;
}

/** Every file structure checks search by default: all JavaScript files, then HTML inline scripts. */
export function searchableFiles(files: Files): string[] {
  const names = Object.keys(files).sort();
  return [
    ...names.filter(isScriptFile),
    ...names.filter((f) => /\.html?$/.test(f) && inlineScripts(files[f]!).trim() !== ""),
  ];
}

/**
 * The file a run's `ast` comes from: the entry when it is JavaScript, otherwise the first
 * `<script src>` of the HTML entry that exists in `files`, otherwise the first JavaScript file.
 */
export function primaryScript(files: Files, entry: string): string | undefined {
  if (isScriptFile(entry) && files[entry] !== undefined) return entry;
  const html = files[entry];
  if (html !== undefined) {
    for (const m of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']\.?\/?([^"']+)["']/gi)) {
      if (m[1] && files[m[1]] !== undefined) return m[1];
    }
  }
  return Object.keys(files).sort().find(isScriptFile);
}

/**
 * Content tooling pass 4: the key in `files` that a check's `file` names (`./utils.js` and
 * `utils.js` both name `utils.js`), or undefined when there is no such file.
 */
export function learnerFile(files: Files, file: string): string | undefined {
  const wanted = file.replace(/^(?:\.\/)+/, "");
  if (Object.prototype.hasOwnProperty.call(files, file)) return file;
  return Object.keys(files).find((key) => key.replace(/^(?:\.\/)+/, "") === wanted);
}

/** Visit every node below (and including) `root`. Stops early when `visit` returns true. */
export function walkAll(root: Node, visit: (node: AnyNode) => boolean | void): boolean {
  const stack: unknown[] = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    if (!node || typeof node !== "object") continue;
    if (Array.isArray(node)) {
      for (let i = node.length - 1; i >= 0; i--) stack.push(node[i]);
      continue;
    }
    const n = node as AnyNode;
    if (typeof n.type !== "string") continue;
    if (visit(n)) return true;
    for (const key of Object.keys(n)) {
      if (key === "loc" || key === "start" || key === "end" || key === "type") continue;
      const child = (n as unknown as Record<string, unknown>)[key];
      if (child && typeof child === "object") stack.push(child);
    }
  }
  return false;
}

/** Names bound by a declaration pattern (`a`, `{ a, b: c }`, `[x, ...rest]`, `d = 1`). */
export function patternNames(pattern: AnyNode | null | undefined): string[] {
  if (!pattern) return [];
  switch (pattern.type) {
    case "Identifier":
      return [pattern.name];
    case "ObjectPattern":
      return pattern.properties.flatMap((p) =>
        p.type === "RestElement" ? patternNames(p.argument) : patternNames(p.value),
      );
    case "ArrayPattern":
      return pattern.elements.flatMap((e) => patternNames(e));
    case "RestElement":
      return patternNames(pattern.argument);
    case "AssignmentPattern":
      return patternNames(pattern.left);
    default:
      return [];
  }
}

/** The name of a property key or member property (`a.b`, `a["b"]`, `{ b() {} }`). */
export function keyName(key: AnyNode, computed: boolean): string | undefined {
  if (!computed && key.type === "Identifier") return key.name;
  if (key.type === "PrivateIdentifier") return `#${key.name}`;
  if (key.type === "Literal" && typeof key.value === "string") return key.value;
  return undefined;
}

/** Dotted text of a callee object (`console`, `document.body`, `this.items`), when simple. */
export function dottedName(node: AnyNode): string | undefined {
  switch (node.type) {
    case "Identifier":
      return node.name;
    case "ThisExpression":
      return "this";
    case "Super":
      return "super";
    case "MemberExpression": {
      const object = dottedName(node.object);
      const prop = keyName(node.property, node.computed);
      return object && prop ? `${object}.${prop}` : undefined;
    }
    case "ChainExpression":
      return dottedName(node.expression);
    default:
      return undefined;
  }
}

type FunctionNode = Extract<
  AnyNode,
  { type: "FunctionDeclaration" | "FunctionExpression" | "ArrowFunctionExpression" }
>;

export const isFunctionNode = (node: AnyNode): node is FunctionNode =>
  node.type === "FunctionDeclaration" ||
  node.type === "FunctionExpression" ||
  node.type === "ArrowFunctionExpression";

/**
 * Functions called `name`: declarations, `const name = function/arrow`, methods and object
 * properties, and `x.name = function`.
 */
export function findFunctions(root: Node, name: string): FunctionNode[] {
  const out: FunctionNode[] = [];
  walkAll(root, (node) => {
    switch (node.type) {
      case "FunctionDeclaration":
        if (node.id?.name === name) out.push(node);
        break;
      case "VariableDeclarator":
        if (
          node.id.type === "Identifier" &&
          node.id.name === name &&
          node.init &&
          isFunctionNode(node.init)
        ) {
          out.push(node.init);
        }
        break;
      case "MethodDefinition":
      case "Property":
      case "PropertyDefinition":
        if (
          node.value &&
          isFunctionNode(node.value as AnyNode) &&
          keyName(node.key, node.computed) === name
        ) {
          out.push(node.value as FunctionNode);
        }
        break;
      case "AssignmentExpression":
        if (isFunctionNode(node.right)) {
          const target =
            node.left.type === "Identifier"
              ? node.left.name
              : node.left.type === "MemberExpression"
                ? keyName(node.left.property, node.left.computed)
                : undefined;
          if (target === name) out.push(node.right);
        }
        break;
      default:
        break;
    }
  });
  return out;
}
