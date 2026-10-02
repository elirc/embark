/**
 * Loop guard (SPEC 4): every loop throws a friendly LoopGuardError once it has been running for
 * LOOP_GUARD_MS of wall-clock time.
 *
 * The transform parses with acorn and splices guard code into the original text (see
 * `edits.ts`) instead of regenerating the program, so every line keeps its number. For a loop
 *
 *     outer: for (let i = 0; i < n; i++) total += i;
 *
 * it produces (on the same line)
 *
 *     {const __hoist$t1=__hoist$lg.s();outer: for (let i = 0; i < n; i++) {if(__hoist$lg.n()-__hoist$t1>3000)__hoist$lg.t("main.js",1);total += i;}}
 *
 * - The start time lives in a block-scoped const per loop *entry*, so nested and recursive loops
 *   each keep their own clock.
 * - Labels stay attached to their loop: the wrapper block opens before the outermost label.
 * - Non-block bodies are wrapped in braces.
 * - `__hoist$lg` is defined by the sandbox runtime: `s()` reads the real clock (unaffected by the
 *   fake clock), `n()` the same, `t(file, line)` reports and throws. Once tripped, `s()` returns
 *   -Infinity so every later loop throws on its first iteration even if the learner caught it.
 */
import { parse, type Node, type Program } from "acorn";
import { GLOBALS, LOOP_GUARD_MS } from "./constants";
import { SourceEditor, lineStarts, positionAt, type LineEdit } from "./edits";
import { walk } from "./walk";

const LOOP_TYPES = new Set([
  "ForStatement",
  "ForInStatement",
  "ForOfStatement",
  "WhileStatement",
  "DoWhileStatement",
]);

type LoopNode = Node & { body: Node };

/** Add guard edits for every loop in `ast` to `editor`. Returns the number of loops guarded. */
export function addLoopGuards(ast: Program, editor: SourceEditor, file: string): number {
  const starts = lineStarts(editor.source);
  const lg = GLOBALS.loopGuard;
  const fileLiteral = JSON.stringify(file);
  let count = 0;

  walk(ast, (node, ancestors) => {
    if (!LOOP_TYPES.has(node.type)) return;
    const loop = node as LoopNode;
    count++;
    const id = `__hoist$t${count}`;

    // Wrap from the outermost label directly attached to this loop.
    let wrap: Node = loop;
    for (let i = ancestors.length - 1; i >= 0; i--) {
      const parent = ancestors[i]!;
      if (parent.type === "LabeledStatement") wrap = parent;
      else break;
    }
    const { line } = positionAt(starts, loop.start);
    const check = `if(${lg}.n()-${id}>${LOOP_GUARD_MS})${lg}.t(${fileLiteral},${line});`;

    editor.insert(wrap.start, `{const ${id}=${lg}.s();`);
    editor.insert(wrap.end, "}", true);
    const body = loop.body;
    if (body.type === "BlockStatement") {
      editor.insert(body.start + 1, check);
    } else {
      editor.insert(body.start, `{${check}`);
      editor.insert(body.end, "}", true);
    }
  });
  return count;
}

/**
 * Parse and guard a module in one step (used by tests and tools). `script` parses a function
 * body instead (top-level `return` allowed).
 */
export function loopGuard(
  source: string,
  file = "main.js",
  { script = false }: { script?: boolean } = {},
): { code: string; edits: LineEdit[] } {
  const ast = parse(source, {
    ecmaVersion: "latest",
    sourceType: "module",
    locations: true,
    allowReturnOutsideFunction: script,
  });
  const editor = new SourceEditor(source);
  addLoopGuards(ast, editor, file);
  const { code, edits } = editor.apply();
  return { code, edits };
}
