/**
 * A Node `vm`-based `Sandbox` for unit tests of the checker and the validator's execution pass.
 * It is NOT the product runner (that is milestone 2's worker/iframe sandbox) and is not secure;
 * it only runs trusted test content well enough to exercise the checker end to end:
 *
 * - console and canvas modes, one entry file, ES module syntax (imports from `hoist/*` helpers
 *   become recording stubs; `export` is stripped and the names become exports);
 * - console capture, helper-call recording, top-level bindings (`globals`), `exports`;
 * - `eval` `call` and `read`; DOM events are not supported;
 * - syntax errors (acorn), runtime errors with line numbers, a synchronous timeout;
 * - a plain `localStorage` (getItem/setItem/removeItem/clear) seeded from `request.storage`,
 *   returned as `RunResult.storage` (content tooling pass 3).
 *
 * `hoist/test` is emulated closely enough for the `tests` check: `test(name, fn)` and
 * `expect(actual).toBe(expected)` / `.toEqual(expected)`, recording `testResult` and `summary`.
 */
import vm from "node:vm";
import { parse, type AnyNode, type Program } from "acorn";
import type { RunMode } from "@/lib/content/schemas";
import type { EvalReply, Sandbox } from "@/lib/runner";
import { deserialize, serialize } from "@/lib/runner/serialize";
import type {
  ConsoleEntry,
  EvalOperation,
  HelperCall,
  RunRequest,
  RunResult,
  RuntimeError,
} from "@/lib/runner/types";
import { patternNames } from "@/lib/checker/parse";

interface LiveRun {
  scope: (name: string) => unknown;
  console: ConsoleEntry[];
  helperCalls: HelperCall[];
}

const isThenable = (v: unknown): v is PromiseLike<unknown> =>
  !!v && typeof (v as { then?: unknown }).then === "function";

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function toRuntimeError(error: unknown, file: string): RuntimeError {
  const e = (error ?? {}) as { name?: string; message?: string; stack?: string; code?: string };
  const name = typeof e.name === "string" ? e.name : "Error";
  const message = typeof e.message === "string" ? e.message : String(error);
  const at = new RegExp(`${file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:(\\d+):(\\d+)`).exec(
    e.stack ?? "",
  );
  const out: RuntimeError = {
    kind: /Script execution timed out/.test(message)
      ? "timeout"
      : /Maximum call stack size exceeded/.test(message)
        ? "stackOverflow"
        : "runtime",
    name,
    message,
    file,
  };
  if (at) {
    out.line = Number(at[1]);
    out.column = Number(at[2]);
  }
  return out;
}

