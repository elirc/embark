/**
 * `structure`: the parsed source contains (or lacks) a construct. Use only when the task is
 * about structure (SPEC 5.7). Searches every JavaScript file (and inline HTML scripts) unless
 * `file` narrows it, and only inside function `within` when given.
 */
import type { AnyNode, Node } from "acorn";
import type { Construct, StructureCheck } from "@/lib/content/schemas";
import { fail, pass } from "../feedback";
import {
  dottedName,
  findFunctions,
  isFunctionNode,
  keyName,
  patternNames,
  searchableFiles,
  walkAll,
} from "../parse";
import type { Checker } from "../types";

const LOOP_TYPES: Record<string, AnyNode["type"][]> = {
  for: ["ForStatement"],
  "for-of": ["ForOfStatement"],
  "for-in": ["ForInStatement"],
  while: ["WhileStatement"],
  "do-while": ["DoWhileStatement"],
  any: ["ForStatement", "ForOfStatement", "ForInStatement", "WhileStatement", "DoWhileStatement"],
};

const OPERATOR_NODES = new Set([
  "BinaryExpression",
  "LogicalExpression",
  "AssignmentExpression",
  "UpdateExpression",
  "UnaryExpression",
]);

/**
 * Every `keyword` name `matchesKeyword` understands, besides operators (content tooling pass 4;
 * the validator rejects any other name). Documented in content/README.md and lib/checker/README.md.
 */
export const KEYWORD_NAMES = [
  "await",
  "async",
  "return",
  "var",
  "let",
  "const",
  "class",
  "extends",
  "super",
  "constructor",
  "static",
  "#private",
  "private",
  "get",
  "set",
  "new",
  "this",
  "try",
  "catch",
  "finally",
  "throw",
  "switch",
  "case",
  "default",
  "break",
  "continue",
  "yield",
  "yield*",
  "function*",
  "generator",
  "import",
  "export",
  "?.",
  "...",
  "=>",
  "function",
  "if",
  "else",
  "?",
  "?:",
  "`",
  "template",
  "for",
  "of",
  "while",
  "do",
  "in",
  "typeof",
  "instanceof",
  "delete",
  "void",
  "??",
] as const;

/** Operators `keyword` accepts by their spelling (`===`, `+=`, `++`, `!`, `**`, `??=`, …). */
export const OPERATOR_NAMES = [
  "==",
  "!=",
  "===",
  "!==",
  "<",
  "<=",
  ">",
  ">=",
  "<<",
  ">>",
  ">>>",
  "+",
  "-",
  "*",
  "/",
  "%",
  "**",
  "|",
  "^",
  "&",
  "||",
  "&&",
  "=",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "**=",
  "<<=",
  ">>=",
  ">>>=",
  "|=",
  "^=",
  "&=",
  "||=",
  "&&=",
  "??=",
  "++",
  "--",
  "!",
  "~",
] as const;

/** Is `name` a `keyword` the structure check can look for? */
export function isKnownKeyword(name: string): boolean {
  return (
    (KEYWORD_NAMES as readonly string[]).includes(name) ||
    (OPERATOR_NAMES as readonly string[]).includes(name)
  );
}

type ClassMember = Extract<AnyNode, { type: "MethodDefinition" | "PropertyDefinition" }>;

const isClassMember = (node: AnyNode): node is ClassMember =>
  node.type === "MethodDefinition" || node.type === "PropertyDefinition";

/** `#name` as a class member key, `obj.#name`, or `#name in obj`. */
function usesPrivateName(node: AnyNode): boolean {
  if (isClassMember(node)) return node.key.type === "PrivateIdentifier";
  if (node.type === "MemberExpression") return node.property.type === "PrivateIdentifier";
  if (node.type === "BinaryExpression") return node.left.type === "PrivateIdentifier";
  return false;
}

