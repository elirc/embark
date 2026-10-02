# Error handling as design

> **Reading time:** 13 minutes
> **Prerequisites:** [Reading stack traces and specs](../01-foundations/03-reading-stack-traces-and-specs.md), [API design and versioned protocols](03-api-design-and-versioned-protocols.md)
> **Summary:** Errors are part of every interface, so decide up front which failures are expected, where each one is caught, what context it carries, and what the person who sees it should do next.

## Errors are part of the interface

When you design a function, you usually think about its inputs and its return value. Its failures are just as much a part of what it promises. A function that can throw three different errors has a wider interface than its type signature admits, and every caller has to know about them.

Treating errors as design means deciding, before you write the code, three things: which failures are expected, where each kind is handled, and what the person who finally sees it is told. Hoist is a good teacher here, because it has two audiences for errors. Engineers need errors from Hoist's own code to be loud and traceable. Learners hit errors in their own code all day, and for them an error message is a lesson.

## Three categories

Most failures fall into one of three groups, and each group calls for a different response.

| Category | Hoist examples | How to handle |
|---|---|---|
| Expected domain errors | Wrong password, email already registered, a check fails, the learner's code throws, billing is not configured | Model them as values. Show a specific, helpful message. Do not log as errors. |
| Bugs | A check function reads a field that does not exist, a merge produces a duplicate key, a component renders `undefined` | Let them fail loudly. Catch at a boundary, log with context, show a generic message. Fix the code. |
| Environment failures | Network down, IndexedDB blocked in a private window, storage quota full, a worker fails to start | Expect them in aggregate. Retry where safe, degrade gracefully, tell the user what still works. |

The most common mistake is mixing these up. If you treat a bug as an expected error, you hide it behind a friendly message and never fix it. If you treat an expected error as a bug, you spam your logs and frighten users. Notice that in Hoist, an exception thrown by the learner's code is an expected domain error from the platform's point of view. It is product data, not a crash.

## Choosing an error type

### Custom Error subclasses for exceptional cases

When something should stop the current operation and travel up the stack, throw an `Error`. Give it a subclass when callers need to tell it apart, and set `name` so it survives serialization and shows up in logs.

*Illustrative sketch, not code from the repository.*

```ts
export class SyncError extends Error {
  override name = "SyncError";
  constructor(message: string, readonly status: number, options?: { cause?: unknown }) {
    super(message, options);
  }
}

async function postBatch(body: string): Promise<Response> {
  try {
    const res = await fetch("/api/progress/sync", { method: "POST", body });
    if (!res.ok) throw new SyncError(`sync rejected with ${res.status}`, res.status);
    return res;
  } catch (err) {
    if (err instanceof SyncError) throw err;
    throw new SyncError("sync request failed before a response", 0, { cause: err });
  }
}
```

The `cause` option (standard since ES2022) keeps the original error attached when you rethrow with more context. Log tools and the browser console show the chain. Adding context while keeping the cause is almost always better than either rethrowing the bare error or replacing it.

### Result values for expected failures

When failure is a normal outcome that the caller must handle, return it instead of throwing. A Result type makes the failure visible in the signature, so TypeScript forces the caller to deal with it.

*Illustrative sketch, not code from the repository.*

```ts
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

interface BillingProvider {
  startCheckout(userId: string): Promise<Result<{ url: string }, "not_configured" | "unavailable">>;
}

export const unconfiguredBilling: BillingProvider = {
  async startCheckout() {
    return { ok: false, error: "not_configured" };
  },
};
```

The spec's default `BillingProvider` shows "billing is not configured". That is not a bug and not an outage; it is the expected state of a fresh install. Modeling it as a Result means the pricing page cannot forget to handle it, and nobody's error dashboard fills with noise. A good page then says plainly that checkout is not available on this installation, and, for whoever runs it, that billing has not been configured.

### Error codes in API responses

Across a network, exceptions do not exist; you have status codes and bodies. [API design and versioned protocols](03-api-design-and-versioned-protocols.md) recommends one error shape with a discriminated union of `code` values. The client switches on `code`, never on the message text, so the copy can change without breaking anything.

## Where to catch

Catch errors at boundaries, not everywhere. A boundary is a place where you can do something useful: turn the error into a response, show it to a person, retry, or record it. In Hoist those places are:

- each API route handler, which turns any thrown error into a typed JSON error and logs bugs with a request id;
- the runner host, which turns anything from the sandbox into `error` or `timeout` events;
- the sync loop, which keeps failed events in the queue and retries with backoff;
- React error boundaries around major regions of the UI.

Between boundaries, let errors propagate. A `try`/`catch` in the middle of a function that only logs and continues is usually wrong. It turns a clear failure into a confusing one further along.

Never swallow an error. An empty `catch {}` hides a fact you will need later. If you truly mean to ignore a failure, such as a best-effort cache write, say so in a comment and record it at debug level. [Observability for frontend engineers](../04-systems/06-observability.md) covers what to record and how.

## React error boundaries: what they catch and what they miss

An error boundary is a React component that catches errors thrown while rendering its children and shows a fallback instead of unmounting the whole page. In the Next.js App Router, an `error.tsx` file in a route segment acts as one.

They catch errors thrown during rendering, in lifecycle methods, and in constructors of the components below them. They do not catch errors in:

- event handlers (a click handler that throws);
- asynchronous code (a `setTimeout` callback, a rejected promise, an `await` in an effect);
- the boundary itself;
- server-side rendering, which has its own handling.

So an error boundary is not a general safety net. For event handlers and async work, catch at the point where you can update state ("save failed, retrying") or report it to a global `unhandledrejection` listener for logging.

Place boundaries so failures stay small. If the visualizer panel crashes, the editor and the learner's code should be untouched. A boundary around each workspace pane (instructions, editor, result, visualizer) gives you that. A single boundary at the root would replace the learner's whole workspace with an error page because one panel had a bug.

## Messages people can act on

Every message a person sees should answer three questions: what happened, why it probably happened, and what to do next. Section 8 of the spec adds two rules about tone: failure feedback is neutral in tone and specific in content, and red is only for real errors.

Compare two messages for a sync failure:

- Weak: "Error: request failed."
- Better: "Your progress is saved on this device. We could not reach the server, so it will sync when you are back online."

The second one says what happened, reassures the learner that nothing is lost, and tells them they need to do nothing. Neutral, specific and actionable. Writing these well is a shared job with product and design, as [Working with product and design](../06-people/07-working-with-product-and-design.md) discusses.

## Worked example: explaining learner errors

The spec asks Hoist to show, for runtime and syntax errors, the original message plus a plain-language explanation, the likely cause, and the offending line highlighted. It lists at least 25 errors, including undefined variable, calling a non-function, reading a property of undefined or null, reassigning a const, use before declaration, redeclaration, unexpected token, missing bracket or quote, unexpected end of input, not iterable, stack overflow, unhandled promise rejection and loop timeout.

This is a small but real design problem, because error messages are not standardized. JavaScript engines word them differently. Reading a property of `undefined` gives a message like `Cannot read properties of undefined (reading 'x')` in Chromium, a message that starts `can't access property "x"` in Firefox, and one like `undefined is not an object (evaluating ...)` in Safari. A stack overflow is a `RangeError` in Chromium and Safari but an `InternalError` with the text `too much recursion` in Firefox. Wording also changes between engine versions.

### The design

Separate the problem into three parts:

1. **Classification:** map an engine error (name plus message) to a stable explanation id.
2. **Content:** for each id, a title, a plain explanation and a likely cause, written as data so writers can edit them without touching code.
3. **Presentation:** show the original message, the explanation, and highlight the line that the runner has already mapped back to the learner's source.

Classification is a table of matchers. Each matcher names the error type and a list of patterns, one per known engine wording. Named capture groups pull out details such as the variable or property name, so the explanation can say "`score` is not defined" rather than "a variable is not defined".

*Illustrative sketch, not code from the repository.*

