# Designing for change

> **Reading time:** 14 minutes
> **Prerequisites:** [Reading an unfamiliar codebase](../01-foundations/01-reading-an-unfamiliar-codebase.md), [TypeScript at scale](../01-foundations/05-typescript-at-scale.md)
> **Summary:** Good design is mostly about deciding which things should be cheap to change later, then drawing boundaries so that each change stays inside one module.

## Why change is the real requirement

Most code you write will be read and changed many more times than it is written. The first version of a feature is the easy part. The hard part comes six months later, when someone needs to add a run mode, swap a database driver, or change how a lesson is checked, and discovers that the change touches twenty files.

Designing for change does not mean predicting the future. It means noticing which decisions are likely to move, and putting each of those decisions behind a boundary so that moving it is a local edit. A boundary is any line in the code that other code is not supposed to reach across: a module's exported functions, an interface, a message protocol, a database table.

This chapter uses Hoist, the JavaScript learning platform described in `SPEC.md`, as the running example. Its design has several boundaries that are worth studying, because each one exists for a specific reason.

## Information hiding

The core idea is old. In 1972 David Parnas published a paper on how to split a system into modules, and the lasting lesson is this: a module should hide a decision that is likely to change. The interface says what the module does. The implementation hides how. If the "how" changes, callers do not notice.

Juniors often split code by the steps of a process: first parse, then transform, then run, then report. That feels natural, but it tends to spread one decision across many steps. If the format of a run result changes, every step that touches it changes too. Splitting by secrets instead asks a different question: what does this module know that nobody else should have to know?

Take Hoist's code runner. The spec says the runner takes a set of files and a mode, executes them, and streams back console output, errors and check results. That one sentence is the interface. Behind it sit some very different mechanisms:

- `console` mode runs in a Web Worker that the host terminates after 5 seconds.
- `dom` and `canvas` modes run in an `<iframe sandbox="allow-scripts">` built from `srcdoc`, with a strict Content-Security-Policy.
- Every run passes through a loop guard transform and a module linker that rewrites imports to blob URLs.

The lesson player, the project workspace, the playground and the content validator all need to run code. None of them should know whether the code ran in a worker or a frame. That is the runner's secret.

*Illustrative sketch, not code from the repository.*

```ts
type RunMode = "console" | "dom" | "canvas";
type Files = Record<string, string>;

type RunEvent =
  | { kind: "console"; level: "log" | "warn" | "error" | "table"; args: unknown[] }
  | { kind: "error"; name: string; message: string; line?: number; file?: string }
  | { kind: "helperCall"; helper: string; fn: string; args: unknown[] }
  | { kind: "done"; durationMs: number }
  | { kind: "timeout" };

interface Runner {
  run(files: Files, mode: RunMode, signal?: AbortSignal): AsyncIterable<RunEvent>;
}
```

Notice what is missing. There is no `postMessage`, no `Worker`, no `HTMLIFrameElement`. A caller cannot accidentally depend on them because they are not in the types. If the team later decides that console mode should also run in a sandboxed frame (a real option, discussed in [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md)), that change stays inside `lib/runner/`.

## Deep modules and shallow modules

A useful way to judge a module is to compare the size of its interface with the amount of work it hides. A deep module has a small interface and does a lot behind it. A shallow module has an interface nearly as complex as its implementation, so it saves its callers almost nothing.

The runner above is deep: one method, a handful of event kinds, and behind it a worker lifecycle, a frame builder, CSP headers, a loop guard, a module linker, console capture, line number mapping and a mock `fetch`. That is a good trade.

A shallow version would expose `createWorker`, `createFrame`, `injectLoopGuard`, `linkModules` and `mapLineNumbers` as separate calls, and leave each caller to assemble them in the right order. Every caller would then encode the same sequence, and a change to that sequence would touch every caller.

Shallow modules are not always wrong. A thin wrapper that gives a name to a confusing third-party call can be worth it. But when you find yourself writing a class whose methods each forward to one other method, ask what secret it is hiding. If the answer is "none", fold it into its caller.

## Dependency direction

The second idea is about which way dependencies point. High-level policy is the code that expresses what the product does: "a task passes when all its checks pass", "revealing the solution halves the XP". Low-level detail is how that happens on a particular platform: IndexedDB calls, SQL queries, `postMessage`, DOM APIs. Policy should not import detail. Detail should depend on interfaces that the policy defines.

Here is a simplified view of how Hoist's design arranges this. Arrows mean "depends on" (imports).

