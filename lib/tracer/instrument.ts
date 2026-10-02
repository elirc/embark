/**
 * Step-through instrumentation (SPEC 5.11): an AST-driven transform that makes a module report
 * one snapshot per statement to the in-sandbox recorder (`runtime.ts`, global `__hoist$tr`).
 *
 * Like the runner's loop guard it splices short snippets into the learner's text with
 * `SourceEditor` (lib/runner/edits.ts) instead of regenerating the program: no snippet contains
 * a newline, so every line number is the learner's, and every splice is recorded so error
 * columns still map back.
 *
 * What is inserted (`T` = `__hoist$tr`, `Fn` = generated `__hoist$fN` identifiers):
 *
 * - Module start: `const F0=T.m("main.js",["a","b"],[()=>a,()=>b]);` registers the module scope.
 *   The getters are closures over the real bindings, so the recorder reads *live* values at any
 *   later step; a binding still in its temporal dead zone throws and is left out. Module end
 *   (after the last statement): `;T.me(F0);`.
 * - Before every statement: `T.s(F,line,column);` where `F` is the innermost scope visible there.
 * - Blocks that declare `let`/`const`/`class`/`function` names (and loop bodies that see
 *   `for (let i ...)` names, and catch bodies) start with `const F2=T.b(F1,"for loop",[...],[...]);`
 *   whose parent is the enclosing scope's variable. Because scopes link *lexically*, a closure's
 *   captured variables appear under the function that created them (a counter's `count`).
 * - Loop bodies also start with a step at the loop's own line, once per iteration.
 * - Function bodies: `const F3=T.fn(F,"name",line,endLine,flags);try{T.c(F3,[...],[...]);BODY;T.e(F3)}finally{T.x(F3)}`.
 *   `fn` pushes a call-stack frame, `c` records the "call" step, `e` marks falling off the end,
 *   `x` records the implicit return and pops the frame (also when an exception leaves).
 *   Concise arrows become `{...try{T.c(...);return T.r(F3,line, EXPR)}finally{T.x(F3)}}`.
 *   When wrapping a body in `try` would make it invalid (a function declaration that clashes
 *   with a `var` of the same name), the function is instrumented without `try` and the recorder
 *   repairs the call stack at the next step instead.
 * - `return x` becomes `return T.r(F3,line, x)` (records the "return" step and value).
 * - `await x` becomes `T.ar(F3,await T.aw(F3,line, x))`: `aw` pops the frame and schedules the
 *   continuation in the event-loop log before the function suspends, `ar` puts it back when it
 *   resumes (as a new microtask). `yield` uses `yd` / `yr` the same way.
 *
 * Nothing here changes what the program computes: the snippets only read bindings and call the
 * recorder, which returns the values it is given.
 */
import { parse } from "acorn";
import type {
  AnyNode,
  ArrowFunctionExpression,
  BlockStatement,
  AnonymousClassDeclaration,
  ClassDeclaration,
  ClassExpression,
  Function as FunctionNode,
  Pattern,
  Program,
  Statement,
} from "acorn";
import { GLOBALS } from "@/lib/runner/constants";
import { SourceEditor, type LineEdit } from "@/lib/runner/edits";
import { patternNames } from "@/lib/runner/globals";

const T = GLOBALS.trace;

/** Flags passed to `T.fn` (bit set). */
export const FN_ASYNC = 1;
export const FN_GENERATOR = 2;
/** The body is not wrapped in try/finally: `r` pops the frame itself. */
export const FN_NO_FINALLY = 4;

export interface InstrumentOptions {
  /**
   * Imports whose bindings are not shown as variables. Default: helper libraries (`hoist/...`),
   * whose functions would only clutter the variables panel.
   */
  hideImport?: (source: string) => boolean;
}

interface Ctx {
  /** Innermost scope variable visible here. */
  frame: string;
  /** Scope variable of the enclosing function (or module): owner of `return` / `await`. */
  fn: string;
}

type ListItem = Program["body"][number] | Statement;
type Fn = FunctionNode;

const LOOP_TYPES = new Set([
  "ForStatement",
  "ForInStatement",
  "ForOfStatement",
  "WhileStatement",
  "DoWhileStatement",
]);

