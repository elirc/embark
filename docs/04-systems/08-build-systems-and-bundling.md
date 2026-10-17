# Build systems and bundling

> **Reading time:** 16 minutes
> **Prerequisites:** [Performance engineering](01-performance.md), [Mental models of the JavaScript runtime](../01-foundations/04-the-javascript-runtime.md)
> **Summary:** How a bundler turns modules into chunks, why chunk loading and evaluation order matter, and how Hoist's build steps, generated code and a real chunk-order bug fit together.

[Performance engineering](01-performance.md) tells you to look at what you ship and to split it along user intent. It assumes you know what happens when you write `import()`. This chapter fills in that machinery.

A build is a program. Its input is a graph of modules and its output is the files the browser runs. Know its rules and you can predict which code ships to which page, in what order it runs, and why your laptop behaves differently from your users' browsers. Hoist has a real bug that only these rules explain: in October 2026, about half of first-time visitors to the landing page never got the live editor, because of the order in which two chunks ran.

## The module graph

A **module** is one file of JavaScript or TypeScript with its own scope. It shares values with other modules only through `import` and `export`. A **bundler** reads your modules, follows the imports between them, and writes a smaller number of files for the browser. Hoist uses Turbopack, the bundler built into Next.js; DECISIONS.md lists Next 16.3.8 with Turbopack as the default for both `next dev` and `next build`.

The bundler starts from **entry points**, such as each route's page and layout, and follows every import. The result is the **module graph**: one node per module, one edge per import.

### Resolution

Every import names a **specifier**, the string after `from`. **Resolution** turns a specifier into a file. `./CodeEditor` is a path. A bare specifier like `zod` means "find the package called zod", usually a folder in `node_modules` read through the `exports` field of its `package.json`.

Resolution can depend on **conditions**: labels such as `browser` or `node` that pick different files for different targets. Hoist uses this in `next.config.ts`:

```ts
turbopack: {
  resolveAlias: { zod: { browser: "./lib/zod-browser.mjs" } },
},
```

Browser bundles that import `zod` get `lib/zod-browser.mjs`. Server code, scripts and tests get the real package. The same line, `import { z } from "zod"`, resolves to two different files depending on who is building, and you cannot see that by reading the importing file.

### Static and dynamic imports

A **static import** is the `import ... from "..."` statement at the top of a file. The bundler sees it without running anything, and the imported module is evaluated before the importing module's body runs.

A **dynamic import** is the expression `import("...")`. It returns a promise, and the module loads when that line runs. A bundler treats each one as a place where it may cut the graph.

### Side effects and tree shaking

A module has a **side effect** if evaluating it changes something outside itself: it writes a global, registers a handler or installs a stylesheet.

**Tree shaking** is the bundler removing code nobody uses. It can drop an unused export from a module it keeps, and it can drop a whole module if nothing uses its exports and evaluating it does nothing visible. That second step needs proof. The bundler can sometimes infer it, or a package can declare it with a `sideEffects` field in `package.json`: `@codemirror/view` says `false`, and zod names only its compiler files as having side effects.

Tree shaking has a limit that surprises many people. `import { z } from "zod"` imports one name, but `z` is a **namespace object**: one object whose properties are everything the package re-exports. Once code holds that object, any property might be read at run time, so the bundler must keep all of them. That is how about 40 locales of zod error messages reached every Hoist page, as a later section shows.

## Chunks and code splitting

A **chunk** is one JavaScript file the bundler writes, holding one or more modules. The production build in PROGRESS.md's full end-to-end run had 107.

### Split points

A **split point** is a place where the graph is cut so that code beyond it can load later. Each dynamic `import()` is one. Everything reachable only through it goes into separate chunks, fetched when the `import()` runs. `lib/editor/languages.ts` puts each language pack behind its own:

```ts
case "javascript":
  return import("@codemirror/lang-javascript").then((m) => () => m.javascript());
case "html":
  return import("@codemirror/lang-html").then((m) => () => m.html());
```