/** True when `node` is the syntax feature called `name` (see ConstructSchema `keyword`). */
export function matchesKeyword(node: AnyNode, name: string): boolean {
  switch (name) {
    case "await":
      return node.type === "AwaitExpression" || (node.type === "ForOfStatement" && node.await);
    case "async":
      return isFunctionNode(node) && node.async;
    case "return":
      return node.type === "ReturnStatement";
    case "static":
      return (isClassMember(node) && node.static) || node.type === "StaticBlock";
    case "#private":
    case "private":
      return usesPrivateName(node);
    case "get":
      return (node.type === "MethodDefinition" || node.type === "Property") && node.kind === "get";
    case "set":
      return (node.type === "MethodDefinition" || node.type === "Property") && node.kind === "set";
    case "constructor":
      return node.type === "MethodDefinition" && node.kind === "constructor";
    case "yield*":
      return node.type === "YieldExpression" && node.delegate;
    case "function*":
    case "generator":
      return isFunctionNode(node) && node.generator;
    case "var":
    case "let":
    case "const":
      return node.type === "VariableDeclaration" && node.kind === name;
    case "class":
      return node.type === "ClassDeclaration" || node.type === "ClassExpression";
    case "extends":
      return (
        (node.type === "ClassDeclaration" || node.type === "ClassExpression") && !!node.superClass
      );
    case "new":
      return node.type === "NewExpression";
    case "this":
      return node.type === "ThisExpression";
    case "super":
      return node.type === "Super";
    case "try":
      return node.type === "TryStatement";
    case "catch":
      return node.type === "CatchClause";
    case "finally":
      return node.type === "TryStatement" && !!node.finalizer;
    case "throw":
      return node.type === "ThrowStatement";
    case "switch":
      return node.type === "SwitchStatement";
    case "case":
      return node.type === "SwitchCase" && node.test !== null;
    case "default":
      return node.type === "SwitchCase" && node.test === null;
    case "break":
      return node.type === "BreakStatement";
    case "continue":
      return node.type === "ContinueStatement";
    case "yield":
      return node.type === "YieldExpression";
    case "import":
      return node.type === "ImportDeclaration" || node.type === "ImportExpression";
    case "export":
      return (
        node.type === "ExportNamedDeclaration" ||
        node.type === "ExportDefaultDeclaration" ||
        node.type === "ExportAllDeclaration"
      );
    case "?.":
      return (node.type === "MemberExpression" || node.type === "CallExpression") && node.optional;
    case "...":
      return node.type === "SpreadElement" || node.type === "RestElement";
    case "=>":
      return node.type === "ArrowFunctionExpression";
    case "function":
      return node.type === "FunctionDeclaration" || node.type === "FunctionExpression";
    case "if":
      return node.type === "IfStatement";
    case "else":
      return node.type === "IfStatement" && node.alternate !== null;
    case "?":
    case "?:":
      return node.type === "ConditionalExpression";
    case "`":
    case "template":
      return node.type === "TemplateLiteral";
    case "for":
      return (
        node.type === "ForStatement" ||
        node.type === "ForOfStatement" ||
        node.type === "ForInStatement"
      );
    case "of":
      return node.type === "ForOfStatement";
    case "while":
      return node.type === "WhileStatement" || node.type === "DoWhileStatement";
    case "do":
      return node.type === "DoWhileStatement";
    case "in":
      return (
        node.type === "ForInStatement" ||
        (node.type === "BinaryExpression" && node.operator === "in")
      );
    default:
      return OPERATOR_NODES.has(node.type) && (node as { operator?: string }).operator === name;
  }
}

/** Does `node` declare `name` with `kind`? */
function declares(node: AnyNode, name: string, kind: string): boolean {
  switch (node.type) {
    case "VariableDeclaration":
      return node.declarations.some((d) => {
        if (!patternNames(d.id).includes(name)) return false;
        if (kind === "any" || kind === node.kind) return true;
        if (d.id.type !== "Identifier" || !d.init) return false;
        if (kind === "arrow") return d.init.type === "ArrowFunctionExpression";
        if (kind === "function") return d.init.type === "FunctionExpression";
        if (kind === "class") return d.init.type === "ClassExpression";
        return false;
      });
    case "FunctionDeclaration":
      return node.id?.name === name && (kind === "any" || kind === "function");
    case "ClassDeclaration":
      return node.id?.name === name && (kind === "any" || kind === "class");
    default:
      return false;
  }
}

/** How `name` is actually declared, for "Found:" when the kind differs. */
function declaredAs(node: AnyNode, name: string): string | undefined {
  if (node.type === "VariableDeclaration") {
    const d = node.declarations.find((x) => patternNames(x.id).includes(name));
    if (!d) return undefined;
    if (d.init?.type === "ArrowFunctionExpression") return `an arrow function in a ${node.kind}`;
    return node.kind;
  }
  if (node.type === "FunctionDeclaration" && node.id?.name === name)
    return "a function declaration";
  if (node.type === "ClassDeclaration" && node.id?.name === name) return "a class declaration";
  return undefined;
}

export function matchesConstruct(node: AnyNode, construct: Construct): boolean {
  switch (construct.is) {
    case "declaration":
      return declares(node, construct.name, construct.kind);
    case "loop":
      return (LOOP_TYPES[construct.kind] ?? []).includes(node.type);
    case "methodCall": {
      if (node.type !== "CallExpression") return false;
      const callee = node.callee.type === "ChainExpression" ? node.callee.expression : node.callee;
      if (callee.type !== "MemberExpression") return false;
      if (keyName(callee.property, callee.computed) !== construct.name) return false;
      return construct.object === undefined || dottedName(callee.object) === construct.object;
    }
    case "functionCall":
      // A plain call `name(...)` (also `name?.(...)`); `x.name(...)` is a methodCall.
      return (
        node.type === "CallExpression" &&
        node.callee.type === "Identifier" &&
        node.callee.name === construct.name
      );
    case "keyword":
      return matchesKeyword(node, construct.name);
    case "recursiveCall":
      return false; // handled separately: needs the enclosing function
  }
}