const isNode = (value: unknown): value is AnyNode =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { type?: unknown }).type === "string" &&
  typeof (value as { start?: unknown }).start === "number";

function children(node: AnyNode): AnyNode[] {
  const out: AnyNode[] = [];
  for (const key of Object.keys(node)) {
    if (key === "loc") continue;
    const value = (node as unknown as Record<string, unknown>)[key];
    if (Array.isArray(value)) {
      for (const child of value) if (isNode(child)) out.push(child);
    } else if (isNode(value)) {
      out.push(value);
    }
  }
  return out;
}

const isFunction = (node: AnyNode): node is Fn & AnyNode =>
  node.type === "FunctionDeclaration" ||
  node.type === "FunctionExpression" ||
  node.type === "ArrowFunctionExpression";

/** Names declared with `var` anywhere in `node`, not looking inside nested functions. */
export function varNames(node: AnyNode, out: string[] = []): string[] {
  if (node.type === "VariableDeclaration" && node.kind === "var") {
    for (const d of node.declarations) patternNames(d.id, out);
  }
  for (const child of children(node)) {
    if (isFunction(child) || child.type === "StaticBlock") continue;
    varNames(child, out);
  }
  return out;
}

/** Names declared by a statement list with let/const/class/function (block-scoped names). */
export function lexicalNames(list: readonly ListItem[]): string[] {
  const out: string[] = [];
  const declaration = (node: AnyNode) => {
    if (node.type === "VariableDeclaration" && node.kind !== "var") {
      for (const d of node.declarations) patternNames(d.id, out);
    } else if (
      (node.type === "FunctionDeclaration" || node.type === "ClassDeclaration") &&
      node.id
    ) {
      out.push(node.id.name);
    }
  };
  for (const statement of list) {
    if (statement.type === "ExportNamedDeclaration" && statement.declaration) {
      declaration(statement.declaration);
    } else if (statement.type === "ExportDefaultDeclaration") {
      declaration(statement.declaration as AnyNode);
    } else {
      declaration(statement as AnyNode);
    }
  }
  return out;
}

const unique = (names: readonly string[]) => [...new Set(names)];

function namesLiteral(names: readonly string[]): string {
  return JSON.stringify(names);
}

function gettersLiteral(names: readonly string[]): string {
  return `[${names.map((n) => `()=>${n}`).join(",")}]`;
}

function keyName(key: AnyNode, computed: boolean): string | undefined {
  if (computed) return key.type === "Literal" ? String(key.value) : undefined;
  if (key.type === "Identifier") return key.name;
  if (key.type === "PrivateIdentifier") return `#${key.name}`;
  if (key.type === "Literal") return String(key.value);
  return undefined;
}

/** A body that would stop parsing inside a `try` block (see the module comment). */
function needsNoFinally(fn: Fn): boolean {
  if (fn.body.type !== "BlockStatement") return false;
  const declared: string[] = [];
  for (const statement of fn.body.body) {
    if (statement.type === "FunctionDeclaration" && statement.id) declared.push(statement.id.name);
  }
  if (declared.length === 0) return false;
  if (new Set(declared).size !== declared.length) return true;
  const vars = new Set(varNames(fn.body as AnyNode));
  return declared.some((name) => vars.has(name));
}

class Instrumenter {
  private count = 0;

  constructor(
    private readonly ast: Program,
    private readonly editor: SourceEditor,
    private readonly file: string,
    private readonly hideImport: (source: string) => boolean,
  ) {}

  private nextFrame(): string {
    return `__hoist$f${this.count++}`;
  }

  private insert(pos: number, text: string, close = false): void {
    this.editor.insert(pos, text, close);
  }

  run(): void {
    const { ast } = this;
    if (ast.body.length === 0) return;
    const names: string[] = [];
    for (const statement of ast.body) {
      if (statement.type !== "ImportDeclaration") continue;
      if (this.hideImport(String(statement.source.value))) continue;
      for (const s of statement.specifiers) names.push(s.local.name);
    }
    names.push(...varNames(ast as AnyNode), ...lexicalNames(ast.body));
    const all = unique(names);
    const frame = this.nextFrame();
    this.insert(
      0,
      `const ${frame}=${T}.m(${JSON.stringify(this.file)},${namesLiteral(all)},${gettersLiteral(all)});`,
    );
    const ctx: Ctx = { frame, fn: frame };
    this.statementList(ast.body, ctx);
    const last = ast.body[ast.body.length - 1]!;
    this.insert(last.end, `;${T}.me(${frame});`);
  }