```ts
type ExplanationId = "undefined-variable" | "property-of-nullish" | "stack-overflow" | "unknown-type-error" | "unknown";

type Matcher = { id: ExplanationId; names: readonly string[]; patterns: readonly RegExp[] };

const MATCHERS: readonly Matcher[] = [
  { id: "undefined-variable", names: ["ReferenceError"],
    patterns: [/^(?<name>[\w$]+) is not defined$/, /^Can't find variable: (?<name>[\w$]+)$/] },
  { id: "property-of-nullish", names: ["TypeError"],
    patterns: [/^Cannot read properties of (?<value>undefined|null) \(reading '(?<prop>[^']*)'\)/,
               /^can't access property "(?<prop>[^"]*)", .* is (?<value>undefined|null)$/,
               /^(?<value>undefined|null) is not an object/] },
  { id: "stack-overflow", names: ["RangeError", "InternalError"],
    patterns: [/^Maximum call stack size exceeded/, /^too much recursion/] },
];

export function classify(err: { name: string; message: string }) {
  for (const m of MATCHERS) {
    if (!m.names.includes(err.name)) continue;
    for (const p of m.patterns) {
      const hit = p.exec(err.message);
      if (hit !== null) return { id: m.id, details: { ...hit.groups } };
    }
  }
  const id: ExplanationId = err.name === "TypeError" ? "unknown-type-error" : "unknown";
  return { id, details: {} };
}
```

The fallback matters as much as the matchers. An unrecognized error still gets a useful, general explanation for its type, plus the original message. It never gets nothing, and it never gets the wrong specific explanation. Wrong help is worse than general help.

### Errors Hoist creates itself

Some entries in the list are not engine errors at all. The loop guard throws its own error when a loop has run for 3 seconds, and the host reports a timeout when it terminates a console-mode worker after 5 seconds. Give these their own error classes with distinct `name` values, so classification is exact rather than pattern-based, and so the message can be friendly from the start: the loop ran too long, here is the line where it started, check that its condition can become false.

The visualizer's 2,000-step cap is different again. It is not an error in the learner's code; it is a limit of the tool. Present it as information, not as a failure: the replay shows the first 2,000 steps, and a smaller input will show the whole run. Do not color it red.

An unhandled promise rejection in learner code will not reach a `try`/`catch` in the runtime. The sandbox needs an `unhandledrejection` listener that reports it through the protocol as an ordinary error event.

### Testing the explanations

Treat engine messages as fixtures. Collect real `{ name, message }` pairs by running small broken snippets in each browser engine you support. Playwright can drive Chromium, Firefox and WebKit, so this collection can be automated. Store the pairs in a checked-in file and write a table-driven test that every fixture maps to the expected id. Add two more tests: every explanation id has written content, and every id in the required list has at least one fixture. When a browser update rewords a message, the fixture test is where you find out. [Exercise 2: Build the error explanation engine](../07-practice/02-error-explanation-engine.md) builds this end to end, and [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md) explains where such tests sit.

## Check failure messages

The same thinking applies to the checker. The spec says each check's failure message says what was expected and what was found, without giving the answer. Compare:

- "Wrong." This says nothing.
- "Call `move(50)` four times." This gives the answer away.
- "Expected 4 calls to `move`; found 3." This is specific, neutral, and leaves the thinking to the learner.

Only the first failing check is shown, with the rest collapsed, so one mistake does not bury the learner in five messages. That is error design too: decide not only what each message says, but how many you show at once.

## Key takeaways

- Sort failures into expected domain errors, bugs and environment failures, and handle each group differently.
- Use Result values or error codes for expected failures, Error subclasses for exceptional ones, and `cause` to add context when rethrowing.
- Catch at boundaries where you can do something useful; never swallow errors, and remember React error boundaries miss event handlers and async code.
- Every user-facing message says what happened, why, and what to do next, in a neutral tone with specific content.
- When inputs vary by environment, such as engine error messages, classify them with a tested table of patterns plus a safe fallback.

## Try it

Pick five errors from the spec's list. For each, write a tiny broken JavaScript snippet that triggers it, run it in two different browsers, and record the error name and message from each. Then write matchers that map all ten fixtures to five explanation ids, a fallback for anything else, and a table-driven test. Finally, write the plain-language explanation and likely cause for one of them, and ask a colleague who did not write it whether it tells them what to do next. [Exercise 2: Build the error explanation engine](../07-practice/02-error-explanation-engine.md) continues from here.

## Senior signals

- They decide which failures are expected before writing code, and it shows in the types: Results and error codes for expected cases, thrown errors for bugs.
- In review, they flag empty `catch` blocks, rethrows that drop the `cause`, and error boundaries placed so wide that one panel's bug wipes the page.
- They rewrite vague messages so each one says what happened and what to do next, and they back message mappings with fixtures from real environments.

---

Next: [Writing design docs and ADRs](06-design-docs-and-adrs.md)
