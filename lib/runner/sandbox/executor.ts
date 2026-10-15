/**
 * The sandbox executor: runs one prepared program in the current context (the console-mode
 * worker, or the dom/canvas frame) and answers eval requests afterwards.
 *
 * Everything that touches the platform comes through `ExecutorEnv`, so this file is unit-tested
 * in jsdom with fake module loading; `runtime.ts` supplies the real environment.
 *
 * Run sequence:
 *  1. Install shims: clock (real or fake), seeded Math.random, storage, mock fetch, network
 *     stubs, console capture, the transform globals (`__hoist$lg`, `__hoist$bind`,
 *     `__hoist$imp`, `__hoist$helper`), error and rejection listeners, helper environment.
 *  2. Report the program's syntax/link errors (then stop) and warnings.
 *  3. Create a blob URL per module, dependencies first, replacing link placeholders.
 *  4. Import the entries in order; report what they throw.
 *  5. Run after-main hooks (hoist/test) while settling timers and requests.
 *  6. Capture exports and top-level bindings; send `domSnapshot` (dom mode) and `done`.
 * The module stays alive for `evalRequest`s until the host tears the sandbox down.
 */
import {
  DEFAULT_TIMEOUT_MS,
  GLOBALS,
  MAX_CONSOLE_ENTRIES,
  MAX_HELPER_CALLS,
  PROTOCOL_VERSION,
  SETTLE_CAP_MS,
} from "../constants";
import type { PreparedProgram } from "../program";
import { deserialize, serialize } from "../serialize";
import type {
  CallOutcome,
  ConsoleEntry,
  ConsoleLevel,
  EvalOperation,
  HelperCall,
  HostMessage,
  RunRequest,
  RunResult,
  RuntimeError,
  RuntimeErrorKind,
  SandboxToHostMessage,
  SerializedValue,
} from "../types";
import { joinPath, dirname, isRelative } from "../paths";
import { createClock, type Clock, type RealTimers } from "./clock";
import { installConsole } from "./console";
import { dispatchDomEvent, MissingElementError, readProperties, snapshotHtml } from "./dom-events";
import { createMockFetch, type FetchFallback } from "./fetch";
import { neutralize } from "./neutralize";
import { installSeededRandom } from "./random";
import { LoopGuardError, ModuleTable, parseStack, toRuntimeError } from "./stack";
import { installTracer, type TracerHandle } from "@/lib/tracer/runtime";
import { createStorage, type StorageHandle } from "./storage";
import { setHelperEnv, type HelperLogLevel } from "@/lib/helpers/env";
import { getHelper, helperModuleSource, isHelperName, replayDrawings } from "@/lib/helpers";
import { setRecordSink } from "@/lib/helpers/record";

export interface ExecutorEnv {
  global: typeof globalThis;
  isWorker: boolean;
  document: Document | null;
  post(message: SandboxToHostMessage): void;
  createModuleUrl(code: string): string;
  importModule(url: string): Promise<Record<string, unknown>>;
  real: RealTimers;
  macrotask(): Promise<void>;
}

type Getters = Record<string, () => unknown>;

interface Scope {
  console: ConsoleEntry[];
  helperCalls: HelperCall[];
  errors: RuntimeError[];
}

type Mode = RunRequest["mode"];

function safeSerialize(value: unknown): SerializedValue {
  try {
    return serialize(value);
  } catch {
    return { type: "unknown", description: "[unreadable value]" };
  }
}

/** `getComputedStyle` values for the first match of each selector (unmatched ones omitted). */
export function computedStyles(
  doc: Document,
  request: Record<string, string[]>,
): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  const view = doc.defaultView;
  if (!view) return out;
  for (const [selector, properties] of Object.entries(request)) {
    let element: Element | null;
    try {
      element = doc.querySelector(selector);
    } catch {
      element = null;
    }
    if (!element) continue;
    const style = view.getComputedStyle(element);
    out[selector] = Object.fromEntries(properties.map((p) => [p, style.getPropertyValue(p)]));
  }
  return out;
}