  // -------------------------------------------------------------------------
  // Statements
  // -------------------------------------------------------------------------

  private steppable(statement: AnyNode): boolean {
    switch (statement.type) {
      case "FunctionDeclaration":
      case "EmptyStatement":
      case "ImportDeclaration":
      case "ExportAllDeclaration":
      case "BlockStatement":
        return false;
      case "ExportNamedDeclaration":
        return !!statement.declaration && statement.declaration.type !== "FunctionDeclaration";
      case "ExportDefaultDeclaration":
        return statement.declaration.type !== "FunctionDeclaration";
      case "ExpressionStatement":
        return !("directive" in statement && statement.directive);
      default:
        return true;
    }
  }

  private step(node: AnyNode, ctx: Ctx, at = node): void {
    const { line, column } = at.loc!.start;
    this.insert(node.start, `${T}.s(${ctx.frame},${line},${column});`);
  }

  private statementList(list: readonly ListItem[], ctx: Ctx): void {
    for (const statement of list) {
      const node = statement as AnyNode;
      if (this.steppable(node)) this.step(node, ctx);
      this.statement(node, ctx);
    }
  }

  private newBlockFrame(pos: number, ctx: Ctx, label: string, names: readonly string[]): Ctx {
    const frame = this.nextFrame();
    this.insert(
      pos,
      `const ${frame}=${T}.b(${ctx.frame},${JSON.stringify(label)},${namesLiteral(names)},${gettersLiteral(names)});`,
    );
    return { ...ctx, frame };
  }

  private block(block: BlockStatement, ctx: Ctx, label: string, extra: readonly string[]): Ctx {
    const names = unique([...extra, ...lexicalNames(block.body)]);
    const inner = names.length > 0 ? this.newBlockFrame(block.start + 1, ctx, label, names) : ctx;
    this.statementList(block.body, inner);
    return inner;
  }

  /** A statement in a position that is not a list (if branches, loop bodies): add braces. */
  private sub(statement: AnyNode, ctx: Ctx): void {
    if (statement.type === "BlockStatement") {
      this.block(statement, ctx, "block", []);
      return;
    }
    if (statement.type === "EmptyStatement") return;
    // Closings are registered before the children's so they land outside them.
    this.insert(statement.start, "{");
    this.insert(statement.end, "}", true);
    this.step(statement, ctx);
    this.statement(statement, ctx);
  }

  /** A loop body: its own scope for `for (let ...)` names, and a step per iteration. */
  private loopBody(
    loop: AnyNode,
    body: AnyNode,
    ctx: Ctx,
    names: readonly string[],
    label: string,
  ) {
    const header = (inner: Ctx, pos: number) => {
      const { line, column } = loop.loc!.start;
      this.insert(pos, `${T}.s(${inner.frame},${line},${column});`);
    };
    if (body.type === "BlockStatement") {
      const all = unique([...names, ...lexicalNames(body.body)]);
      const inner = all.length > 0 ? this.newBlockFrame(body.start + 1, ctx, label, all) : ctx;
      header(inner, body.start + 1);
      this.statementList(body.body, inner);
      return;
    }
    this.insert(body.start, "{");
    this.insert(body.end, "}", true);
    const inner = names.length > 0 ? this.newBlockFrame(body.start, ctx, label, names) : ctx;
    header(inner, body.start);
    if (body.type !== "EmptyStatement") {
      this.step(body, inner);
      this.statement(body, inner);
    }
  }