```
  components/workspace  ------------------+
        |                                 |
        v                                 v
  lib/checker (policy)              lib/progress (policy)
   checks: RunResult -> Verdict      XP, streaks, merge rules
        |                                 |
        v                                 v
  RunResult type  <---  lib/runner     ProgressStore interface
                        (worker,         ^              ^
                         iframe,         |              |
                         loop guard)  IndexedDB      HTTP sync
                                      adapter        adapter
```

Two things stand out. First, `lib/checker` does not depend on `lib/runner`. Both depend on a shared `RunResult` type, which is just data. Second, `lib/progress` owns the `ProgressStore` interface, and the IndexedDB and server adapters implement it. The XP rules never import `idb-keyval`.

When dependencies point the wrong way, you see it in tests. If testing the XP calculation needs a fake IndexedDB, the policy is reaching into detail. If testing a check needs a real browser, the checker knows too much about the sandbox.

## Checks as pure functions over a run result

The spec says each check type is implemented as a pure function over a run result. This is one of the best design decisions in the document, and it is worth seeing why.

A pure function returns the same output for the same input and has no side effects. A check like `output` or `helperCalls` receives a finished `RunResult`, which holds the console lines, errors, recorded helper calls and a serialized DOM snapshot, and returns pass or fail with a message.

*Illustrative sketch, not code from the repository.*

```ts
interface RunResult {
  console: { level: string; text: string }[];
  errors: { name: string; message: string; line?: number }[];
  helperCalls: { helper: string; fn: string; args: unknown[] }[];
}

type Verdict = { pass: true } | { pass: false; message: string };

const countHelperCalls =
  (fn: string, expected: number, message: string) =>
  (result: RunResult): Verdict => {
    const found = result.helperCalls.filter((c) => c.fn === fn).length;
    return found === expected ? { pass: true } : { pass: false, message };
  };
```

Because the checker never touches the DOM or the sandbox directly, it gains several properties at once:

1. It can be unit tested with hand-written `RunResult` fixtures, fast and without a browser.
2. It works the same for every run mode, since the mode is hidden by the runner.
3. It can run against a fresh execution, as the spec requires, rather than whatever state the live preview happens to be in.
4. The content validator can reuse it unchanged to prove every reference solution passes.

This only works because the helper libraries record their calls. `hoist/pen` does not just draw; it also appends `{ fn: "move", args: [50] }` to a log. Recording is what turns a side effect (pixels on a canvas) into data that a pure function can inspect. That log also drives the text description of canvas previews for screen reader users, which is a nice sign: a good boundary tends to pay off in places you did not plan for.

## Seams and extension points

A seam is a place where you can change behavior without editing the code around it. An interface with more than one implementation is a seam. So is a function passed as a parameter, or a module chosen by configuration.

Hoist's spec asks for three explicit extension points, each with a default that does nothing harmful:

| Interface | Default | Why it exists |
|---|---|---|
| `AssistantProvider` | No-op: returns no suggestion | A future AI tutor in the hint panel, switched off |
| `Mailer` | Logs the reset link to the server console in development | Real email delivery later, without touching auth code |
| `BillingProvider` | Reports "billing is not configured" | A real checkout later, behind `BILLING_ENABLED` |

The pattern is the same each time. The product code calls the interface. A default implementation makes the app run with no accounts, keys or paid services, which is a hard requirement in the spec. A real implementation can be swapped in through configuration.

*Illustrative sketch, not code from the repository.*

```ts
export interface Mailer {
  sendPasswordReset(to: string, link: string): Promise<void>;
}

export const consoleMailer: Mailer = {
  async sendPasswordReset(to, link) {
    console.info(`[dev mailer] reset link for ${to}: ${link}`);
  },
};
```

The auth route that handles `reset-request` receives a `Mailer`. In tests you pass a fake that records what it was asked to send, and assert on that. In development you get a log line. Neither case needs a mail server.

## YAGNI versus extension points

"You aren't gonna need it" (YAGNI) is the rule that you should not build for a need you do not have yet. It is a good rule. Speculative interfaces add indirection, make code harder to read, and usually guess the wrong shape because there is only one implementation to learn from.

So when is an interface worth it? Use a simple test. Add an interface when at least one of these is true today:

- There is a real second implementation. Hoist's runner has a worker path and an iframe path. The progress store has a guest (IndexedDB) path and a signed-in (server) path.
- You need a test double. The `Mailer` interface pays for itself the first time a test asserts that a reset link was sent, without a mail server.
- The spec or a product decision names it. The three providers above are explicitly requested so that later work does not touch core code.

If none of these hold, write the concrete code. Extracting an interface later, when the second case appears, is usually a short refactor, especially with good tests (see [Refactoring safely](../03-quality/04-refactoring-safely.md)). Reversing a wrong abstraction that the whole codebase has grown around is far more expensive.

## Content as data