A lesson that shows only JavaScript never downloads the HTML parser.

### Shared chunks

Both language packs need `@codemirror/view` and `@codemirror/state`. If each lazy chunk carried its own copy, a page that loaded both would download them twice and run two copies, and CodeMirror relies on there being one copy of its classes. So the bundler puts modules used by several split points into **shared chunks**, loaded once. This creates a dependency between files that no source file states: the language chunk's code relies on modules that live in another file.

### The chunk runtime

The **chunk runtime** is a small piece of bundler-written code that loads chunks, keeps a table of modules, and runs each module when it is first needed. Here is the start of a real chunk from a Hoist production build (`.next/e2e/static/chunks/`, cut short):

```js
//# allFunctionsCalledOnLoad
(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,36304,e=>{"use strict";var t=e.i(43476),s=e.i(18143), …
```

The first line comes from a Hoist build step covered later. The second shows the pattern. The chunk does not run its modules. It pushes a list onto a global array: the script element, a module id (`36304`), then a function. That function is a **module factory**: the module's code wrapped so it can run later, exactly once. Inside it, `e.i(43476)` asks the runtime for module `43476`, which may live in another chunk.

*Illustrative sketch, much simplified from what Turbopack writes.*

```js
const factories = new Map(); // module id -> factory function
const modules = new Map();   // module id -> { exports }

function registerChunk(list) {
  for (let i = 0; i < list.length; i += 2) {
    if (!factories.has(list[i])) factories.set(list[i], list[i + 1]);
  }
}

function requireModule(id) {
  if (modules.has(id)) return modules.get(id).exports;
  const factory = factories.get(id);
  if (!factory) throw new Error(`Module ${id}: the module factory is not available.`);
  const module = { exports: {} };
  modules.set(id, module);
  factory(module, requireModule);
  return module.exports;
}
```

A module's life has two events. **Registration** happens when its chunk is evaluated: the factory goes into the table. **Instantiation** happens when something first requires it: the factory runs and its exports are cached. If code requires a module whose chunk has not been evaluated yet, there is nothing to run. The real runtime throws a message of the form "Module 43476 was instantiated because it was required from module 36304, but the module factory is not available."

## Evaluation order: a true story

Hoist's landing page has an interactive tutorial, `components/landing/TryIt.tsx`. To keep the first paint fast, the server renders a static look-alike of the editor, and the real CodeMirror editor loads on the visitor's first pointer movement, key press, focus, touch or wheel (DECISIONS.md, "Milestone 12, performance round 2").

The editor needs CodeMirror, and it needs the JavaScript language pack so that its first paint is coloured. The tutorial loaded them side by side.

*Illustrative sketch of the earlier shape, not the exact old code.*

```ts
function loadEditor() {
  return Promise.all([
    import("@/lib/editor/CodeEditor"),
    import("@/lib/editor/languages").then((m) => m.loadLanguagesFor([TUTORIAL_FILE])),
  ]).then(([mod]) => mod.default);
}
```

That reads as correct. Yet in the full end-to-end run of 2026-10-15, two landing tests failed. PROGRESS.md ("Full end-to-end run") records why: in the production build the language chunk was sometimes evaluated before the view chunk and threw "module factory is not available", so about half of fresh visits never got the editor from mouse movement. The page had already stopped listening for visitor events, so nothing retried until the visitor clicked, focused or typed in the editor itself.

### Why it failed only sometimes

Two `import()` calls started together become parallel downloads, and each chunk is evaluated when its download finishes. If the view's chunk arrives first, its factories are registered before the language module needs them. If the language chunk arrives first and asks for a view module straight away, the table is empty for that id and the runtime throws. The comment above the fix in `TryIt.tsx` names the hidden dependency: the production build's language chunk expects the view's chunk to be there already. Which of two similar downloads finishes first on a cold cache is about as likely one way as the other, which matches "about half".