  private statement(node: AnyNode, ctx: Ctx): void {
    switch (node.type) {
      case "BlockStatement":
        this.block(node, ctx, "block", []);
        return;
      case "IfStatement":
        this.expression(node.test, ctx);
        this.sub(node.consequent, ctx);
        if (node.alternate) this.sub(node.alternate, ctx);
        return;
      case "ForStatement": {
        const names =
          node.init?.type === "VariableDeclaration" && node.init.kind !== "var"
            ? node.init.declarations.flatMap((d) => patternNames(d.id))
            : [];
        if (node.init) this.visit(node.init, ctx);
        if (node.test) this.expression(node.test, ctx);
        if (node.update) this.expression(node.update, ctx);
        this.loopBody(node, node.body, ctx, names, "for loop");
        return;
      }
      case "ForInStatement":
      case "ForOfStatement": {
        const names =
          node.left.type === "VariableDeclaration" && node.left.kind !== "var"
            ? node.left.declarations.flatMap((d) => patternNames(d.id))
            : [];
        this.visit(node.left, ctx);
        this.expression(node.right, ctx);
        const label = node.type === "ForInStatement" ? "for...in loop" : "for...of loop";
        this.loopBody(node, node.body, ctx, names, label);
        return;
      }
      case "WhileStatement":
        this.expression(node.test, ctx);
        this.loopBody(node, node.body, ctx, [], "while loop");
        return;
      case "DoWhileStatement":
        this.loopBody(node, node.body, ctx, [], "do...while loop");
        this.expression(node.test, ctx);
        return;
      case "LabeledStatement": {
        // No step between a label and its statement (labels must stay attached to loops).
        let body: AnyNode = node.body;
        while (body.type === "LabeledStatement") body = body.body;
        if (body.type === "BlockStatement") this.block(body, ctx, "block", []);
        else this.statement(body, ctx);
        return;
      }
      case "TryStatement":
        this.block(node.block, ctx, "try", []);
        if (node.handler) {
          const names = node.handler.param ? patternNames(node.handler.param) : [];
          if (node.handler.param) this.visit(node.handler.param, ctx);
          this.block(node.handler.body, ctx, "catch", names);
        }
        if (node.finalizer) this.block(node.finalizer, ctx, "finally", []);
        return;
      case "SwitchStatement":
        this.expression(node.discriminant, ctx);
        for (const c of node.cases) {
          if (c.test) this.expression(c.test, ctx);
          this.statementList(c.consequent, ctx);
        }
        return;
      case "ReturnStatement":
        this.returnStatement(node, ctx);
        return;
      case "FunctionDeclaration":
        this.fn(node, ctx, node.id?.name ?? "default");
        return;
      case "ClassDeclaration":
        this.cls(node, ctx, node.id?.name ?? "default");
        return;
      case "VariableDeclaration":
        for (const d of node.declarations) {
          this.visit(d.id, ctx);
          if (d.init)
            this.expression(d.init, ctx, d.id.type === "Identifier" ? d.id.name : undefined);
        }
        return;
      case "ExportNamedDeclaration":
        if (node.declaration) this.statement(node.declaration, ctx);
        return;
      case "ExportDefaultDeclaration": {
        const d = node.declaration as AnyNode;
        if (d.type === "FunctionDeclaration") this.fn(d, ctx, d.id?.name ?? "default");
        else if (d.type === "ClassDeclaration") this.cls(d, ctx, d.id?.name ?? "default");
        else this.expression(d, ctx, "default");
        return;
      }
      case "ImportDeclaration":
      case "ExportAllDeclaration":
      case "EmptyStatement":
        return;
      default:
        for (const child of children(node)) this.visit(child, ctx);
    }
  }

  private returnStatement(node: AnyNode & { type: "ReturnStatement" }, ctx: Ctx): void {
    const { line } = node.loc!.start;
    const keywordEnd = node.start + "return".length;
    if (!node.argument) {
      this.insert(keywordEnd, ` ${T}.r(${ctx.fn},${line},void 0)`);
      return;
    }
    // Wrap everything between the keyword and the optional semicolon, parentheses included.
    const close = this.editor.source[node.end - 1] === ";" ? node.end - 1 : node.end;
    this.insert(keywordEnd, ` ${T}.r(${ctx.fn},${line},`);
    this.insert(close, ")", true);
    this.expression(node.argument, ctx);
  }

  // -------------------------------------------------------------------------
  // Functions and classes
  // -------------------------------------------------------------------------