function defineHidden(target: object, name: string, value: unknown): void {
  Object.defineProperty(target, name, {
    value,
    writable: false,
    configurable: false,
    enumerable: false,
  });
}

export class Executor {
  readonly table = new ModuleTable();
  private request?: RunRequest;
  private runId = "";
  private clock?: Clock;
  private startReal = 0;
  private readonly urls = new Map<string, string>();
  private readonly helperUrls = new Map<string, string>();
  private readonly namespaces = new Map<string, Record<string, unknown>>();
  /**
   * Content tooling pass 4 (additive): namespaces of linked modules that are not entries, read on
   * demand for `call` / `read` requests that name a `file`. Importing an already evaluated module
   * returns its namespace without running it again.
   */
  private readonly moduleNamespaces = new Map<string, Record<string, unknown>>();
  private readonly bindings = new Map<string, Getters>();
  private readonly consoleEntries: ConsoleEntry[] = [];
  private consoleCount = 0;
  private readonly helperCalls: HelperCall[] = [];
  private readonly errors: RuntimeError[] = [];
  private truncated = false;
  private scope: Scope | null = null;
  private inFlight = 0;
  private hooksRunning = false;
  private readonly afterMain: (() => Promise<void> | void)[] = [];
  private readonly fallbacks: FetchFallback[] = [];
  private readonly reported = new WeakSet<object>();
  private loopTripped = false;
  private local?: StorageHandle;
  private finished = false;
  private storagePosted = false;
  /** Milestone 7 (additive): the step-through recorder of a run with `trace: true`. */
  private tracer?: TracerHandle;

  constructor(private readonly env: ExecutorEnv) {}

  /** Announce readiness to the host. */
  start(mode: Mode): void {
    this.post({ v: PROTOCOL_VERSION, type: "ready", mode });
  }

  get isFinished(): boolean {
    return this.finished;
  }

  private post(message: SandboxToHostMessage): void {
    this.env.post(message);
  }

  handle(message: HostMessage): Promise<void> | void {
    switch (message.type) {
      case "ping":
        this.post({ v: PROTOCOL_VERSION, type: "pong", nonce: message.nonce });
        return;
      case "run":
        if (this.request) return; // one run per sandbox context
        return this.run(message.request, message.program);
      case "evalRequest":
        return this.evaluate(message.runId, message.callId, message.request);
      case "replay":
        replayDrawings();
        return;
    }
  }

  // -------------------------------------------------------------------------
  // Recording
  // -------------------------------------------------------------------------

  private elapsed(): number {
    return this.clock ? this.clock.elapsed() : 0;
  }

  /**
   * Milestone 7 (additive): where the learner's code called into the runtime, or null when it
   * did not. Skipping the runtime's own frames (its script, and anything not loaded as a
   * module), the first module frame must be a learner module (helper wrapper modules are not).
   * Lets the tracer's event-loop log leave out the runtime's and the helpers' own promise and
   * timer use, and say on which line a callback was scheduled.
   */
  private learnerCaller(): { file: string; line: number } | null {
    const frames = parseStack(new Error().stack);
    const own = frames[0]?.url;
    for (const frame of frames) {
      if (frame.url === own || !frame.url.startsWith("blob:")) continue;
      const mapped = this.table.mapFrame(frame);
      return mapped ? { file: mapped.file, line: mapped.line } : null;
    }
    return null;
  }

  private locate(): { file?: string; line?: number } {
    try {
      const frame = this.table.learnerFrames(new Error().stack)[0];
      return frame ? { file: frame.file, line: frame.line } : {};
    } catch {
      return {};
    }
  }

  /**
   * Milestone 12: one console argument, serialized, with stack text that mentions a learner
   * module's blob URL (`console.log(err.stack)`, a logged Error's `stack`) mapped to file names.
   */
  private readonly consoleArg = (value: unknown): SerializedValue =>
    this.table.mapSerialized(safeSerialize(value));