### The fix

This is the real code in `components/landing/TryIt.tsx` now:

```ts
function loadEditor(): Promise<ComponentType<CodeEditorProps>> {
  return import("@codemirror/view")
    .then(() =>
      Promise.all([
        import("@/lib/editor/CodeEditor"),
        import("@/lib/editor/languages").then((m) => m.loadLanguagesFor([TUTORIAL_FILE])),
      ]),
    )
    .then(([mod]) => mod.default);
}
```

The view is loaded and evaluated first; only then do the editor and language start. `lib/editor/LazyCodeEditor.tsx`, used by the app's other editors, already did this to split CodeMirror's evaluation into shorter tasks. One file had the safe order for another reason; its sibling did not. The general rule: **never let correctness depend on which of two parallel downloads finishes first.** State the dependency in the module graph, or wait for one before starting the other.

### Why development did not show it

`playwright.config.ts` starts `npm run dev` unless `PLAYWRIGHT_BASE_URL` is set, so most test runs hit the development server. The bug needed a production build, a cold cache and timing that let the language chunk win. The development server builds a different chunk graph (the next section shows how), and a developer's browser usually has every chunk cached, so the race never runs.

The regression test in `tests/e2e/landing-acceptance.spec.ts`, "moving the mouse brings the real editor in on every fresh visit", opens five new browser contexts in turn. Each has an empty cache, so each attempt runs the race again; each must reach `data-editor="ready"` with no console errors. PROGRESS.md records that it failed on the old build and passes on the new one. [Debugging production issues](../03-quality/07-debugging-production-issues.md) works out how likely five attempts are to catch a bug that fails half the time.

### The trade-off for Hoist

Sequencing costs time: the other downloads wait for the view. `LazyCodeEditor.tsx` records a measurement: one more sequential step cost the editor about 150 ms at 4x CPU throttling.

| Option | Cost | Risk |
|---|---|---|
| View, editor and language in parallel | Fastest | Fails on some cold visits in production |
| View first, then the rest in parallel (chosen) | About one extra step, roughly 150 ms | None from this ordering |
| Each package in sequence | Several extra steps | None, but slower for no gain |

For Hoist the choice is clear. The editor starts loading when a visitor first moves the mouse, usually well before they type, so 150 ms is mostly hidden. A missing editor on half of first visits breaks the product's main promise. Pay the 150 ms.

## Development builds are different programs

`next dev` aims for fast rebuilds; `next build` aims for small, fast files. The Turbopack reference shipped with Next (`node_modules/next/dist/docs/01-app/03-api-reference/08-turbopack.md`) lists the defaults that differ:

| Setting | `next dev` | `next build` | What it changes |
|---|---|---|---|
| Minification | Off | On | Names and whitespace; stack traces become unreadable |
| Source maps | On | Off unless `productionBrowserSourceMaps` | Whether DevTools shows your original files |
| Removing unused exports and imports | Off | On | Tree shaking happens only in production |
| Scope hoisting | Off ("always disabled in dev mode") | On | Several modules share one scope, so fewer factories |
| Nested async chunking (client) | Off | On | How chunks for an `import()` inside lazy code are formed |
| Module ids | Named | Deterministic | Readable ids versus short stable numbers |

**Scope hoisting** places several modules' code in one shared scope instead of one factory each. **Nested async chunking** concerns how chunks are formed for an `import()` inside lazily loaded code. Both change which chunk relies on which. Hoist's records do not say which setting shaped the landing bug, so do not guess; what you can say is that the chunk graph you test in development is not the one you ship.

Other differences come from the code. `next.config.ts` adds `'unsafe-eval'` and `ws:` to the Content-Security-Policy only outside production. Development pages load a hot-reload client. Development chunk names stay fixed while their content changes on every edit, which is why `scripts/build-sw.ts` says the service worker treats `/_next/static` as network-first in development.

