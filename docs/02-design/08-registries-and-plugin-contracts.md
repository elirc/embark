# Registries and plugin contracts

> **Reading time:** 18 minutes
> **Prerequisites:** [Designing for change](01-designing-for-change.md), [TypeScript at scale](../01-foundations/05-typescript-at-scale.md), [API design and versioned protocols](03-api-design-and-versioned-protocols.md)
> **Summary:** Design extension points that many contributors plug into, using Hoist's check registry, helper libraries and content definitions: typed registries, stable inputs, validation and additive evolution.

## From one seam to many plugins

[Designing for change](01-designing-for-change.md) covers the single seam, such as one `Mailer` interface with a default, and when an interface is worth adding at all. This chapter covers the next step: extension points with many implementations, written by many people, over a long time.

Some terms first. A **plugin** is a unit of code or data, written to a shared shape, that the system finds and uses without the calling code being edited. A **registry** is the lookup table that maps a name to a plugin. The **host** is the code that looks plugins up and calls them. The **contract** is everything a plugin author may rely on and must provide: input shape, output shape, and rules about behaviour.

With one `Mailer`, the interface and its implementation are usually written by one person in one week. If the interface is wrong, you change both. With thirty plugins written by five people over a year, the interface is no longer yours to change freely. Every plugin was written against it, with assumptions you cannot see. A registry is a contract with every future plugin, so design it as you would a public API.

| | A single seam | A registry of plugins |
|---|---|---|
| Number of implementations | One or two | Many, and growing |
| Who writes them | Usually the interface's author | Many people, often later |
| Cost of changing the interface | Edit both sides in one pull request | Edit every plugin, or support old and new shapes |
| Main risk | Building it before you need it | A plugin that is missing, duplicated, or depends on host internals |
| What to invest in | Knowing when to add it | Stable inputs, build-time checks, validation, additive change |

The argument has four parts. Make the inputs stable. Make a missing or duplicate entry fail at build time. Validate every plugin by running it. Once plugins exist, change the contract only by adding to it.

Hoist has several registries, so it is a good place to study the pattern:

| Registry | File | Keyed by | Entries today | A missing entry is caught by |
|---|---|---|---|---|
| Check runners (`checkers`) | `lib/checker/run.ts` | check `type` | 10 | The compiler |
| Custom checks (`customChecks`) | `lib/checker/custom/index.ts` | name | 1 | The content validator |
| Helper predicates (`helperCallPredicates`) | `lib/checker/predicates/index.ts` | name | 11 | The content validator |
| Helper libraries (`factories`) | `lib/helpers/index.ts` | module name | 6 | The compiler, plus unit tests |
| Content modules (`registry`) | `lib/content/registry.generated.ts` | file path | 791 | A generator, plus a CI staleness check |

## A typed registry

Every check that content can declare, such as `{ type: "output", ... }`, has a `type` field, and the host needs exactly one function per type. Hoist states that requirement in the type system.

The check union is defined once, as a Zod discriminated union in `lib/content/schemas.ts`. A discriminated union is a union of object types that share one literal field (here `type`) whose value tells you which member you have. The file derives `CheckType`, the union of all the `type` strings, and `CheckOf<T>`, the one member whose `type` is `T`. Then `lib/checker/types.ts` declares the registry as a mapped type, which builds an object type by looping over a union of keys.

*Illustrative sketch, simplified from `lib/content/schemas.ts` and `lib/checker/types.ts`.*

```ts
type Check = z.output<typeof CheckSchema>;           // the union of all ten check shapes
type CheckType = Check["type"];                      // "output" | "value" | ... | "storage"
type CheckOf<T extends CheckType> = Extract<Check, { type: T }>;

type Checker<C extends Check = Check> = (check: C, ctx: CheckContext) => Promise<CheckResult>;

type CheckerRegistry = { [T in CheckType]: Checker<CheckOf<T>> };
```

Read the last line slowly. For every check type `T`, the registry must have a key `T`, holding a checker that accepts exactly the check shape for `T`. The real registry in `lib/checker/run.ts` is a plain object with that type.

*Illustrative sketch, shortened from `lib/checker/run.ts`.*