  /**
   * One console call. `where`: true to find the learner's call site from the stack, false for
   * none (runtime messages), or an explicit position.
   */
  consoleCall(
    level: ConsoleLevel,
    args: unknown[],
    where: boolean | { file?: string; line?: number } = true,
  ): void {
    const position = () => (where === true ? this.locate() : where === false ? {} : where);
    if (this.scope) {
      if (this.scope.console.length < MAX_CONSOLE_ENTRIES) {
        this.scope.console.push({
          level,
          args: args.map(this.consoleArg),
          at: this.elapsed(),
          ...position(),
        });
      }
      return;
    }
    if (this.consoleCount >= MAX_CONSOLE_ENTRIES) {
      this.truncated = true;
      return;
    }
    this.consoleCount++;
    const entry: ConsoleEntry = {
      level,
      args: args.map(this.consoleArg),
      at: this.elapsed(),
      ...position(),
    };
    this.consoleEntries.push(entry);
    this.post({ v: PROTOCOL_VERSION, type: "console", runId: this.runId, entry });
  }

  recordHelper(helper: string, fn: string, args: unknown[]): void {
    const call: HelperCall = { helper, fn, args: args.map(safeSerialize), at: this.elapsed() };
    if (this.scope) {
      if (this.scope.helperCalls.length < MAX_HELPER_CALLS) this.scope.helperCalls.push(call);
      return;
    }
    if (this.helperCalls.length >= MAX_HELPER_CALLS) {
      this.truncated = true;
      return;
    }
    this.helperCalls.push(call);
    this.post({ v: PROTOCOL_VERSION, type: "helperCall", runId: this.runId, call });
  }

  private addError(error: RuntimeError): void {
    if (this.scope) {
      this.scope.errors.push(error);
      return;
    }
    this.errors.push(error);
    this.tracer?.error(error);
    this.post({ v: PROTOCOL_VERSION, type: "error", runId: this.runId, error });
  }

  reportUncaught(thrown: unknown, kind?: RuntimeErrorKind): void {
    if (typeof thrown === "object" && thrown !== null) {
      if (this.reported.has(thrown)) return;
      this.reported.add(thrown);
    }
    this.addError(toRuntimeError(thrown, this.table, kind));
  }

  // -------------------------------------------------------------------------
  // Setup
  // -------------------------------------------------------------------------