### A test that confused the two

`tests/e2e/security-headers.spec.ts` has a test, "the production CSP has no development allowances", that first decides whether it is talking to a development server by reading the page's HTML. Its earlier version looked for the word "turbopack". But a production build ships its chunk runtime as `turbopack-<hash>.js` (in the e2e build, `turbopack-3dy3xcpiusf4b.js`), so the check matched production pages, took the development branch, and failed. It now matches `/next dev|__nextjs|webpack-hmr|hmr-client/i`; hot reloading exists only in development. Before a test branches on "which build is this?", look at real output from both builds and pick a marker that appears in exactly one.

## Content hashing and long-term caching

A **content hash** is a short string computed from a file's bytes. Production chunk names such as `0-qbinv8j-3n_.js` are built from one, so the name changes exactly when the bytes do.

That makes aggressive caching safe. The Next.js self-hosting guide says files under `/_next/static/` are served with `Cache-Control: public, max-age=31536000, immutable`: keep for a year, never ask again. Files in `public/`, such as Hoist's `public/sandbox/runtime.js` and `public/search-index.json`, have no hash in their name, so Next serves them with `max-age=0` and they are revalidated. Hoist's service worker serves both, and the hashed chunks, stale-while-revalidate (`lib/offline/caching.ts`).

A hash change spreads. If chunk A changes, so does its name, and so does any file that holds that name, such as the chunk that loads it. Deterministic module ids keep the ripple small: a module keeps its number from build to build, so editing one module does not renumber its neighbours and alter chunks that did not change.

### Estimate: what a returning visitor downloads

PROGRESS.md ("Milestone 12, performance round 2") records that `/` loads 192.8 KiB of JavaScript, gzipped, in 12 chunks. The perf suite's slow network is 1.6 Mbit/s with 150 ms of latency.

- Throughput: 1.6 Mbit/s ÷ 8 = 200,000 bytes per second, about 195 KiB per second. (`tests/perf/editor-tti.spec.ts` sets 1.6 × 1024 × 1024 bits per second, about 5% more; the rounder figure is close enough for an estimate.)
- Full first load: 192.8 ÷ 195 ≈ 0.99 seconds of transfer.
- Average chunk: 192.8 ÷ 12 ≈ 16 KiB.

Suppose a small deploy changes one module and, as an estimate, alters two of the twelve chunks: the one holding the module and one that refers to it by name.

| Strategy | Downloaded after the deploy | Transfer time at 1.6 Mbit/s |
|---|---|---|
| One hashed bundle for the page | 192.8 KiB | about 0.99 s |
| 12 hashed chunks, 2 change | 2 × 16 = 32 KiB | 32 ÷ 195 ≈ 0.16 s |
| 12 fixed names, `max-age=0` | 32 KiB, plus 12 revalidation requests | 0.16 s + 2 rounds × 150 ms on 6 HTTP/1.1 connections ≈ 0.46 s |
| 12 fixed names, long `max-age` | Nothing | 0 s, but old code runs mixed with new |

The last row is the dangerous one. A page whose chunks come from two builds can require a module id the other build never registered: the same "factory not available" failure by another route. For Hoist, keep Next's hashed names and immutable caching, and never post-process chunks in a way that breaks the link between name and content.

## Build steps around the framework

`next build` is not the whole build. `package.json` runs scripts before and after it:

| Script | Runs from | Writes | Why it exists |
|---|---|---|---|
| `scripts/build-content-index.ts` | `predev`, `prebuild`, `validate:content` | `lib/content/registry.generated.ts` | Next cannot import paths computed at run time |
| `scripts/build-search-index.ts` | `predev`, `prebuild`, `pretest:e2e` | `public/search-index.json` | The MiniSearch index is fetched when search opens, not bundled |
| `scripts/build-sandbox.ts` | `predev`, `prebuild`, `pretest`, `pretest:coverage`, `pretest:e2e` | `public/sandbox/runtime.js` | The sandbox frame may not load anything, so its code is inlined |
| `scripts/build-sw.ts` | `predev`, `prebuild`, `pretest:e2e` | `public/sw.js` | A service worker cannot portably import ES modules |
| `scripts/compile-hints.ts` | `postbuild` | Every chunk in `static/chunks` | Chromium compiles hinted scripts off the main thread |

