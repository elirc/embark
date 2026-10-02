# lib/checker

The checker decides whether a learner's code does what a task asks, and says what it found when
it does not (SPEC 5.7, 5.8, 7). It is isomorphic TypeScript: the lesson player and workspace run
it in the browser next to the sandbox, the validator runs it in headless Chromium through the
`/dev/check` harness, and unit tests run it in Node.

## How a check runs

```
runTask(sandbox, request, checks)
  1. sandbox.run(request)           a FRESH run, never the live preview
  2. createCheckContext(...)        result, files, ast, parse(), callFn(), runDomEvents(), run()
  3. for each check, in order       checkers[check.type](check, ctx) -> CheckResult
  4. TaskResult { pass, results, firstFailure }
```

- `index.ts` exports everything: `runTask`, `runExercise`, `runChallenge`, `run`, `checkers`,
  `explainError`, `explainOutputHints`, request builders and equality helpers.
- `run.ts` holds the registry (`checkers`, typed `CheckerRegistry`) and `runTask`. Every check
  is evaluated so the Tests tab can list them all; the UI expands only `firstFailure`. A checker
  that throws becomes a failed result.
- `context.ts` builds the `CheckContext`. A sandbox keeps only its latest run, so the context
  re-runs the base files when needed: `callFn` after a `ctx.run`, and every `runDomEvents` call
  (each dom check with events starts from a clean page).
- `request.ts` builds `RunRequest`s from content (`exerciseRequest`, `projectRequest`,
  `exampleRequest`, `challengeRequest`): entry defaults, helpers inferred from imports, seed,
  fake clock, fixtures, and `animate: false`.
- `exercise.ts` applies the six exercise passing rules; `challenge.ts` runs challenge tests.
- `explain-error.ts` turns runtime and syntax errors into plain-language explanations.
- `lib/runner/format.ts` renders values and console output exactly as the console panel does;
  the `output` check compares that text.

## The nine check types

| type          | file                     | what it looks at                                                        |
| ------------- | ------------------------ | ----------------------------------------------------------------------- |
| `output`      | `checks/output.ts`       | console text (equals / contains / matches, whitespace, case)            |
| `value`       | `checks/value.ts`        | a top-level binding or export (dotted paths allowed)                    |
| `call`        | `checks/call.ts`         | the return value or thrown error of a learner function                  |
| `helperCalls` | `checks/helper-calls.ts` | recorded helper calls: sequence, count, or a named predicate            |
| `dom`         | `checks/dom.ts`          | the page after optional events: exists, count, text, attr, class, style |
| `structure`   | `checks/structure.ts`    | the AST: declarations, loops, method calls, recursion, keywords         |
| `noHardcode`  | `checks/no-hardcode.ts`  | re-runs with changed source values; the result must change              |
| `tests`       | `checks/tests.ts`        | learner tests (hoist/test) vs a correct and several broken versions     |
| `custom`      | `checks/custom.ts`       | a named function in `custom/`                                           |

## Writing good messages

A failure shows `"<authored message> Found: <what the run produced>."` The checker writes the
"Found" part; the author writes the first sentence. Good authored messages:

- **Say what should be true, in the learner's terms**, not how the check works:
  "The countdown should print 3, 2 and 1, then the lift-off line." rather than "Output mismatch."
- **Never contain the answer.** "The console should show the launch message exactly as written."
  is fine; "Print `Ready for launch`" in the message would hand it over when the prompt only
  describes it. If the prompt already states the exact text, repeating it is harmless.
- **One idea per check.** Two checks with two messages ("the stars should be gold", "the lines
  should be blue") point at the problem better than one combined check.
- **Order checks from broad to specific.** The first failing check is the one the learner sees,
  so put "something was printed" style checks before exact-format checks.
- **End with a full stop**; the checker adds one if you forget, then appends "Found:".

The "Found" clause describes the learner's own result: their output (with neutral hints such as
"the letters match but some capitals differ"), their value with a type hint ("(text, not a
number)"), the call and what it returned, the pen calls they made, or the element and its text.
Runtime errors are appended in plain words. It never prints the expected value.

## Adding a predicate

Predicates answer questions about recorded helper calls that a plain sequence cannot, such as
"is the shape closed?".

1. Create `predicates/<name>.ts` exporting a `HelperCallPredicate`:
   `(calls, args) => { pass: boolean; actual?: string }`. `calls` holds only the check's helper.
   `actual` becomes the "Found" clause, so describe what was drawn, not what was wanted.
2. Register it by name in `predicates/index.ts`. The validator rejects unknown names.
3. For pen geometry use `simulatePen(calls)` from `predicates/pen-sim.ts`; it replays the calls
   through the pen helper's own model, so it always agrees with the canvas.
4. Add unit tests in `tests/unit/checker-predicates.test.ts` with realistic calls.

Shipped: `drawsClosedShape [minLines]`, `usesAtLeastNColors [n]`, `circlesAt [points, radius?]`,
`linesConnect [points]`, `travelsWithPenUp [x, y]`, `gridHasPattern [rows, legend?]`.

## Adding a custom check

Use sparingly: prefer the built-in types, which authors and reviewers already understand.

1. Create `custom/<name>.ts` exporting a `CustomCheckFn`: `(args, ctx) => Promise<{ pass,
message?, expected?, actual? }>`. `message` becomes the "Found" clause.
2. Register it in `custom/index.ts`.
3. Test it in `tests/unit/checker-checks.test.ts`.

Shipped: `logsTypes [types]` (the console received a value of each listed type).

## Adding a check type

1. Add its Zod schema to `CheckSchema` in `lib/content/schemas.ts` (with a `message`).
2. Write `checks/<type>.ts` exporting a `Checker<CheckOf<"type">>`; use `fail(message, found)` and
   `pass(text)` from `feedback.ts`.
3. Register it in `checkers` in `run.ts` (the `CheckerRegistry` type makes this mandatory).
4. Document it in `content/README.md` and add unit tests with a `FakeSandbox`
   (`tests/fixtures/sandbox/fake-sandbox.ts`).

## Testing

- `tests/fixtures/sandbox/fake-sandbox.ts`: a `Sandbox` over canned `RunResult`s for checker unit
  tests.
- `tests/fixtures/sandbox/vm-sandbox.ts`: a Node `vm` sandbox that really runs console and canvas
  code (helper calls are recorded, hoist/test is emulated) so exercises, challenges and the
  validator can be tested without a browser. It is test-only and not secure.
- `tests/e2e/check-harness.spec.ts` runs the checker against the real runner in Chromium.
