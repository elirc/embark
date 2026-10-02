/**
 * Import specifier resolution shared by the host-side linker and the sandbox's dynamic
 * `import()` shim. Dependency-free.
 */
import { HELPER_NAMES } from "@/lib/helpers/exports";

export type Resolved =
  | { kind: "file"; path: string }
  | { kind: "helper"; name: string }
  | { kind: "error"; message: string };

const JS_FILE = /\.(m?js)$/i;

/** Directory part of a workspace path ("lib/a.js" -> "lib", "main.js" -> ""). */
export function dirname(path: string): string {
  const i = path.lastIndexOf("/");
  return i === -1 ? "" : path.slice(0, i);
}

/** Join and normalise a relative specifier against a directory. Null when it climbs above the root. */
export function joinPath(dir: string, spec: string): string | null {
  const parts = spec.startsWith("/") ? [] : dir ? dir.split("/") : [];
  for (const segment of spec.split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      if (parts.length === 0) return null;
      parts.pop();
    } else parts.push(segment);
  }
  return parts.join("/");
}

export function isRelative(spec: string): boolean {
  return spec.startsWith("./") || spec.startsWith("../") || spec.startsWith("/");
}

/**
 * Resolve `spec` imported from `importer`. `exists` says whether a workspace file exists.
 * Messages are written for learners.
 */
export function resolveSpecifier(
  spec: string,
  importer: string,
  exists: (path: string) => boolean,
): Resolved {
  if (spec.startsWith("hoist/")) {
    if ((HELPER_NAMES as readonly string[]).includes(spec)) return { kind: "helper", name: spec };
    return {
      kind: "error",
      message: `There is no helper called "${spec}". Hoist's helpers are ${HELPER_NAMES.join(", ")}.`,
    };
  }
  if (isRelative(spec)) {
    const path = joinPath(dirname(importer), spec);
    if (path === null || path === "") {
      return { kind: "error", message: `"${spec}" points outside your project.` };
    }
    if (exists(path)) {
      if (!JS_FILE.test(path)) {
        return {
          kind: "error",
          message: `"${spec}" is not a JavaScript file. Hoist can only import .js files.`,
        };
      }
      return { kind: "file", path };
    }
    if (exists(`${path}.js`)) {
      return {
        kind: "error",
        message: `Cannot find "${spec}". Did you mean "${spec}.js"? Imports need the full file name.`,
      };
    }
    return { kind: "error", message: `Cannot find the file "${spec}" in your project.` };
  }
  const what = /^[a-z][a-z0-9+.-]*:/i.test(spec) ? "a web address" : "a package";
  return {
    kind: "error",
    message: `Cannot import "${spec}": it is ${what}. Hoist can only import your own files (like "./utils.js") and hoist/ helpers.`,
  };
}