  private install(request: RunRequest): void {
    const { env } = this;
    const g = env.global;
    const real = env.real;
    this.startReal = real.now();
    try {
      (Error as { stackTraceLimit?: number }).stackTraceLimit = 30;
    } catch {
      // read-only in some engines
    }

    const clock = createClock(Boolean(request.fakeClock), {
      real,
      macrotask: env.macrotask,
      onError: (error) => this.reportUncaught(error),
    });
    this.clock = clock;
    clock.install(g);
    if (request.seed !== undefined) installSeededRandom(g.Math, request.seed);

    this.local = createStorage(request.storage ?? {}, () => this.storageChanged());
    const session = createStorage();
    for (const [name, handle] of [
      ["localStorage", this.local],
      ["sessionStorage", session],
    ] as const) {
      try {
        Object.defineProperty(g, name, {
          get: () => handle.storage,
          configurable: true,
          enumerable: true,
        });
      } catch {
        // Not configurable here; the opaque origin still keeps the real storage unreachable.
      }
    }

    const mockFetch = createMockFetch({
      fixtures: request.fixtures ?? [],
      schedule: (ms, cb) => clock.schedule(ms, cb),
      onRequest: (method, path) => this.recordHelper("hoist/api", "fetch", [method, path]),
      track: { start: () => this.inFlight++, end: () => this.inFlight-- },
      fallbacks: () => this.fallbacks,
    });
    Object.defineProperty(g, "fetch", { value: mockFetch, writable: true, configurable: true });
    neutralize(g, { isWorker: env.isWorker });
    installConsole(g.console, (level, args) => this.consoleCall(level, args), {
      // Milestone 12: console.trace() prints the call site's learner frames.
      captureTrace: () => this.table.traceLines(new Error().stack),
    });

    defineHidden(g, GLOBALS.loopGuard, {
      s: () => (this.loopTripped ? -Infinity : real.now()),
      n: () => real.now(),
      t: (file: string, line: number) => {
        const error = new LoopGuardError(file, line);
        if (!this.loopTripped) {
          this.loopTripped = true;
          this.addError(toRuntimeError(error, this.table));
        }
        this.reported.add(error);
        throw error;
      },
    });
    defineHidden(g, GLOBALS.bind, (id: string, getters: Getters) => {
      this.bindings.set(id, getters);
    });
    defineHidden(
      g,
      GLOBALS.dynamicImport,
      (importer: string) => (spec: unknown) => this.dynamicImport(importer, spec),
    );
    defineHidden(g, GLOBALS.helper, (name: string) => getHelper(name));
    // Milestone 7 (additive): step-through recording (lib/tracer). The prepared program was
    // instrumented by the host; the recorder streams `trace` messages and patches timers and
    // promises (after the clock shims) to log the event loop.
    if (request.trace) {
      this.tracer = installTracer(g, {
        post: (batch) =>
          this.post({ v: PROTOCOL_VERSION, type: "trace", runId: this.runId, batch }),
        consoleCount: () => this.consoleCount,
        now: () => this.elapsed(),
        learnerCaller: () => this.learnerCaller(),
      });
    }

    setRecordSink((helper, fn, args) => this.recordHelper(helper, fn, args));
    setHelperEnv({
      mode: request.mode,
      document: env.document,
      animate: request.animate ?? true,
      animationSpeed: request.animationSpeed ?? 1,
      requestFrame: real.requestAnimationFrame,
      now: () => real.now(),
      delay: (ms) => new Promise((resolve) => real.setTimeout(resolve, ms)),
      afterMain: (hook) => this.afterMain.push(hook),
      log: (level: HelperLogLevel, args) => this.consoleCall(level, args, false),
      fetch: (input, init) => (g.fetch as typeof fetch)(input, init),
      addFetchFallback: (fallback) => this.fallbacks.push(fallback),
    });

    g.addEventListener?.("error", (event: Event) => {
      const e = event as ErrorEvent;
      e.preventDefault?.();
      this.reportUncaught(e.error ?? new Error(e.message || "Unknown error"));
    });
    g.addEventListener?.("unhandledrejection", (event: Event) => {
      const e = event as PromiseRejectionEvent;
      e.preventDefault?.();
      this.reportUncaught(e.reason, "unhandledRejection");
    });

    const doc = env.document;
    if (doc && doc.defaultView) {
      const view = doc.defaultView;
      view.addEventListener("click", (event) => {
        const anchor = (event.target as Element | null)?.closest?.("a[href]");
        const href = anchor?.getAttribute("href") ?? "";
        if (!anchor || href.startsWith("#") || event.defaultPrevented) return;
        event.preventDefault();
        this.consoleCall(
          "warn",
          [`Links do not open in the preview (clicked a link to "${href}").`],
          false,
        );
      });
      view.addEventListener("submit", (event) => {
        if (event.defaultPrevented) return;
        event.preventDefault();
        this.consoleCall(
          "warn",
          [
            "The form was submitted, which would reload the page. Call event.preventDefault() in your submit handler to keep the page as it is.",
          ],
          false,
        );
      });
    }
  }

  private storageChanged(): void {
    if (!this.finished || this.storagePosted) return;
    this.storagePosted = true;
    queueMicrotask(() => {
      this.storagePosted = false;
      if (this.local) {
        this.post({
          v: PROTOCOL_VERSION,
          type: "storage",
          runId: this.runId,
          storage: this.local.snapshot(),
        });
      }
    });
  }

  // -------------------------------------------------------------------------
  // Linking and running
  // -------------------------------------------------------------------------