The spec states that adding a lesson or project must never require touching application code. This is designing for change at the largest scale. The thing that will change most often in Hoist is the curriculum: 91 lessons, 39 projects and 300 challenges, each revised over time (it grew from 29 projects and 150 challenges in one afternoon without an application change). So the curriculum lives as typed data in `content/`, validated by Zod schemas in `lib/content/schemas.ts`, and the application code only knows the schema.

The checks themselves are data too. A task declares `{ type: "helperCalls", ... }` with a message, and the checker interprets it. Only the rare `custom` check points at code in `lib/checker/custom/`, and the spec says to use it sparingly, because every custom check weakens the "content is data" boundary.

The validator (`scripts/validate-content.ts`) is what makes this boundary safe. It proves every reference solution passes and every `wrongExample` fails. Without it, data-driven content would just move bugs from code into files nobody tests.

## Make some things hard to change

Designing for change is not only about making things easy to change. Some things should be hard to change, on purpose:

- **Security boundaries.** The iframe must never get `allow-same-origin`. That should be one constant, covered by a test that fails loudly, and reviewed by someone who understands why.
- **Public identifiers.** Certificate ids appear in printed certificates and shared links. Changing their format breaks every link already out there.
- **Stored data formats.** Once guest data sits in thousands of browsers' IndexedDB, its shape is effectively a public API.
- **Message protocols.** The host and sandbox can be loaded from different builds during a deploy, so the protocol needs versioning (see [API design and versioned protocols](03-api-design-and-versioned-protocols.md)).

Making something hard to change means: put it in one place, give it a test that explains the rule, and make changing it a visible event in review.

## Coupling through shared mutable state

The most common way good boundaries fail is not a bad import. It is two modules reading and writing the same mutable object. If the editor pane and the autosave logic both hold a reference to the same `files` object and mutate it, they are coupled even though neither imports the other.

In Hoist, the workspace uses a Zustand store. That is fine, as long as the store is the single owner and other code changes it only through named actions such as `setFile` or `resetStep`. The danger is a component that grabs the files object and edits it in place, which skips the actions, skips any subscribers, and leaves autosave writing a stale copy. Pass data in, return new data out, and keep writes behind a small set of named functions. [State management and local-first sync](04-state-management-and-local-first-sync.md) goes further into this.

## Reversible and irreversible decisions

Not every decision deserves the same care. A useful split is between decisions that are cheap to undo and those that are not.

Reversible: the name of an internal helper, which Zustand slice holds a value, the order of panes, the debounce time for live preview. Make these quickly, write them down if they are surprising, and move on.

Irreversible or expensive to reverse: the format of public certificate ids, the shape of data stored in learners' browsers, the decision to run learner code only in the browser, the database engine once real users exist. Slow down on these. Write a short design doc or an ADR (see [Writing design docs and ADRs](06-design-docs-and-adrs.md)), list the alternatives, and get a second opinion.

A good habit: when a decision is expensive to reverse, look for a way to make it cheaper. Putting the database behind Drizzle and a small set of repository functions makes the SQLite choice more reversible. A versioned message protocol makes the sandbox format more reversible. You cannot avoid hard decisions, but you can often lower their stakes.

## Key takeaways

- Put each decision that is likely to change behind a boundary, and make the boundary's interface describe what, not how.
- Prefer deep modules: a small interface hiding a lot of work. Fold shallow wrappers that hide nothing back into their callers.
- Point dependencies from detail toward policy. If testing a business rule needs a fake database or browser, the direction is wrong.
- Add an interface when there is a real second implementation, a test double, or an explicit product need. Otherwise write concrete code and extract later.
- Treat security rules, stored formats, public ids and protocols as things that should be hard to change, and spend your care on irreversible decisions.

## Try it

Pick one check type from the spec's table, such as `output` with its "ignore whitespace and case" option. Write its `RunResult` input type and its verdict function as a pure function, then write five unit tests using hand-built fixtures, with no browser and no runner. Next, list every piece of information your check needed. If any of it is not in `RunResult`, decide whether the runner should add it or whether the check is asking for something it should not know. For a larger exercise that applies the same boundary thinking to errors, try [Exercise 2: Build the error explanation engine](../07-practice/02-error-explanation-engine.md).

## Senior signals

- In design review, they ask "what is this module hiding?" and push back on interfaces that leak transport details like `postMessage` or SQL into callers.
- They add an interface only when they can name the second implementation or the test that needs it, and they say so in the pull request description.
- They flag irreversible decisions (stored formats, public ids, security flags) early, write them down, and look for a way to make them cheaper to reverse.

---

Next: [Data modelling and schema design](02-data-modelling-and-schema-design.md)
