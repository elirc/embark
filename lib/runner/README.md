# The code runner

Runs learner files in a browser sandbox and reports console output, errors, helper calls,
exports, top-level bindings, the page and a canvas description (SPEC 4, "Code runner"). Learner
code never reaches the server.

```ts
import { createSandbox } from "@/lib/runner";

const sandbox = createSandbox("console"); // or "dom" / "canvas", optionally { container }
const result = await sandbox.run(
  {
    id: crypto.randomUUID(),
    mode: "console",
    files: { "main.js": "console.log(1 + 1);" },
    entry: "main.js",
    helpers: [],
  },
  { onConsole: (entry) => panel.append(entry) },
);
const reply = await sandbox.eval(result.id, {
  op: "call",
  fn: "add",
  args: [serialize(2), serialize(3)],
});
sandbox.dispose();
```

- `run()` resolves with the authoritative `RunResult` and never rejects for learner errors. It
  rejects with `RunCancelledError` when a newer `run()` or `dispose()` replaces it, and with an
  `Error` when the sandbox itself cannot start (runtime bundle missing).
- `eval()` works on the last finished run: `call` (a top-level or exported function, `obj.method`
  paths allowed, promises awaited), `read` (current value of a binding) and `domEvents` (replay
  user actions, then snapshot the page; optional `styles` returns computed styles). Content
  tooling pass 4 (additive): `call` and `read` take `file` to target the exports of another
  linked module (`"utils.js"`; the executor keeps a namespace per module and imports an
  already-evaluated module to read it); `domEvents` takes `settle: false` to snapshot right after
  the last event (pending timers, the fake clock and in-flight mock requests are left as they
  are), and its reply carries `helperCalls`, every helper call since the run started.
- `createDebouncedRunner(sandbox, 400)` is the live-preview helper: only the last request in a
  burst runs.
- `replay()` replays the pen animation. `describeCanvas(helperCalls)` builds a canvas description.
- Handlers: `onConsole`, `onError`, `onHelperCall` while running (and afterwards, for clicks in
  the live preview), `onStorage` when `localStorage` changes after the run, `onDomSnapshot`.

The learner-facing helpers (`hoist/pen` and friends) are documented in `lib/helpers/README.md`.

## Where things run

```
app page (host)                       sandbox frame (opaque origin)          worker (console mode)
lib/runner/index.ts, host.ts          <iframe sandbox="allow-scripts          created by the frame from a
prepare -> linker -> loop guard        allow-forms" srcdoc>                   blob of the same runtime
frame-transport.ts                     CSP blocks all network                 inherits the frame's CSP
  |                                    runtime.ts (inlined)                   runtime.ts -> executor.ts
  |--- MessagePort (private) --------> dom/canvas: executor.ts runs here
                                       console: hands the port to the worker ---->
```

- **Host** (`host.ts`): prepares the program, creates one frame per run, enforces the timeout,
  validates every incoming message with Zod (`parseSandboxMessage`) and assembles results.
- **Frame** (`frame-transport.ts`, `srcdoc.ts`): `<iframe sandbox="allow-scripts allow-forms">`
  built from `srcdoc`, never `allow-same-origin`, so it has an opaque origin: no access to the
  app's cookies, storage, IndexedDB or DOM. Its first element is
  `<meta http-equiv="Content-Security-Policy" content="${SANDBOX_CSP}">`, which blocks every
  fetch, XHR, WebSocket, beacon, image, stylesheet, font, frame, form submission and script URL
  except `blob:`. The runtime bundle is fetched once from `/sandbox/runtime.js` and inlined.
- **Worker** (console mode): created by the frame (`new Worker(blobUrl)`), never by the host, so
  it shares the frame's opaque origin and inherits its CSP. It is a classic worker: Chromium
  refuses a module worker from a `blob:null/...` URL; learner modules still load with dynamic
  `import()`.
- **Executor** (`sandbox/executor.ts`): installs the shims, links and imports the modules,
  records everything and answers eval requests. The module stays alive after `done` until the
  host disposes the frame.

## Step-through tracing (milestone 7, additive)

`RunRequest.trace: true` records the run for the visualizer (`lib/tracer`,
`components/visualizer`): `prepare.ts` passes `instrumentModule` to the linker as a
line-preserving transform (applied before the loop guard), the executor installs the recorder
(`lib/tracer/runtime.ts`, global `__hoist$tr`) and its event-loop patches, streams `trace`
messages (batches of steps, heap versions and event-loop events; the last carries `final`)
before `done`, and the host folds them into `RunResult.trace`. Uncaught errors end the
recording with an error step. Untraced runs are unchanged.