```ts
export const checkers: CheckerRegistry = {
  output: checkOutput,
  value: checkValue,
  call: checkCall,
  // ... seven more, one per check type
};
```

Three mistakes now fail at type-check time, before any test runs:

1. **A missing entry.** Add an eleventh member to `CheckSchema` without a checker, and the compiler reports the missing property on `checkers`.
2. **A duplicate entry.** TypeScript rejects an object literal that names the same property twice.
3. **A mismatched entry.** Put `checkOutput` under `dom` and the compiler complains, because it accepts an `OutputCheck`, not a `DomCheck`.

The list of plugin names comes from one source, the schema, and the registry's type is computed from it, so the two cannot drift apart. [TypeScript at scale](../01-foundations/05-typescript-at-scale.md) shows the same protection with an exhaustive `switch`. The registry form adds something: each checker lives in its own file in `lib/checker/checks/`, and dispatch is one lookup, `checkers[check.type]`, in `evaluateCheck`. A new check type adds a file and a line, not another branch in a switch everyone edits.

Know where the protection stops. `lib/content/schemas.ts` also exports a list, `CHECK_TYPES`, declared `as const satisfies readonly CheckType[]`. The `satisfies` operator rejects an item that is not a real check type. It does not notice a type that is missing from the list. A unit test in `tests/unit/schemas.test.ts` ("covers exactly the ten check types") closes that gap. When you design a registry, write down which mistakes the types catch and which ones need a test.

## Stable inputs: pure functions over a result

A registry is only as stable as the inputs it hands its plugins. If plugins see the host's internal state, every change to that state breaks the contract. If they see a small, well-defined value, the host can change almost everything else freely.

Each Hoist checker receives the authored check (already parsed by Zod, defaults filled in) and a `CheckContext` from `lib/checker/types.ts`. The context is built around one `RunResult`: the console entries, errors, recorded helper calls and DOM snapshot of a fresh run of the learner's files. The spec says each check is a pure function over a run result. A pure function returns the same output for the same input and has no side effects.

The context also lets a check ask more: `callFn` calls a learner function, `read` reads a top-level binding, `runDomEvents` replays clicks and key presses, and `run` runs a changed copy of the files. A check that uses these starts more sandbox work, so it is not pure in the strict sense. It keeps the property that matters: its answer depends only on the check and the learner's files, never on the live preview. The `noHardcode` checker in `lib/checker/checks/no-hardcode.ts` changes the literal values in the learner's code, runs that copy fresh, and expects the result to change.

The host pays a hidden cost so plugins do not have to. `lib/checker/README.md` notes that a sandbox keeps only its latest run, so the context re-runs the base files when a check needs them after another check started a different run. Without that, a check would see what the previous check left behind, and check order would change verdicts.

Stable inputs buy three properties:

**Plugins are testable alone.** `tests/unit/checker-checks.test.ts` runs every check type against canned run results using a fake sandbox from `tests/fixtures/sandbox/fake-sandbox.ts`. No browser starts, and a new checker's author does not need to understand the runner.

**Plugins are order-independent.** `evaluateChecks` in `lib/checker/run.ts` runs every check in a task and collects all the results. Order decides only which failure the learner sees first, which is why the checker README tells authors to order checks from broad to specific.

**A broken plugin cannot break the host.** `evaluateCheck` catches anything a checker throws and returns a failed result saying "the checker could not finish". One faulty plugin gives one confusing failure, not a crashed lesson page. Decide what happens when a plugin throws, and put that decision in the host, once.

## Escape hatches and how to keep them small

Every registry with a fixed set of plugin types eventually meets a case the types cannot express. An **escape hatch** is a plugin slot that can run arbitrary code for such cases.

Hoist's escape hatch is the `custom` check type. Content writes `{ type: "custom", name: "logsTypes", args: [...] }`, and the host looks `name` up in `customChecks` in `lib/checker/custom/index.ts`. A custom check gets the authored `args` and the full `CheckContext`. The check table in `SPEC.md` section 7 says to use it sparingly.

The reason is that every escape hatch weakens the contract. A built-in check type has a schema, so the validator and editor autocomplete understand it. A custom check is just a name and an array of unknown values. Hoist has kept the hatch small: one entry, `logsTypes` in `lib/checker/custom/logs-types.ts`, used in five places in `content/` out of roughly 1,400 authored checks.