  private helperUrl(name: string): string {
    let url = this.helperUrls.get(name);
    if (!url) {
      if (!isHelperName(name)) throw new Error(`There is no helper called "${name}".`);
      url = this.env.createModuleUrl(helperModuleSource(name, GLOBALS.helper));
      this.helperUrls.set(name, url);
    }
    return url;
  }

  private link(program: PreparedProgram): void {
    for (const mod of program.modules) {
      let code = mod.code;
      const edits = mod.edits.map((e) => [...e] as typeof e);
      for (const link of [...mod.links].sort((a, b) => b.start - a.start)) {
        const url =
          link.kind === "helper" ? this.helperUrl(link.target) : this.urls.get(link.target);
        if (!url)
          throw new Error(`Internal: module "${link.target}" was not linked before "${mod.id}".`);
        const literal = JSON.stringify(url);
        code = code.slice(0, link.start) + literal + code.slice(link.end);
        const edit = edits[link.edit];
        if (edit) edit[3] = literal.length;
      }
      const url = this.env.createModuleUrl(code);
      this.urls.set(mod.id, url);
      this.table.add(url, { file: mod.file, edits });
    }
  }

  /**
   * The browser's own wording for a syntax error the host's parser (acorn) found, such as
   * "missing ) after argument list" instead of acorn's "Unexpected token" (DECISIONS.md,
   * "Content tooling pass"). The learner's file is imported as a blob module that starts with an
   * import that can never resolve: the engine parses the whole module (and reports a
   * SyntaxError) before it resolves imports, and when the code parses after all nothing runs.
   * Line and column stay acorn's. Undefined when the engine gives no SyntaxError in time.
   */
  private async engineSyntaxMessage(file: string | undefined): Promise<string | undefined> {
    const source = file && /\.m?js$/i.test(file) ? this.request?.files[file] : undefined;
    if (source === undefined || source.startsWith("#!")) return undefined;
    try {
      const url = this.env.createModuleUrl(`import "hoist-syntax-probe";${source}`);
      const outcome = await Promise.race([
        this.env.importModule(url).then(
          () => undefined,
          (error: unknown) => error,
        ),
        new Promise<undefined>((resolve) =>
          this.env.real.setTimeout(() => resolve(undefined), 1500),
        ),
      ]);
      const e = outcome as { name?: unknown; message?: unknown } | undefined;
      return e?.name === "SyntaxError" && typeof e.message === "string" && e.message.trim() !== ""
        ? e.message
        : undefined;
    } catch {
      return undefined;
    }
  }

  private dynamicImport(importer: string, spec: unknown): Promise<unknown> {
    const s = String(spec);
    try {
      if (s.startsWith("hoist/")) return this.env.importModule(this.helperUrl(s));
      if (isRelative(s)) {
        const path = joinPath(dirname(importer), s);
        const url = path ? this.urls.get(path) : undefined;
        if (url) return this.env.importModule(url);
        return Promise.reject(
          new TypeError(
            `Cannot import "${s}": Hoist only loads files your code imports by name, like import("./data.js").`,
          ),
        );
      }
    } catch (error) {
      return Promise.reject(error);
    }
    return Promise.reject(
      new TypeError(
        `Cannot import "${s}". Hoist can only import your own files (like "./utils.js") and hoist/ helpers.`,
      ),
    );
  }

  /** dom mode: make page-script functions reachable from inline handlers (onclick="go()"). */
  private mirrorToWindow(id: string): void {
    const getters = this.bindings.get(id);
    const g = this.env.global;
    if (!getters) return;
    for (const [name, get] of Object.entries(getters)) {
      if (name in g) continue;
      try {
        Object.defineProperty(g, name, { get, configurable: true, enumerable: false });
      } catch {
        // ignore
      }
    }
  }

