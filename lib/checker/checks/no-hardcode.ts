/**
 * `noHardcode`: `name` must be computed from the bindings in `mustDeriveFrom`, not typed as a
 * literal. The checker finds where each source binding is given a plain value
 * (`const price = 4;`), changes those values in the AST, regenerates the code with astring,
 * runs it fresh and expects `name` to change too.
 */
import type { AnyNode, Expression, Program } from "acorn";
import { generate } from "astring";
import type { NoHardcodeCheck } from "@/lib/content/schemas";
import type { SerializedValue } from "@/lib/runner/types";
import { serializedEqual } from "../equal";
import { describeError, describeValue, fail, joinFound, pass, runProblem } from "../feedback";
import { isScriptFile, parseSource, walkAll } from "../parse";
import type { Checker } from "../types";
import { lookupBinding } from "./value";

/** Change a literal value so anything derived from it changes too. */
function mutateNumber(n: number): number {
  return n === 0 ? 7 : n * 2 + 1;
}

/**
 * Replace a plain initialiser in place. Returns a description of the change, or undefined when
 * the initialiser is not a plain value the checker knows how to change.
 */
export function mutateInitializer(init: Expression): { from: string; to: string } | undefined {
  const node = init as AnyNode & { raw?: string };
  switch (node.type) {
    case "Literal": {
      const before = node.raw ?? JSON.stringify(node.value);
      if (typeof node.value === "number") node.value = mutateNumber(node.value);
      else if (typeof node.value === "string") node.value = `${node.value}Q`;
      else if (typeof node.value === "boolean") node.value = !node.value;
      else return undefined;
      delete node.raw;
      return { from: before, to: JSON.stringify(node.value) };
    }
    case "UnaryExpression": {
      if (node.operator === "-" && node.argument.type === "Literal") {
        const arg = node.argument as AnyNode & { raw?: string; value: unknown };
        if (typeof arg.value !== "number") return undefined;
        const before = `-${arg.raw ?? arg.value}`;
        arg.value = mutateNumber(arg.value);
        delete arg.raw;
        return { from: before, to: `-${arg.value}` };
      }
      return undefined;
    }
    case "TemplateLiteral": {
      if (node.expressions.length > 0) return undefined;
      const quasi = node.quasis[0]!;
      const before = `\`${quasi.value.raw}\``;
      quasi.value = { raw: `${quasi.value.raw}Q`, cooked: `${quasi.value.cooked ?? ""}Q` };
      return { from: before, to: `\`${quasi.value.raw}\`` };
    }
    case "ArrayExpression": {
      const changes = node.elements.map((e) =>
        e && e.type !== "SpreadElement" ? mutateInitializer(e) : undefined,
      );
      if (changes.length === 0 || changes.some((c) => c === undefined)) return undefined;
      return {
        from: `[${changes.map((c) => c!.from).join(", ")}]`,
        to: `[${changes.map((c) => c!.to).join(", ")}]`,
      };
    }
    default:
      return undefined;
  }
}

/** Find `const|let|var <name> = <init>` declared at the top level of a program. */
function findTopLevelInit(ast: Program, name: string): Expression | undefined {
  let found: Expression | undefined;
  for (const statement of ast.body) {
    const decl =
      statement.type === "VariableDeclaration"
        ? statement
        : statement.type === "ExportNamedDeclaration" &&
            statement.declaration?.type === "VariableDeclaration"
          ? statement.declaration
          : undefined;
    for (const d of decl?.declarations ?? []) {
      if (d.id.type === "Identifier" && d.id.name === name && d.init) found = d.init;
    }
  }
  if (found) return found;
  // Fall back to any declaration in the file (e.g. inside a setup function).
  walkAll(ast, (node) => {
    if (
      node.type === "VariableDeclarator" &&
      node.id.type === "Identifier" &&
      node.id.name === name &&
      node.init
    ) {
      found = node.init;
      return true;
    }
    return false;
  });
  return found;
}

export const checkNoHardcode: Checker<NoHardcodeCheck> = async (check, ctx) => {
  const before = lookupBinding(ctx.result, check.name);
  if (!before) {
    return fail(
      check.message,
      joinFound(`no top-level variable called \`${check.name}\``, runProblem(ctx.result)),
    );
  }

  const files = { ...ctx.files };
  const asts = new Map<string, Program>();
  const changes: string[] = [];
  const changedFiles = new Set<string>();
  for (const source of check.mustDeriveFrom) {
    let changed = false;
    for (const file of Object.keys(files).filter(isScriptFile).sort()) {
      const ast = asts.get(file) ?? parseSource(files[file]!);
      if (!ast) {
        return fail(check.message, `${file} has a syntax error, so the check cannot run yet`);
      }
      asts.set(file, ast);
      const init = findTopLevelInit(ast, source);
      if (!init) continue;
      const change = mutateInitializer(init);
      if (!change) {
        return fail(
          check.message,
          `\`${source}\` is not set to a plain value the check can change (keep it as a number or text you typed in)`,
        );
      }
      changes.push(`\`${source}\` changed from ${change.from} to ${change.to}`);
      changedFiles.add(file);
      changed = true;
      break;
    }
    if (!changed) {
      return fail(check.message, `there is no variable called \`${source}\``);
    }
  }
  for (const file of changedFiles) files[file] = generate(asts.get(file)!);

  const rerun = await ctx.run(files);
  const after: SerializedValue | undefined = lookupBinding(rerun, check.name);
  if (rerun.errors.length > 0 && !after) {
    return fail(check.message, `when ${changes.join(" and ")}, ${describeError(rerun.errors[0]!)}`);
  }
  if (!after) {
    return fail(check.message, `\`${check.name}\` disappeared when ${changes.join(" and ")}`);
  }
  if (serializedEqual(after, before)) {
    return fail(
      check.message,
      `\`${check.name}\` stayed ${describeValue(before)} even when ${changes.join(" and ")}`,
      { actual: before },
    );
  }
  return pass(
    `\`${check.name}\` follows ${check.mustDeriveFrom.map((s) => `\`${s}\``).join(", ")}.`,
  );
};