A better pattern sits between "built-in type" and "anything goes": a narrower registry inside one check type. The `helperCalls` check accepts a `predicate` name, looked up in `helperCallPredicates` in `lib/checker/predicates/index.ts`. A predicate answers a yes-or-no question about recorded helper calls, such as "do these pen moves draw a closed shape?".

| | Custom check | Helper predicate |
|---|---|---|
| Signature | `(args, ctx) => Promise<verdict>` | `(calls, args) => { pass, actual? }` |
| Input | The full `CheckContext` | Only the recorded calls to one helper |
| Synchronous | No | Yes |
| Can start sandbox runs | Yes | No |
| Entries today | 1 | 11 |
| Uses in `content/` | 5 | 53 |

A predicate cannot call learner functions, replay events or read the DOM. It takes plain data and returns a verdict, so it is easy to test with hand-written calls, as `tests/unit/checker-predicates.test.ts` does. The pen predicates replay calls through `simulatePen` in `lib/checker/predicates/pen-sim.ts`, which uses the pen helper's own model in `lib/helpers/pen-model.ts`, so a predicate and the canvas never disagree about where a line ended.

When you need an escape hatch, first ask whether a narrower registry covers most cases. Give it the smallest input that answers the question, make it synchronous if you can, and keep the general hatch for what is left.

## Plugins the learner calls

The helper libraries, such as `hoist/pen` for turtle drawing, are plugins facing the other way: into the learner's program. Learner code imports them by a **bare name**, an import path with no `./` and no URL, as in `import { move } from "hoist/pen"`.

The registry is `HELPER_EXPORTS` in `lib/helpers/exports.ts`: plain data listing the six modules and every name each exports. Because it is plain data, the module linker in `lib/runner/linker.ts` can check an import against it before anything runs, without loading the helpers. As `lib/helpers/README.md` describes, `import { draw } from "hoist/pen"` fails at that point with a list of what the pen really exports. Linking is the learner's build step, and a missing name fails there.

The second half of the contract is recording. Every helper records its calls through one function, `record` in `lib/helpers/record.ts`, usually through a per-helper `recorder("hoist/pen")`. The sandbox runtime installs the sink that turns each record into an entry in `RunResult.helperCalls`; unit tests install their own. So pixels on a canvas become a list of plain data, which is exactly what the `helperCalls` checker and its predicates read.

The two registries depend on each other. Predicates rely on the promise that every call is recorded, in order, with its arguments. The helper README writes down the details authors depend on: a call that throws on a bad argument is not recorded, omitted optional arguments are not recorded, and at most 10,000 calls are kept per run (`MAX_HELPER_CALLS` in `lib/runner/constants.ts`).

Three lists must agree: the module names in `HELPER_MODULES` (`lib/content/constants.ts`), the export lists in `HELPER_EXPORTS`, and the objects the factories in `lib/helpers/index.ts` create. The factories are typed `Record<HelperModuleName, ...>`, keyed by the export list, so the compiler catches a missing factory. Unit tests in `tests/unit/runner-sandbox-parts.test.ts` and `tests/unit/helpers-pen-grid.test.ts` check the rest.

## Content as plugins

The largest registry in Hoist is the curriculum. Each lesson, project, challenge, glossary term and cheat sheet is a TypeScript module under `content/`: written to a schema, found by a registry, used without application code changing.

Authors write modules with helpers from `lib/content/define.ts`, such as `defineLesson`. Each is an **identity function**, one that returns its argument unchanged, typed with the schema's input type. It does nothing at run time; it gives the author autocomplete and typo errors. The loader then parses every module with the Zod schemas in `lib/content/schemas.ts` and reports problems with file paths.

A plugin system also needs discovery. The obvious approach is to list `content/` at run time and import each file. Next.js cannot do that, because its bundler must see every import path at build time. `DECISIONS.md` records the solution: `scripts/build-content-index.ts` writes `lib/content/registry.generated.ts`, with one static import per module. Today it has 791: 11 tracks, 91 lessons, 39 projects, 300 challenges, 340 glossary terms and 10 cheat sheets. The same entry records two rejected options, `import.meta.glob` and compiling content to JSON.