  private fn(node: Fn & AnyNode, outer: Ctx, name: string): void {
    // Parameter defaults run in the parameter scope, which cannot see the body.
    for (const param of node.params) this.visit(param as AnyNode, outer);
    const frame = this.nextFrame();
    const ctx: Ctx = { frame, fn: frame };
    const line = node.loc!.start.line;
    const params = node.params.flatMap((p: Pattern) => patternNames(p));
    let flags = (node.async ? FN_ASYNC : 0) | (node.generator ? FN_GENERATOR : 0);

    if (node.body.type !== "BlockStatement") {
      // Concise arrow: `x => EXPR` becomes a block that returns EXPR through the recorder.
      const arrow = node as ArrowFunctionExpression & AnyNode;
      const from =
        arrow.params.length > 0 ? arrow.params[arrow.params.length - 1]!.end : arrow.start;
      const arrowAt = this.editor.source.indexOf("=>", from);
      const open = arrowAt + 2;
      const bodyLine = node.body.loc!.start.line;
      const endLine = node.loc!.end.line;
      this.insert(
        open,
        `{const ${frame}=${T}.fn(${outer.frame},${JSON.stringify(name)},${line},${endLine},${flags});` +
          `try{${T}.c(${frame},${namesLiteral(params)},${gettersLiteral(params)});return ${T}.r(${frame},${bodyLine},`,
      );
      this.insert(node.end, `)}finally{${T}.x(${frame})}}`, true);
      this.expression(node.body as AnyNode, ctx);
      return;
    }

    const body = node.body;
    const names = unique([...params, ...varNames(body as AnyNode), ...lexicalNames(body.body)]);
    const endLine = body.loc!.end.line;
    const noFinally = needsNoFinally(node);
    if (noFinally) flags |= FN_NO_FINALLY;
    const head = `const ${frame}=${T}.fn(${outer.frame},${JSON.stringify(name)},${line},${endLine},${flags});`;
    const call = `${T}.c(${frame},${namesLiteral(names)},${gettersLiteral(names)});`;
    const open = noFinally ? head + call : `${head}try{${call}`;
    const close = noFinally
      ? `;${T}.e(${frame});${T}.x(${frame});`
      : `;${T}.e(${frame})}finally{${T}.x(${frame})}`;
    if (body.end - 1 === body.start + 1) {
      // `{}`: one snippet, so the closing part cannot land before the opening one.
      this.insert(body.start + 1, open + close);
      return;
    }
    this.insert(body.start + 1, open);
    this.insert(body.end - 1, close, true);
    this.statementList(body.body, ctx);
  }