## Message flow

All messages carry `v: 1` and are typed in `types.ts`.

```
host                                       sandbox
 | create iframe(srcdoc)  ---------------->  runtime boots, waits
 | iframe load: window.postMessage({hoist:"connect"}, "*", [port])   (only non-protocol message)
 |  <------------------------------- ready   (on the port; console mode: from the worker)
 | run {request, program}  ------------->  install shims, link, import entries
 |  <------------------------------- console* / helperCall* / error*   (streamed)
 |  <------------------------------- domSnapshot   (dom mode)
 |  <------------------------------- done {result}
 | evalRequest {call|read|domEvents} -->   call/read: optional `file`; domEvents: optional `settle`
 |  <------------------------------- callResult | evalResult | domSnapshot(callId, helperCalls)
 |  <------------------------------- storage   (localStorage changed after done)
 | replay  ----------------------------->  pen animation restarts
```

Learner code can call `window.parent.postMessage`, but the host only listens on the port, so it
has no channel to the host. Host messages are checked in the sandbox by `sandbox/validate.ts`
(hand-written, so the bundle needs no Zod).

## What happens to the code (host side, `prepare.ts`)

1. **Entry modules.** console/canvas: the entry file. dom: `html.ts` scans `index.html`, removes
   executable `<script>` tags (inline ones become modules padded with blank lines so their
   positions match the HTML), inlines `<link rel="stylesheet">` from workspace files, and drops
   `<meta http-equiv="refresh">` and `<base>`.
2. **Parse** every reachable module with acorn (`sourceType: "module"`). A parse failure is a
   `syntax` error with file, line and column; nothing runs.
3. **Link** (`linker.ts`). Relative specifiers resolve to workspace files, `hoist/*` to helpers;
   anything else is an `ImportError` ("Hoist can only import your own files ..."). Named imports
   are checked against the target's exports. Cycles are reported as a circle
   (`a.js → b.js → a.js`). Modules are ordered dependencies first and each static specifier is
   replaced by a placeholder; the sandbox swaps placeholders for the `blob:` URLs it creates.
   Every `import(...)` call is rewritten to `__hoist$imp("<file>")(...)`, the runtime's resolver.
4. **Bindings** (`globals.ts`). Entry modules get, at the very start of line 1,
   `__hoist$bind("main.js",{total:()=>total,...});`: live getters for every top-level `let`,
   `const`, `var`, function and class name (destructuring included). They feed
   `RunResult.globals`, `read` and `call`.