  private async run(request: RunRequest, program?: PreparedProgram): Promise<void> {
    this.request = request;
    this.runId = request.id;
    this.install(request);
    const prepared: PreparedProgram = program ?? {
      modules: [],
      entries: [],
      errors: [],
      warnings: [],
    };

    for (const w of prepared.warnings) {
      const where: { file?: string; line?: number } = {};
      if (w.file) where.file = w.file;
      if (w.line) where.line = w.line;
      this.consoleCall("warn", [w.message], where);
    }

    if (prepared.errors.length > 0) {
      for (const e of prepared.errors) {
        const engine =
          e.kind === "syntax" && e.name === "SyntaxError"
            ? await this.engineSyntaxMessage(e.file)
            : undefined;
        const error: RuntimeError = { kind: e.kind, name: e.name, message: engine ?? e.message };
        if (e.file) error.file = e.file;
        if (e.line) error.line = e.line;
        if (e.column) error.column = e.column;
        this.addError(error);
      }
      await this.finish();
      return;
    }

    try {
      this.link(prepared);
    } catch (error) {
      this.reportUncaught(error);
      await this.finish();
      return;
    }

    const timeoutMs = request.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    // Leave time to send the result before the host's own timeout.
    const remaining = () => Math.max(0, this.startReal + timeoutMs - 400 - this.env.real.now());
    for (const id of prepared.entries) {
      const url = this.urls.get(id);
      if (!url) continue;
      const loading = this.env.importModule(url).then(
        (ns) => {
          this.namespaces.set(id, ns);
        },
        (error: unknown) => this.reportUncaught(error),
      );
      const settled = await this.clock!.waitFor(loading, remaining());
      if (request.mode === "dom") this.mirrorToWindow(id);
      if (!settled) {
        this.addError({
          kind: "timeout",
          name: "TimeoutError",
          message:
            "Your code was still waiting (with await) when the time ran out. Check that every promise you await eventually settles.",
        });
        await this.finish();
        return;
      }
    }

    this.hooksRunning = true;
    const hooks = (async () => {
      for (const hook of this.afterMain.splice(0)) {
        try {
          await hook();
        } catch (error) {
          this.reportUncaught(error);
        }
      }
      this.hooksRunning = false;
    })();
    // Settle for at most SETTLE_CAP_MS, and never past the run's deadline.
    await this.clock!.settle(
      () => this.inFlight > 0 || this.hooksRunning,
      Math.min(SETTLE_CAP_MS, remaining()),
    );
    if (!this.hooksRunning) await hooks;
    await this.finish();
  }

  private capture(): {
    exports: Record<string, SerializedValue>;
    globals: Record<string, SerializedValue>;
  } {
    const exports: Record<string, SerializedValue> = {};
    const globals: Record<string, SerializedValue> = {};
    for (const ns of this.namespaces.values()) {
      for (const key of Object.keys(ns)) {
        try {
          exports[key] = safeSerialize(ns[key]);
        } catch {
          // an export still in its temporal dead zone
        }
      }
    }
    for (const id of this.request ? this.entryIds() : []) {
      const getters = this.bindings.get(id);
      if (!getters) continue;
      for (const [name, get] of Object.entries(getters)) {
        try {
          globals[name] = safeSerialize(get());
        } catch {
          // not initialised (the module threw first)
        }
      }
    }
    return { exports, globals };
  }

  private entryIds(): string[] {
    return [...this.bindings.keys()];
  }

  private async finish(): Promise<void> {
    const { exports, globals } = this.capture();
    const request = this.request!;
    const result: RunResult = {
      id: request.id,
      ok: this.errors.length === 0,
      console: [...this.consoleEntries],
      errors: [...this.errors],
      helperCalls: [...this.helperCalls],
      exports,
      globals,
      durationMs: Math.max(0, this.env.real.now() - this.startReal),
    };
    if (this.truncated) result.truncated = true;
    if (this.local) result.storage = this.local.snapshot();
    const doc = this.env.document;
    if (request.mode === "dom" && doc) {
      const html = snapshotHtml(doc);
      result.dom = { html };
      this.post({
        v: PROTOCOL_VERSION,
        type: "domSnapshot",
        runId: this.runId,
        html,
        console: [],
        errors: [],
      });
    }
    this.tracer?.finish();
    this.finished = true;
    this.post({ v: PROTOCOL_VERSION, type: "done", runId: this.runId, result });
  }