  private cls(
    node: (ClassDeclaration | ClassExpression | AnonymousClassDeclaration) & AnyNode,
    ctx: Ctx,
    name: string,
  ): void {
    if (node.superClass) this.expression(node.superClass as AnyNode, ctx);
    for (const element of node.body.body) {
      if (element.type === "MethodDefinition") {
        if (element.computed) this.expression(element.key as AnyNode, ctx);
        const key = keyName(element.key as AnyNode, element.computed) ?? "method";
        const label =
          element.kind === "constructor"
            ? `${name} (constructor)`
            : element.kind === "get"
              ? `get ${name}.${key}`
              : element.kind === "set"
                ? `set ${name}.${key}`
                : `${name}.${key}`;
        this.fn(element.value as Fn & AnyNode, ctx, label);
      } else if (element.type === "PropertyDefinition") {
        if (element.computed) this.expression(element.key as AnyNode, ctx);
        const key = keyName(element.key as AnyNode, element.computed) ?? "field";
        if (element.value) this.expression(element.value as AnyNode, ctx, `${name}.${key}`);
      } else if (element.type === "StaticBlock") {
        const open = this.editor.source.indexOf("{", element.start);
        const names = unique([...lexicalNames(element.body), ...varNames(element as AnyNode)]);
        const inner =
          names.length > 0 ? this.newBlockFrame(open + 1, ctx, "static block", names) : ctx;
        this.statementList(element.body, inner);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Expressions
  // -------------------------------------------------------------------------

  /** Visit any node: statements go through `statement`, everything else through `expression`. */
  private visit(node: AnyNode, ctx: Ctx): void {
    this.expression(node, ctx);
  }

  private expression(node: AnyNode, ctx: Ctx, name?: string): void {
    switch (node.type) {
      case "FunctionExpression":
        this.fn(node, ctx, node.id?.name ?? name ?? "anonymous");
        return;
      case "ArrowFunctionExpression":
        this.fn(node, ctx, name ?? "anonymous");
        return;
      case "ClassExpression":
        this.cls(node, ctx, node.id?.name ?? name ?? "anonymous");
        return;
      case "AwaitExpression": {
        const { line } = node.loc!.start;
        this.insert(node.start, `${T}.ar(${ctx.fn},`);
        this.insert(node.start + "await".length, ` ${T}.aw(${ctx.fn},${line},`);
        this.insert(node.end, "))", true);
        this.expression(node.argument, ctx);
        return;
      }
      case "YieldExpression": {
        const { line } = node.loc!.start;
        this.insert(node.start, `${T}.yr(${ctx.fn},`);
        if (node.argument) {
          const keywordEnd = node.delegate
            ? this.editor.source.indexOf("*", node.start + "yield".length) + 1
            : node.start + "yield".length;
          this.insert(keywordEnd, ` ${T}.yd(${ctx.fn},${line},`);
          this.insert(node.end, "))", true);
          this.expression(node.argument, ctx);
        } else {
          this.insert(node.end, ` ${T}.yd(${ctx.fn},${line},void 0))`, true);
        }
        return;
      }
      case "AssignmentExpression": {
        this.expression(node.left as AnyNode, ctx);
        const left = node.left as AnyNode;
        const inferred =
          left.type === "Identifier"
            ? left.name
            : left.type === "MemberExpression"
              ? keyName(left.property as AnyNode, left.computed)
              : undefined;
        this.expression(node.right, ctx, inferred);
        return;
      }
      case "AssignmentPattern":
        this.expression(node.left as AnyNode, ctx);
        this.expression(
          node.right,
          ctx,
          (node.left as AnyNode).type === "Identifier"
            ? (node.left as { name: string }).name
            : undefined,
        );
        return;
      case "Property": {
        if (node.computed) this.expression(node.key as AnyNode, ctx);
        const key = keyName(node.key as AnyNode, node.computed);
        const value = node.value as AnyNode;
        const label = node.kind === "get" ? `get ${key}` : node.kind === "set" ? `set ${key}` : key;
        this.expression(value, ctx, label);
        return;
      }
      case "CallExpression":
      case "NewExpression": {
        // Anonymous callbacks are named after what receives them: "then callback".
        this.expression(node.callee as AnyNode, ctx);
        const callee = node.callee as AnyNode;
        const calleeName =
          callee.type === "Identifier"
            ? callee.name
            : callee.type === "MemberExpression"
              ? keyName(callee.property as AnyNode, callee.computed)
              : undefined;
        for (const arg of node.arguments) {
          this.expression(arg as AnyNode, ctx, calleeName ? `${calleeName} callback` : undefined);
        }
        return;
      }
      case "Identifier":
      case "Literal":
      case "ThisExpression":
      case "Super":
      case "PrivateIdentifier":
      case "MetaProperty":
        return;
      default:
        if (
          LOOP_TYPES.has(node.type) ||
          node.type.endsWith("Statement") ||
          node.type === "VariableDeclaration"
        ) {
          this.statement(node, ctx);
          return;
        }
        for (const child of children(node)) this.expression(child, ctx);
    }
  }
}

const defaultHide = (source: string) => source.startsWith("hoist/");

/** Add the tracing edits for one parsed module to `editor` (used by the runner's linker). */
export function instrumentModule(
  ast: Program,
  editor: SourceEditor,
  file: string,
  options: InstrumentOptions = {},
): void {
  new Instrumenter(ast, editor, file, options.hideImport ?? defaultHide).run();
}

/** Parse and instrument a module's source in one step (tests and tools). */
export function instrumentSource(
  source: string,
  file = "main.js",
  options: InstrumentOptions = {},
): { code: string; edits: LineEdit[] } {
  const ast = parse(source, { ecmaVersion: "latest", sourceType: "module", locations: true });
  const editor = new SourceEditor(source);
  instrumentModule(ast, editor, file, options);
  const { code, edits } = editor.apply();
  return { code, edits };
}