A generated registry has its own failure modes, and Hoist closes each one:

- **Stale file.** `predev`, `prebuild` and `validate:content` regenerate it. Under `CI`, the validator fails instead of rewriting.
- **Half-written file.** Content tooling pass 4 made writes atomic: a temporary file, then a rename.
- **Duplicate plugins.** `lib/content/references.ts` reports a duplicate track, lesson, project, challenge, glossary term or cheat sheet id. Slugs must also match their folder or file name, so the folder layout is part of the contract.

## Validate every plugin

Type checks prove a plugin has the right shape, not that it works. With many authors, you need a second defence that exercises every plugin, every time.

For Hoist's content that is `npm run validate:content` (`scripts/validate-content.ts`), with five passes: layout, schemas, references, standards and execution. The references pass protects the open-ended registries. Custom check and predicate names are plain strings, so the compiler cannot catch `predicate: "drawsClosedShap"`. `lib/content/references.ts` checks each name against `customChecks` and `helperCallPredicates` and names the file to fix.

That is a trade-off, and it is the one I would choose for Hoist. Typing predicate names as a union of the registry's keys would catch typos in the editor, but it would make `lib/content/schemas.ts`, which client components import, depend on checker code. Validator-time checks keep the dependency pointing from checker to content, at the price of finding a typo a few minutes later.

The execution pass runs every reference solution through the real checker in headless Chromium, via the `/dev/check` harness, so validation uses the learners' sandbox. Every solution must pass its checks and every `wrongExample` must fail. The second rule matters most: a check that passes everything is useless, and only code that should fail can expose it.

Validation cost grows with both the number of plugins and how often each is used. A rough estimate: most checks use the single base run, but some start extra runs. Assume one extra sandbox run costs about 100 ms in headless Chromium (an assumption; measure it before relying on it).

- Today's 50 `noHardcode` checks, one extra run each, add about 50 x 0.1 s = 5 s.
- Imagine a new check type that re-runs the code 10 times, used as widely as `call` (about 420 uses). That adds 420 x 10 x 0.1 s = 420 s, or 7 minutes.
- Across the two parallel pages of the Milestone 10 run in `PROGRESS.md`, that is about 3.5 minutes of wall-clock time. That full run took about 5 to 13 minutes on a busy shared server, so one popular plugin could make validation roughly 30 to 70 per cent slower.

A plugin's cost is its cost per use times its number of uses, and authors set the second number. When you review a new plugin, ask what one use costs and document it.

## Evolving the contract

Once plugins exist, the safe rule is **additive change only**: add optional fields, new plugin types and new names, each with a default that keeps old plugins meaning what they meant.

Hoist's content tooling passes in `DECISIONS.md`, several built while other tracks were being written in the same tree, follow this rule:

- Pass 2 added the `functionCall` construct to `structure` checks.
- Pass 3 added a new check type, `storage`. Because the registry is typed, the schema change forced the checker entry.
- Pass 4 added an optional `file` field to `call` and `value` checks and `settle: false` for checks that replay events. The schema rejects `settle: false` without `events`, where it would mean nothing.

Pass 4 opens with the rule itself: every schema and protocol change is optional, so existing content means what it meant. Runner protocol changes are listed under "Additive protocol changes" headings, so the contract's history is easy to audit.

Additive change needs a rule for the other side too: what if an older peer does not send the new field? The `storage` check fails with "did not report its localStorage after the events" rather than silently reading storage from before the events. A missing optional field means "this peer is too old", said loudly, never "nothing happened".

Why bother, when all content lives in one repository and a script could rewrite it? Work out the cost. Suppose you renamed the required `fn` field of `call` checks to `function`. A search finds about 420 `call` checks across 80 content files.

- A codemod (a script that rewrites code) makes the edit, but someone reviews it. At 20 seconds per change: 420 x 20 s = 8,400 s, about 2 hours 20 minutes.
- Authors with work in progress must move it to the new shape. Pass 4 was built while tracks 9 to 11 were being written, so a rename then would have meant up to three more sets of conflicts.
- The full execution pass must run at least once: 5 to 13 minutes.