### Generated code

A bundler only follows imports it can see without running code. Hoist's content lives in folders under `content/`. DECISIONS.md explains the choice: Next cannot import computed paths, so `build-content-index.ts` writes `lib/content/registry.generated.ts` with one static import per content module (791 at the time of writing), and the bundler sees an ordinary graph. `import.meta.glob` was rejected because it exists only in Turbopack and the `tsx` scripts need the registry too; compiling content to JSON was rejected because it loses hot reload.

The registry is committed, so lint, typecheck and tests work on a clean clone, and the validator fails under `CI` if it is stale. The sandbox runtime and service worker are git-ignored and rebuilt by the `pre` scripts. Each choice has a cost: committed output can go stale, and ignored output must be rebuilt before anything uses it.

### Separate bundles with their own rules

The sandbox and the service worker are bundled by esbuild with `format: "iife"`. An **IIFE**, an immediately invoked function expression, is one self-contained function that runs as soon as the file loads: no chunks, no runtime, no ordering problem. The sandbox frame has an opaque origin and `default-src 'none'`, so the host fetches `runtime.js` once and inlines it. When code runs where it cannot fetch more code, one file is the right shape.

`build-sandbox.ts` also enforces a rule on the graph. It reads esbuild's metafile, the list of every input file, and throws if the bundle includes `node_modules/zod`, `node_modules/acorn`, `node_modules/astring` or `lib/content/`. "Keep host code out of the sandbox" becomes a build failure rather than a review comment. PROGRESS.md records the runtime at 88.2 KiB against a 120 KiB budget.

### Editing output after the build

When a script's first line is `//# allFunctionsCalledOnLoad`, Chromium 136 and later compile all its functions on a background thread while it streams in, instead of compiling each on the main thread when first called. Turbopack wraps each module in a factory that runs once, so "every function is called on load" is close to true. `scripts/compile-hints.ts` adds that line. Measured on the lesson page at 4x CPU, on the same build: editor ready 4.9 s → 3.5 s, main-thread blocking 2.2 s → 1.3 s (DECISIONS.md, "Milestone 12, performance round 2").

Next has no banner option for Turbopack, so the script prepends the line after `next build`. DECISIONS.md names the costs: background compilation of functions that never run, and a little more memory. Two more follow from where the step sits. The file name's hash was computed before the edit, so name and bytes stay consistent only because the edit is deterministic and idempotent: the same chunk always gets the same first line, and hinted files are skipped. And the step is safe only while no source maps are emitted, as the last section explains. When you add a post-build edit, write down which build properties it relies on, as the script's header comment does.

## Shrinking a dependency

In round 1 of the performance work, PROGRESS.md traced 88.8 KiB of gzipped zod into every route, through `SiteHeader → AuthLinks → lib/progress/sync.ts → lib/settings/schema.ts`. That last file wrote `import { z } from "zod"`, and a namespace object keeps everything, including the locales.