  // -------------------------------------------------------------------------
  // Eval
  // -------------------------------------------------------------------------

  private lookup(name: string): { found: boolean; value?: unknown } {
    for (const ns of this.namespaces.values()) {
      if (Object.prototype.hasOwnProperty.call(ns, name)) return { found: true, value: ns[name] };
    }
    for (const getters of this.bindings.values()) {
      if (Object.prototype.hasOwnProperty.call(getters, name))
        return { found: true, value: getters[name]!() };
    }
    return { found: false };
  }

  /** The linked module id a check's `file` names (`./utils.js` and `utils.js` both work). */
  private moduleId(file: string): string | undefined {
    const wanted = file.replace(/^(?:\.\/)+/, "");
    for (const id of this.urls.keys()) {
      if (id === wanted || id.replace(/^(?:\.\/)+/, "") === wanted) return id;
    }
    return undefined;
  }

  /**
   * Content tooling pass 4: the exports of one linked module (plus its top-level bindings when
   * it is an entry). Throws a ReferenceError for a file the program does not load.
   */
  private async lookupIn(file: string, name: string): Promise<{ found: boolean; value?: unknown }> {
    const id = this.moduleId(file);
    const url = id === undefined ? undefined : this.urls.get(id);
    if (id === undefined || !url) {
      const loaded = [...this.urls.keys()].filter((k) => !k.includes("#"));
      throw new ReferenceError(
        `There is no file called "${file}" in this program${
          loaded.length > 0 ? ` (it loads ${loaded.join(", ")})` : ""
        }.`,
      );
    }
    let ns = this.namespaces.get(id) ?? this.moduleNamespaces.get(id);
    if (!ns) {
      ns = await this.env.importModule(url);
      this.moduleNamespaces.set(id, ns);
    }
    if (Object.prototype.hasOwnProperty.call(ns, name)) return { found: true, value: ns[name] };
    const getters = this.bindings.get(id);
    if (getters && Object.prototype.hasOwnProperty.call(getters, name)) {
      return { found: true, value: getters[name]!() };
    }
    return { found: false };
  }

  private async resolvePath(path: string, file?: string): Promise<{ fn: unknown; self: unknown }> {
    const [root, ...rest] = path.split(".");
    const hit = file === undefined ? this.lookup(root!) : await this.lookupIn(file, root!);
    if (!hit.found) {
      throw new ReferenceError(
        file === undefined
          ? `There is no function or variable called "${root}" at the top level of your code.`
          : `There is no export called "${root}" in ${file}.`,
      );
    }
    let self: unknown = undefined;
    let value = hit.value;
    let walked = root!;
    for (const key of rest) {
      if (value === null || value === undefined) {
        throw new TypeError(`Cannot read "${key}" because ${walked} is ${String(value)}.`);
      }
      self = value;
      value = (value as Record<string, unknown>)[key];
      walked += `.${key}`;
    }
    return { fn: value, self };
  }

  private async settleValue(value: unknown): Promise<unknown> {
    if (!value || typeof (value as Promise<unknown>).then !== "function") return value;
    let result: unknown;
    let failed = false;
    const settled = Promise.resolve(value as Promise<unknown>).then(
      (v) => {
        result = v;
      },
      (e: unknown) => {
        failed = true;
        result = e;
      },
    );
    const timeoutMs = this.request?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    if (!(await this.clock!.waitFor(settled, timeoutMs))) {
      const error = new Error(
        `The function returned a promise that did not settle within ${timeoutMs / 1000} seconds.`,
      );
      error.name = "TimeoutError";
      throw error;
    }
    if (failed) throw result;
    return result;
  }

