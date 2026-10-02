/**
 * Top-level binding capture (RunResult.globals, `read` and `call` eval operations).
 *
 * The host finds the names an entry file declares at its top level and the transform inserts,
 * at the very start of line 1, a registration of live getters:
 *
 *     __hoist$bind("main.js",{total:()=>total,greet:()=>greet});
 *
 * Getters are closures over the module scope, so the sandbox can read the *current* value of a
 * binding after the body finishes, after events, or to call a function. A binding still in its
 * temporal dead zone (the body threw before reaching it) throws when read and is skipped.
 */
import type { Node, Pattern, Program } from "acorn";
import { GLOBALS } from "./constants";

/** Names bound by a declaration pattern (`a`, `{ b, c: [d] }`, `...rest`, `e = 1`). */
export function patternNames(
  pattern: Pattern | Node | null | undefined,
  out: string[] = [],
): string[] {
  if (!pattern) return out;
  const p = pattern as Pattern;
  switch (p.type) {
    case "Identifier":
      out.push(p.name);
      break;
    case "ObjectPattern":
      for (const prop of p.properties) {
        if (prop.type === "RestElement") patternNames(prop.argument, out);
        else patternNames(prop.value, out);
      }
      break;
    case "ArrayPattern":
      for (const element of p.elements) patternNames(element, out);
      break;
    case "RestElement":
      patternNames(p.argument, out);
      break;
    case "AssignmentPattern":
      patternNames(p.left, out);
      break;
    default:
      break;
  }
  return out;
}

function declarationNames(node: Node, out: string[]): void {
  switch (node.type) {
    case "VariableDeclaration":
      for (const d of (node as Extract<Program["body"][number], { type: "VariableDeclaration" }>)
        .declarations) {
        patternNames(d.id, out);
      }
      break;
    case "FunctionDeclaration":
    case "ClassDeclaration": {
      const id = (node as { id?: { name: string } | null }).id;
      if (id) out.push(id.name);
      break;
    }
  }
}

/** Names declared at the top level of a module, in source order, without duplicates. */
export function topLevelBindings(ast: Program): string[] {
  const out: string[] = [];
  for (const statement of ast.body) {
    if (statement.type === "ExportNamedDeclaration" && statement.declaration) {
      declarationNames(statement.declaration, out);
    } else if (statement.type === "ExportDefaultDeclaration") {
      const d = statement.declaration;
      if (d.type === "FunctionDeclaration" || d.type === "ClassDeclaration")
        declarationNames(d, out);
    } else {
      declarationNames(statement, out);
    }
  }
  return [...new Set(out)];
}

/** The registration statement inserted at the start of an entry module. */
export function bindingRegistration(moduleId: string, names: readonly string[]): string {
  const getters = names.map((n) => `${n}:()=>${n}`).join(",");
  return `${GLOBALS.bind}(${JSON.stringify(moduleId)},{${getters}});`;
}