The additive alternative costs one schema line, one checker branch and zero content edits. For Hoist, I would keep the additive-only rule even inside one repository, because the authors pay for a breaking change, not its author.

**Deprecation** is how you remove something without breaking anyone: mark it as old, warn on every use, wait until uses reach zero, then delete it. Hoist has no formal deprecations in `lib/` yet. `DECISIONS.md` instead records when a feature supersedes an old workaround and says both still work. The next step would be a `@deprecated` JSDoc tag, which editors display with a line through the name, plus a validator warning counting remaining uses. [API design and versioned protocols](03-api-design-and-versioned-protocols.md) covers the same steps for wire protocols.

One small warning sign: the comment above the check schemas says "nine kinds", the custom registry's comment says "the eight built-in check types", and `SPEC.md` lists nine. There are ten types, nine built in. The compiler kept the registry right, but nothing checks counts in prose. Document how to find the list, not how long it is.

## When a registry turns into a framework

A registry maps names to functions of one shape. A **framework** calls your code at many points, in an order it controls, through hooks you must learn. Registries drift toward frameworks one reasonable feature at a time. Watch for these signs:

| Healthy registry | Turning into a framework |
|---|---|
| One function shape per registry | Plugins implement several optional hooks (`before`, `after`, `onError`) |
| The host decides order, and order does not change results | Plugins carry priority numbers to control who runs first |
| Plugins take plain data and return plain data | Plugins receive the host itself and can change its state |
| Plugins never call each other | Plugins look each other up through the registry |
| Registration is a visible line in one file | Plugins register themselves as a side effect of being imported |
| The input type is small and stable | The context object gains a field with every release |

Hoist is mostly on the healthy side, with one row to watch. `CheckContext` already offered the run result, the files, the syntax tree and ways to start more runs. Tooling passes 3 and 4 then added `read`, a `file` option on `callFn`, and `props`, `reads`, `file` and `settle` options on `runDomEvents`. Each was justified; together they mean a new checker author must learn far more than a `RunResult`. Plugins also reach into each other a little: `call.ts` and `dom.ts` import `typeHint` from `value.ts`, and `no-hardcode.ts` imports `lookupBinding` from it. Moving such helpers into a shared module would keep each checker independent.

The fix for a growing context is to split it: a small core every checker gets, plus optional capabilities a checker asks for by name. Do that when the next addition arrives, not before. For where one area of a product should end and the next begin, see [Domain modelling and boundaries](07-domain-modelling-and-boundaries.md).

## Key takeaways

- A registry is a contract with every future plugin. Design its inputs as carefully as a public API, because you cannot see every plugin that depends on them.
- Derive the registry's type from one list of names, as `CheckerRegistry` does with a mapped type, so missing, duplicate or mismatched entries fail at build time. Cover what the types miss with tests.
- Hand plugins a small, stable input such as a fresh `RunResult`, and let the host absorb re-running, ordering and thrown errors.
- Keep escape hatches small, and prefer a narrower registry with a smaller input, like helper predicates, over a fully general hook.
- Validate every plugin by running it, including against input it should reject, and change the contract only by adding optional fields with defaults that preserve old meaning.

## Try it

In a scratch folder outside the repository, copy the registry pattern: a Zod discriminated union of three check types, `CheckOf<T>`, a `CheckerRegistry` mapped type, a `checkers` object, a `CHECK_TYPES` list declared with `satisfies`, and one unit test per checker using a hand-built result. Now add a fourth type, `noErrors`, which passes when the result has no errors. First, predict every place you will need to touch. Then add only the schema member, run the type checker, and fix each error one at a time, noting the file and the reason. Finally, list the places the compiler did not force you to touch (the `CHECK_TYPES` list, the tests, documentation that counts types) and decide, for each, whether a test or a type change should catch it next time. Compare the result with your prediction.

## Senior signals

- When reviewing a new plugin type, they ask what one use costs and how many uses to expect, and want both written in its documentation.
- They make additions to a shared contract optional, with defaults that keep old plugins meaning the same thing, and record each change where plugin authors will see it.
- They notice when an escape hatch or a context object is growing, and propose a narrower registry or a smaller input before the next addition lands.

---

Next: [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md)