  private async evaluate(runId: string, callId: string, op: EvalOperation): Promise<void> {
    if (runId !== this.runId || !this.finished) {
      const error: RuntimeError = {
        kind: "runtime",
        name: "Error",
        message: "The sandbox has no finished run with that id.",
      };
      if (op.op === "call") {
        this.post({
          v: PROTOCOL_VERSION,
          type: "callResult",
          runId,
          callId,
          outcome: { ok: false, error },
          console: [],
          helperCalls: [],
        });
      } else if (op.op === "read") {
        this.post({ v: PROTOCOL_VERSION, type: "evalResult", runId, callId, found: false });
      } else {
        this.post({
          v: PROTOCOL_VERSION,
          type: "domSnapshot",
          runId,
          callId,
          html: "",
          console: [],
          errors: [error],
        });
      }
      return;
    }

    const scope: Scope = { console: [], helperCalls: [], errors: [] };
    this.loopTripped = false;
    if (op.op === "read") {
      let reply: { found: boolean; value?: SerializedValue };
      try {
        const hit =
          op.file === undefined ? this.lookup(op.name) : await this.lookupIn(op.file, op.name);
        reply = hit.found ? { found: true, value: safeSerialize(hit.value) } : { found: false };
      } catch {
        reply = { found: false };
      }
      this.post({ v: PROTOCOL_VERSION, type: "evalResult", runId, callId, ...reply });
      return;
    }

    this.scope = scope;
    if (op.op === "call") {
      let outcome: CallOutcome;
      try {
        const { fn, self } = await this.resolvePath(op.fn, op.file);
        if (typeof fn !== "function") {
          throw new TypeError(`"${op.fn}" is not a function, so it cannot be called.`);
        }
        const value = await this.settleValue(
          (fn as (...a: unknown[]) => unknown).apply(self, op.args.map(deserialize)),
        );
        outcome = { ok: true, value: safeSerialize(value) };
      } catch (error) {
        outcome = { ok: false, error: toRuntimeError(error, this.table) };
      }
      this.scope = null;
      this.post({
        v: PROTOCOL_VERSION,
        type: "callResult",
        runId,
        callId,
        outcome,
        console: scope.console,
        helperCalls: scope.helperCalls,
      });
      return;
    }

    const doc = this.env.document;
    if (!doc) {
      scope.errors.push({
        kind: "runtime",
        name: "Error",
        message: "There is no page to send events to in console mode.",
      });
    } else {
      for (const event of op.events) {
        try {
          await dispatchDomEvent(event, {
            document: doc,
            advance: (ms) => this.clock!.advance(ms),
            flush: async () => {
              await this.env.macrotask();
              await this.env.macrotask();
            },
          });
        } catch (error) {
          if (error instanceof MissingElementError) {
            scope.errors.push({ kind: "runtime", name: "Error", message: error.message });
          } else {
            this.reportUncaught(error);
          }
        }
      }
      // Content tooling pass 4: `settle: false` snapshots at once (timers and in-flight mock
      // requests stay pending), so a mid-request page is observable.
      if (op.settle !== false) await this.clock!.settle(() => this.inFlight > 0);
    }
    this.scope = null;
    const styles = doc && op.styles ? computedStyles(doc, op.styles) : undefined;
    // Content tooling pass 3 (additive): live properties and the storage after the events.
    let props: Record<string, Record<string, SerializedValue>> | undefined;
    if (doc && op.props) {
      props = {};
      for (const [selector, values] of Object.entries(readProperties(doc, op.props))) {
        props[selector] = Object.fromEntries(
          Object.entries(values).map(([name, value]) => [name, safeSerialize(value)]),
        );
      }
    }
    this.post({
      v: PROTOCOL_VERSION,
      type: "domSnapshot",
      runId,
      callId,
      html: doc ? snapshotHtml(doc) : "",
      console: scope.console,
      errors: scope.errors,
      ...(styles ? { styles } : {}),
      ...(props ? { props } : {}),
      ...(this.local ? { storage: this.local.snapshot() } : {}),
      // Content tooling pass 4: every helper call since the run started.
      helperCalls: [...this.helperCalls, ...scope.helperCalls],
    });
  }
}