/** Does function `name` call itself inside its own body? Returns the line of the call. */
export function findRecursiveCall(root: Node, name: string): number | undefined {
  let line: number | undefined;
  for (const fn of findFunctions(root, name)) {
    walkAll(fn.body, (node) => {
      if (node.type !== "CallExpression") return false;
      const callee = node.callee;
      const called =
        callee.type === "Identifier"
          ? callee.name
          : callee.type === "MemberExpression"
            ? keyName(callee.property, callee.computed)
            : undefined;
      if (called === name) {
        line = node.loc?.start.line;
        return true;
      }
      return false;
    });
    if (line !== undefined) return line;
  }
  return undefined;
}

export function describeConstruct(c: Construct): string {
  switch (c.is) {
    case "declaration": {
      const kind =
        c.kind === "any"
          ? ""
          : c.kind === "function"
            ? "function "
            : c.kind === "arrow"
              ? "arrow function "
              : `${c.kind} `;
      return `a ${kind}declaration of \`${c.name}\``;
    }
    case "loop": {
      const names: Record<string, string> = {
        for: "a `for` loop",
        "for-of": "a `for...of` loop",
        "for-in": "a `for...in` loop",
        while: "a `while` loop",
        "do-while": "a `do...while` loop",
        any: "a loop",
      };
      return names[c.kind] ?? "a loop";
    }
    case "methodCall":
      return c.object ? `a call to \`${c.object}.${c.name}()\`` : `a call to \`.${c.name}()\``;
    case "recursiveCall":
      return `a call to \`${c.name}\` inside \`${c.name}\` itself`;
    case "functionCall":
      return (c.minCount ?? 1) > 1
        ? `at least ${c.minCount} calls to \`${c.name}()\``
        : `a call to \`${c.name}()\``;
    case "keyword":
      return `\`${c.name}\``;
  }
}

export const checkStructure: Checker<StructureCheck> = async (check, ctx) => {
  const files = check.file ? [check.file] : searchableFiles(ctx.files);
  const construct = check.construct;
  const what = describeConstruct(construct);
  /** Matches that make `contains` pass and `lacks` fail (`minCount` of a functionCall). */
  const needed = construct.is === "functionCall" ? (construct.minCount ?? 1) : 1;
  if (files.length === 0 || (check.file && ctx.files[check.file] === undefined)) {
    return fail(
      check.message,
      check.file ? `there is no file called ${check.file}` : "no JavaScript files",
    );
  }

  const hits: { file: string; line?: number }[] = [];
  let otherKind: string | undefined;
  let foundWithin = check.within === undefined;
  let recursiveTarget = false;

  for (const file of files) {
    const ast = ctx.parse(file);
    if (!ast) {
      return fail(
        check.message,
        `${file} has a syntax error, so its structure cannot be checked yet`,
      );
    }
    if (construct.is === "recursiveCall") {
      // `within` adds nothing here: the search is already inside the function itself.
      foundWithin = true;
      if (findFunctions(ast, construct.name).length > 0) recursiveTarget = true;
      const line = findRecursiveCall(ast, construct.name);
      if (line !== undefined) hits.push({ file, line });
      continue;
    }
    const roots: Node[] = check.within
      ? findFunctions(ast, check.within).map((f) => f.body)
      : [ast];
    if (roots.length > 0) foundWithin = true;
    for (const root of roots) {
      walkAll(root, (node) => {
        if (matchesConstruct(node, construct)) {
          hits.push({ file, line: node.loc?.start.line });
          return check.rule === "contains" && hits.length >= needed;
        }
        if (construct.is === "declaration" && otherKind === undefined) {
          otherKind = declaredAs(node, construct.name);
        }
        return false;
      });
    }
  }

  if (!foundWithin) {
    return fail(check.message, `there is no function called \`${check.within}\``);
  }
  const scope = check.within ? ` inside \`${check.within}\`` : "";
  if (construct.is === "functionCall" && needed > 1) {
    const n = hits.length;
    const count = `${n === 0 ? "no" : n} call${n === 1 ? "" : "s"} to \`${construct.name}()\`${scope}`;
    if (check.rule === "contains") {
      return n >= needed ? pass(`Found ${what}${scope}.`) : fail(check.message, count);
    }
    return n < needed
      ? pass(`Fewer than ${needed} calls to \`${construct.name}()\`${scope}.`)
      : fail(check.message, count);
  }
  if (check.rule === "contains") {
    if (hits.length > 0) return pass(`Found ${what}${scope}.`);
    const found =
      construct.is === "declaration" && otherKind
        ? `\`${construct.name}\` is declared as ${otherKind}`
        : construct.is === "recursiveCall" && !recursiveTarget
          ? `there is no function called \`${construct.name}\``
          : `no ${what.replace(/^an? /, "")}${scope}`;
    return fail(check.message, found);
  }
  if (hits.length === 0) return pass(`No ${what.replace(/^an? /, "")}${scope}.`);
  const first = hits[0]!;
  const where = first.line
    ? ` on line ${first.line}${files.length > 1 ? ` of ${first.file}` : ""}`
    : "";
  return fail(check.message, `${what}${where}${scope}`);
};