export function createVmSandbox(mode: RunMode): Sandbox {
  const runs = new Map<string, LiveRun>();
  let disposed = false;

  return {
    mode,

    async run(request: RunRequest): Promise<RunResult> {
      if (disposed) throw new Error("sandbox disposed");
      const started = Date.now();
      const file = request.entry;
      const source = request.files[file] ?? "";
      const consoleEntries: ConsoleEntry[] = [];
      const helperCalls: HelperCall[] = [];
      const errors: RuntimeError[] = [];
      const stored = new Map(Object.entries(request.storage ?? {}));
      const localStorage = {
        getItem: (k: string) => (stored.has(String(k)) ? stored.get(String(k))! : null),
        setItem: (k: string, v: unknown) => void stored.set(String(k), String(v)),
        removeItem: (k: string) => void stored.delete(String(k)),
        clear: () => stored.clear(),
        get length() {
          return stored.size;
        },
      };
      const result = (extra: Partial<RunResult> = {}): RunResult => ({
        id: request.id,
        ok: errors.length === 0,
        console: consoleEntries,
        errors,
        helperCalls,
        exports: {},
        globals: {},
        durationMs: Date.now() - started,
        storage: Object.fromEntries(stored),
        ...extra,
      });
      if (mode === "dom") {
        errors.push({
          kind: "runtime",
          name: "Error",
          message: "vm sandbox: dom mode unsupported",
        });
        return result();
      }

      let ast: Program;
      try {
        ast = parse(source, { ecmaVersion: "latest", sourceType: "module", locations: true });
      } catch (error) {
        const e = error as { message: string; loc?: { line: number; column: number } };
        errors.push({
          kind: "syntax",
          name: "SyntaxError",
          message: e.message.replace(/ \(\d+:\d+\)$/, ""),
          file,
          ...(e.loc ? { line: e.loc.line, column: e.loc.column + 1 } : {}),
        });
        return result();
      }

      // Rewrite: blank out imports, strip `export`, remember names.
      const chars = [...source];
      const blank = (start: number, end: number) => {
        for (let i = start; i < end; i++) if (chars[i] !== "\n") chars[i] = " ";
      };
      const bindings: string[] = [];
      const exportNames: string[] = [];
      const helperBindings: string[] = [];
      const helperObjects: Record<string, Record<string, unknown>> = {};
      const record = (helper: string, fn: string, args: unknown[]) =>
        helperCalls.push({ helper, fn, args: args.map((a) => serialize(a)), at: 0 });

      const testState = { passed: 0, failed: 0, pending: [] as Promise<void>[] };
      const helperModule = (helper: string): Record<string, unknown> => {
        if (helperObjects[helper]) return helperObjects[helper]!;
        let mod: Record<string, unknown>;
        if (helper === "hoist/test") {
          const expect = (actual: unknown) => ({
            toBe(expected: unknown) {
              if (!Object.is(actual, expected)) {
                throw new Error(`expected ${String(expected)} but got ${String(actual)}`);
              }
            },
            toEqual(expected: unknown) {
              if (JSON.stringify(actual) !== JSON.stringify(expected)) {
                throw new Error(
                  `expected ${JSON.stringify(expected)} but got ${JSON.stringify(actual)}`,
                );
              }
            },
          });
          const test = (name: string, fn: () => unknown) => {
            const finish = (ok: boolean, message: string) => {
              if (ok) testState.passed += 1;
              else testState.failed += 1;
              record("hoist/test", "testResult", [name, ok, message]);
            };
            try {
              const out = fn();
              if (isThenable(out)) {
                testState.pending.push(
                  Promise.resolve(out).then(
                    () => finish(true, ""),
                    (e: unknown) => finish(false, (e as Error)?.message ?? String(e)),
                  ),
                );
              } else finish(true, "");
            } catch (e) {
              finish(false, (e as Error)?.message ?? String(e));
            }
          };
          mod = { test, expect };
        } else {
          mod = new Proxy(
            {},
            {
              get: (_t, fn) =>
                typeof fn === "string"
                  ? (...args: unknown[]) => {
                      record(helper, fn, args);
                    }
                  : undefined,
            },
          );
        }
        helperObjects[helper] = mod;
        return mod;
      };

      for (const node of ast.body as AnyNode[]) {
        if (node.type === "ImportDeclaration") {
          const spec = String(node.source.value);
          if (!spec.startsWith("hoist/")) {
            errors.push({
              kind: "runtime",
              name: "Error",
              message: `Cannot find module "${spec}"`,
              file,
              line: node.loc?.start.line,
            });
            return result();
          }
          for (const s of node.specifiers) {
            if (s.type === "ImportSpecifier") {
              const imported =
                s.imported.type === "Identifier" ? s.imported.name : String(s.imported.value);
              helperBindings.push(
                `const ${s.local.name} = __hoist.helper(${JSON.stringify(spec)})[${JSON.stringify(imported)}];`,
              );
            } else {
              helperBindings.push(
                `const ${s.local.name} = __hoist.helper(${JSON.stringify(spec)});`,
              );
            }
          }
          blank(node.start, node.end);
          continue;
        }
        let decl: AnyNode = node;
        if (node.type === "ExportNamedDeclaration" && node.declaration) {
          blank(node.start, node.declaration.start);
          decl = node.declaration;
        }
        if (decl.type === "VariableDeclaration") {
          for (const d of decl.declarations) bindings.push(...patternNames(d.id));
          if (decl !== node)
            for (const d of decl.declarations) exportNames.push(...patternNames(d.id));
        } else if (
          (decl.type === "FunctionDeclaration" || decl.type === "ClassDeclaration") &&
          decl.id
        ) {
          bindings.push(decl.id.name);
          if (decl !== node) exportNames.push(decl.id.name);
        }
      }

      const sink =
        (level: ConsoleEntry["level"]) =>
        (...args: unknown[]) => {
          consoleEntries.push({ level, args: args.map((a) => serialize(a)) });
        };
      const live: LiveRun = { scope: () => undefined, console: consoleEntries, helperCalls };
      const hoist = {
        helper: helperModule,
        set scope(fn: (name: string) => unknown) {
          live.scope = fn;
        },
      };
      const context = vm.createContext({
        console: {
          log: sink("log"),
          info: sink("info"),
          warn: sink("warn"),
          error: sink("error"),
          table: sink("table"),
        },
        __hoist: hoist,
        localStorage,
      });
      if (request.seed !== undefined) {
        const random = seeded(request.seed);
        vm.runInContext("Math", context).random = random;
      }

      const prefix = `(async function () { "use strict"; ${helperBindings.join(" ")} __hoist.scope = (__n) => eval(__n);\n`;
      const code = `${prefix}${chars.join("")}\n})()`;
      try {
        const script = new vm.Script(code, { filename: file, lineOffset: -1 });
        const promise = script.runInContext(context, {
          timeout: request.timeoutMs ?? 2_000,
        }) as Promise<unknown>;
        await promise;
        await Promise.all(testState.pending);
      } catch (error) {
        errors.push(toRuntimeError(error, file));
      }
      if (helperObjects["hoist/test"]) {
        await Promise.all(testState.pending).catch(() => {});
        record("hoist/test", "summary", [testState.passed, testState.failed]);
      }

      const read = (name: string) => {
        try {
          return { ok: true as const, value: live.scope(name) };
        } catch {
          return { ok: false as const };
        }
      };
      const globals: RunResult["globals"] = {};
      for (const name of bindings) {
        const v = read(name);
        if (v.ok) globals[name] = serialize(v.value);
      }
      const exports: RunResult["exports"] = {};
      for (const name of exportNames) {
        const v = read(name);
        if (v.ok) exports[name] = serialize(v.value);
      }
      runs.clear();
      runs.set(request.id, live);
      return result({ globals, exports });
    },

    async eval(runId: string, op: EvalOperation): Promise<EvalReply> {
      const live = runs.get(runId);
      if (!live) throw new Error(`run ${runId} is gone`);
      if (op.op === "read") {
        try {
          return { op: "read", found: true, value: serialize(live.scope(op.name)) };
        } catch {
          return { op: "read", found: false };
        }
      }
      if (op.op === "domEvents") throw new Error("vm sandbox: dom events unsupported");
      const consoleStart = live.console.length;
      const callsStart = live.helperCalls.length;
      const reply = (outcome: Extract<EvalReply, { op: "call" }>["outcome"]): EvalReply => ({
        op: "call",
        outcome,
        console: live.console.slice(consoleStart),
        helperCalls: live.helperCalls.slice(callsStart),
      });
      try {
        const parts = op.fn.split(".");
        let target: unknown = live.scope(parts[0]!);
        let self: unknown;
        for (const p of parts.slice(1)) {
          self = target;
          target = (target as Record<string, unknown>)[p];
        }
        if (typeof target !== "function") {
          throw new TypeError(`${op.fn} is not a function`);
        }
        let value = (target as (...a: unknown[]) => unknown).apply(self, op.args.map(deserialize));
        if (isThenable(value)) value = await value;
        return reply({ ok: true, value: serialize(value) });
      } catch (error) {
        return reply({ ok: false, error: toRuntimeError(error, "main.js") });
      }
    },

    dispose() {
      disposed = true;
      runs.clear();
    },
  };
}