Rewriting the browser's schemas against `zod/mini` would have touched hundreds of lines of security-relevant validation. DECISIONS.md records the option taken instead: an alias. `lib/zod-browser.mjs` re-exports zod's classic API from the package's own files, leaving out the locales, `core`, the JSON Schema converters and the compiler, none of which browser code uses. English messages still work because zod's `classic/schemas.js` installs them. PROGRESS.md records the result for the runner chunk: 88.8 KiB → 38.9 KiB gzipped (the file's own header comment rounds differently; cite the measured table). On the throttled profile above, the 49.9 KiB saved is 49.9 ÷ 195 ≈ 0.26 seconds of transfer, before counting parse and compile time.

An alias is a promise to keep two files in step. `tests/unit/zod-browser.test.ts` compares the export lists, so a zod upgrade that adds an export fails loudly. The team also stopped importing zod where it was not needed: constants moved to `lib/content/constants.ts`, and settings parsing to a hand-written `lib/settings/store.ts` that a unit test checks against `SettingsSchema` field by field. Often the best way to shrink a dependency is to stop importing it on that path. [Dependency management and upgrades](../05-delivery/03-dependency-management.md) covers the upgrade side.

## Source maps

A **source map** records, for each position in generated code, the file, line and column of the original source. Its `mappings` field holds one group per generated line, separated by semicolons, and a `//# sourceMappingURL=...` comment at the end of the chunk tells DevTools where the map is.

Next emits source maps in development and, for browser code, not in production unless you set `productionBrowserSourceMaps`, because public maps publish your source. [Observability for frontend engineers](06-observability.md) covers public versus private maps. The build-level point is this: mappings are counted by generated line, so adding a line to the top of a chunk after its map was written moves every mapping down by one. That is the precondition in `scripts/compile-hints.ts`: no browser source maps, so the extra line shifts nothing. If Hoist turns production maps on, the hint script must also shift each map, for example by adding a leading `;` to `mappings`, or every production stack trace will point one line off. The only record of that coupling is a comment, so when you change one build step, read the others.

The runner's mapping of learner errors back to the learner's own lines is a separate path, covered in [Reading stack traces and specs](../01-foundations/03-reading-stack-traces-and-specs.md).

## Key takeaways

- A build is a program over a module graph: resolution picks files (sometimes by condition, as with Hoist's browser-only zod alias), static imports fix order, and dynamic imports create split points.
- Tree shaking needs proof that unused code has no side effects, and a namespace import such as `import { z } from "zod"` defeats it by keeping everything the namespace holds.
- Chunks register module factories when they are evaluated, and modules run when first required; a module needed before its chunk has been evaluated throws "module factory is not available".
- Never let correctness depend on which parallel download finishes first. Hoist's landing editor now loads `@codemirror/view` before the rest, at a cost of about one extra step.
- Development and production are different programs, with different chunking, tree shaking and names. Test the production build on a cold cache, and treat every post-build edit as coupled to the build properties it relies on.

## Try it

In a scratch folder, set up a tiny project with esbuild (`esbuild main.js --bundle --splitting --format=esm --outdir=dist`) or Vite. Write `registry.js`, which exports an empty `Map`; `plugin.js`, which imports it and, as a side effect, adds an entry; and `reader.js`, which imports it and throws at the top level if that entry is missing. In `main.js`, start `import("./plugin.js")` and `import("./reader.js")` together with `Promise.all`. To stand in for an uneven network, put `await new Promise((r) => setTimeout(r, Math.random() * 100))` at the top of both `plugin.js` (before it registers) and `reader.js` (before it checks), so that either can finish first. Serve `dist/`, reload ten times and count the failures. Then fix it twice: once by having `reader.js` import `./plugin.js`, and once by awaiting the plugin before importing the reader. Write two sentences on which fix you prefer and why. Stretch: add `"sideEffects": false` to your `package.json`, rebuild, and check whether the bare `import "./plugin.js"` survived.

## Senior signals

- They can say which chunk a module will land in and why, and they check the build output when the answer matters instead of trusting the source.
- They treat "works in dev, fails in production" as a difference in build settings or cache state to be named, and they reproduce it against `next build` on a cold cache before changing code.
- They write down what each build step relies on, such as "no source maps" for compile hints or "keep in step with zod's exports", and add a check that fails when that breaks.

---

Next: [Memory and leaks in long-lived pages](09-memory-and-leaks.md)