5. **Loop guard** (`loop-guard.ts`). Every `for`, `for...in`, `for...of`, `for await`, `while`
   and `do...while` gets a per-entry start time and a check at the top of its body; after
   `LOOP_GUARD_MS` (3 s) of wall-clock time it throws `LoopGuardError` ("This loop has been
   running for 3 seconds. ..."), reported as `loopGuard` with the loop's file and line. Labels
   stay attached; non-block bodies get braces. Once tripped it stays tripped, so a learner's
   `try/catch` cannot keep a runaway program alive.

None of the transforms adds a line: snippets are spliced into the original text
(`edits.ts`), and every splice is recorded so columns map back (`mapColumn`). Line numbers in
errors and console entries are the learner's.

## Inside the sandbox (`sandbox/`)

| File            | Role                                                                                                           |
| --------------- | -------------------------------------------------------------------------------------------------------------- |
| `runtime.ts`    | Entry point; boots as frame or worker; the port handshake.                                                     |
| `executor.ts`   | Runs a program; records console, helper calls and errors; answers eval requests.                               |
| `clock.ts`      | Real clock (tracks pending timeouts) and fake clock (`fakeClock: true`).                                       |
| `fetch.ts`      | Fixture-backed mock `fetch`.                                                                                   |
| `storage.ts`    | In-memory `localStorage` / `sessionStorage`.                                                                   |
| `console.ts`    | Console capture (log, info, warn, error, table; debug/dir/trace/count/time/group map to log; assert to error). |
| `stack.ts`      | Stack parsing, blob URL -> file mapping, error classification.                                                 |
| `neutralize.ts` | Friendly stubs for XHR, WebSocket, EventSource, workers, beacons, dialogs, `importScripts`, IndexedDB.         |
| `dom-events.ts` | Replays `DomEvent`s; page snapshot without runtime elements.                                                   |
| `random.ts`     | Seeded `Math.random` (mulberry32).                                                                             |
| `validate.ts`   | Structural validation of host messages.                                                                        |

**Errors.** `toRuntimeError` classifies: `LoopGuardError` -> `loopGuard`; `RangeError: Maximum
call stack size exceeded` -> `stackOverflow` (with a base-case hint); a `SyntaxError` with no
learner frame (link-time) -> `syntax`; unhandled rejections -> `unhandledRejection`; everything
else -> `runtime`. The location is the first learner frame; the stack keeps only learner frames.
The host reports `timeout` when no `done` arrives within `timeoutMs` (+250 ms) and tears the
frame (and its worker) down.

**When a run is done.** After the entries are imported (top-level `await` included; under the
fake clock, time passes while the program waits), after-main hooks (hoist/test) run, then the
run settles: real clock: until no `setTimeout` is pending and no mock request is in flight
(checked twice), at most 3 s; fake clock: timers fire in time order while one-shot work is
pending, at most 10,000 firings. Intervals and animation frames never hold a run open; they
keep running in the live preview. A run always reports before `timeoutMs`; if the program is
still awaiting at the deadline it reports a `timeout` error itself.

**Limits.** 1,000 console entries (`MAX_CONSOLE_ENTRIES`), 10,000 helper calls, then
`truncated: true` and further calls cost almost nothing. Values are serialized at call time with
`serialize()` (depth 8, 100 items, 10,000 characters per string).

**dom mode extras.** Page scripts run as modules in document order after the page has parsed.
Their top-level bindings are mirrored onto `window` (unless the name exists) so inline handlers
such as `onclick="go()"` work. Clicked links do not navigate and a submit without
`preventDefault()` is stopped; both print a console warning.

## Building

`scripts/build-sandbox.ts` bundles `sandbox/runtime.ts` (with `lib/helpers`) into
`public/sandbox/runtime.js` with esbuild (IIFE, minified, about 63 KiB). The file is git-ignored
and rebuilt by `predev`, `prebuild`, `pretest`, `pretest:coverage` and `pretest:e2e`
(`npm run build:sandbox` by hand). The build fails if Zod, acorn, astring or `lib/content`
leak into the bundle: sandbox code may import only types from `types.ts`; shared constants live in
`constants.ts`.

## Adding a helper library

1. Write `lib/helpers/<name>.ts` with a `create<Name>()` factory returning the API object. Use
   `recorder("hoist/<name>")` from `record.ts` to record every call (after validating
   arguments), `helperEnv()` for the document, mode and real timers, and `getStage()` plus a
   `Layer` to draw. Keep pure logic in a separate `<name>-model.ts` so it can be unit-tested and
   reused by `describe.ts`.
2. Add the export names to `HELPER_EXPORTS` in `lib/helpers/exports.ts` (the linker checks
   imports against it; a unit test checks it matches the real API).
3. Register the factory in `lib/helpers/index.ts`.
4. Add the name to `HELPER_MODULES` in `lib/content/schemas.ts` (content validation).
5. Optionally describe it in `describe.ts` for canvas runs.
6. Document it in `lib/helpers/README.md` and add `tests/unit/helpers-<name>.test.ts`.

## Testing

- Unit (Vitest, jsdom): `tests/unit/runner-*.test.ts`, `tests/unit/helpers-*.test.ts`. The
  executor is tested with a fake environment (modules are simulated), the host with a fake
  transport, the runtime boot in jsdom.
- End to end (Playwright): `tests/e2e/runner-*.spec.ts` and `tests/e2e/sandbox-security.spec.ts`
  drive the real runner through the dev harness `/dev/sandbox` (`window.__hoist`; not served in
  production unless `HOIST_DEV_HARNESS=1`).

## Known limits

- The sandbox frame can still navigate itself (`location.href = ...`). That is a GET whose
  response the learner cannot read; the host notices the second `load`, tears the frame down and
  reports an error. Serving the sandbox from a separate origin would remove it (milestone 12
  security review). Links and form submissions are intercepted.
- Classic-script semantics in dom mode differ slightly (modules are strict and deferred).
- `RunRequest.helpers` is informational: every `hoist/*` helper can be imported.
