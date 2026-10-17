# Contract and consumer-driven testing

> **Reading time:** 23 minutes
> **Prerequisites:** [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md), [Testing strategy and the pyramid](01-testing-strategy.md), [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md)
> **Summary:** When two programs ship separately, test the agreement between them directly: shared schemas, consumer-written expectations and compatibility fixtures that catch a breaking change before either side deploys.

A learner works offline on a train for a week. Each lesson they finish is written to an IndexedDB queue on their laptop, in the shape their copy of Hoist used on the day they wrote it. Meanwhile you ship three releases. On Sunday the laptop reconnects and sends last week's events to this week's server. Will they parse? Will the response mean what last week's client thinks it means?

No end-to-end test you have answers that, because every end-to-end test runs one client and one server built from the same commit. This chapter is about the tests that do answer it.

Designing a protocol that survives version skew is covered in [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md), rolling out while old clients run in [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), and versioning between services in [Service boundaries and contracts](../08-system-design/07-service-boundaries-and-contracts.md). This chapter asks a narrower question: how do you test the agreement itself, quickly, every time either side changes?

## Why integration tests are not enough

Some terms first. A **contract** is everything one program relies on another program to do at a boundary: the shape of the messages, what they mean, which errors come back and when, and the limits on size and rate. The **consumer** is the side that sends requests and reads answers. The **provider** is the side that answers. An **integration test** checks that two or more real parts work together. An **end-to-end test** drives the whole system, usually through a browser. A **contract test** checks one side against the agreement, without the other side running.

Integration and end-to-end tests answer one question well: do these exact builds work together? They answer three others poorly.

### Too many version combinations

Hoist's client and server are built from one repository and deployed together, which sounds like one version alive at a time. It is not. Here is who can be talking to the server at any moment:

| Party | Where its version comes from | How old it can be |
|---|---|---|
| A tab left open | The JavaScript loaded when the tab opened | As old as the tab |
| A page served offline | The service worker's page cache (`lib/offline/caching.ts`, strategy `page`) | As old as the cached page |
| The unsent sync queue | Events written to the IndexedDB database `hoist-sync` and sent later, unchanged, by `flush` in `lib/progress/sync.ts` | As old as the oldest unsent event |
| The sandbox runtime | `/sandbox/runtime.js`, a fixed URL that the service worker serves stale-while-revalidate (`strategyFor` in `lib/offline/caching.ts`) | Up to one fetch behind the page that loads it |
| The server | The current deploy, or the previous one after a rollback | One release either way |

Stale-while-revalidate means the cache answers first and fetches a fresh copy in the background for next time. So for a while after a deploy, a page from one build can load the sandbox runtime from the build before.

A rough estimate shows the size of the problem. The numbers are made up but plausible. Say you release twice a week, and a tab, a cached page or an unsent queue can live for two weeks. That is about four client builds alive at once. Allow for one rollback, and the server can be one of two builds. Four clients times two servers is eight pairs for the sync API alone. PROGRESS.md records one full Playwright run of 339 tests against a production build taking 13.4 minutes with three workers. Eight pairs would take 8 × 13.4 ≈ 107 minutes of test time, before you count the time to build and start eight combinations. And next week the list of old builds changes again.

### Too slow to run on every change

If you rename a field in the sync response, you want to know in seconds that some client still reads the old name, not after a 13-minute run. Most contract tests in Hoist run inside Vitest with no browser and no server: they parse a value with a schema, or call `applySync` from `lib/progress/server.ts` against an in-memory database.

### Run by the wrong person

The person who breaks a contract is the person who changes one side of it, and they need to find out before they merge. An end-to-end suite run nightly, or owned by another team, tells someone else the next day. A contract test runs in the build of the side that changes.

So you cannot test every pair. You can test each side against the agreement, and the agreement against its own history, cheaply, quickly and in the build of whoever changes something.

## What a contract covers

A contract is more than a type definition. Ask six questions of any boundary.

| Aspect | The question | Sync API (`POST /api/progress/sync`) | Host and sandbox protocol |
|---|---|---|---|
| Shape | Which fields, of which types, are required or optional? | `SyncRequestSchema` in `lib/progress/sync-schema.ts` | `parseHostMessage` and `parseSandboxMessage` in `lib/runner/types.ts` |
| Meaning | What does a value stand for, in which unit? | `completedAt` is milliseconds since 1970; an `activity` event carries a device's absolute counters for a day, not an increment | `v` is the protocol version; `done` carries the complete, authoritative `RunResult` |
| Errors | Which failures come back, and what should the other side do? | 400 rejects the whole body; 401 means the session ended | A malformed message is dropped, not answered |
| Limits | How big, how many, how long? | `MAX_EVENTS_PER_BATCH` (500), the per-file limits in `lib/progress/limits.ts`, and an 8 MiB body cap in the route | `MAX_CONSOLE_ENTRIES` (1,000), `DEFAULT_TIMEOUT_MS` (5,000) |
| Ordering | Does the order of messages matter? | Batches go out in order, but every event is state-based so the server tolerates replays and reordering | `ready` comes first; the host drops any message whose `runId` is not the current run's (`lib/runner/host.ts`) |
| Idempotency | Is sending the same thing twice safe? | Yes by design, as the header of `sync-schema.ts` explains | A second `run` in the same sandbox is ignored: one run per sandbox context (`lib/runner/sandbox/executor.ts`) |

**Idempotent** means applying an operation twice leaves the same result as applying it once.

The rows people forget are errors and limits. Here is the error part of the sync contract, read from the code. The route uses `guardMutation`, `requireSession` and `readBody` from `lib/auth/api.ts`; the client's reaction is in `flush` in `lib/progress/sync.ts`.

| Server answer | When | What `flush` does |
|---|---|---|
| 200 with `applied` ids | The body parsed | Deletes the acknowledged events from the queue |
| 400 `validation` or `bad_request` | The body failed the schema or was not JSON | Resends the batch one event at a time and drops only the events still refused |
| 401 | No valid session | Pauses sync but keeps queueing |
| 403 `forbidden_origin` | The Origin header is not this site | Treats it as a transient failure: backs off (1 s doubling to 60 s) and retries |
| 413 `payload_too_large` | The body is over 8 MiB | The same: backs off and retries |
| Network failure (status 0) | Offline | The same, and retries at once when the browser comes back online |

Writing the table out is already a test of the contract, and it raises a question. A 413 is not transient: the same batch will be too large every time. Under the current mapping, a batch that ever exceeded the cap would be retried for as long as the tab stayed open, and every event behind it would wait. Is that reachable? We come back to this in the section on Hoist's sync contract, with arithmetic.

## Three ways to keep a contract

There are three common ways to keep two sides in agreement. They are not exclusive, and Hoist uses a little of each.

### Shared code

Both sides import one module that defines the messages. In TypeScript this is often a Zod schema. Zod is a library that describes a shape once and gives you both a runtime check (`parse`, `safeParse`) and a static type (`z.input`, `z.output`). If someone changes the schema in a way the other side's code cannot handle, the type checker fails.

This is the cheapest option and the strongest within one build. Its limit is that it agrees with itself. A module shared at build time says nothing about a client built last week, because last week's client has last week's copy of the module baked into its bundle.

### Schema-first with compatibility rules

The contract is written as a separate artifact: a JSON Schema, an OpenAPI document or a Protocol Buffers file. Each side generates or writes its code from it. The schema file is versioned, and a checker compares each new version with the previous one against a list of rules, such as "a new field must be optional" and "never reuse a removed field's number". A change that breaks a rule fails the build.

This works across languages and teams, and it tests the change itself, not just today's code. Its limit is that the rules are about shape. A schema checker cannot tell that you changed a field from milliseconds to seconds.

### Consumer-driven contracts

Each consumer writes down the interactions it relies on: "when I send this request, I expect a response with at least these fields, of these types". These recorded expectations are the contract. The provider's build replays every consumer's expectations against its real code and fails if any is not met. The idea was described in "Consumer-Driven Contracts: A Service Evolution Pattern" by Ian Robinson.

Tools such as Pact automate the loop. The consumer's unit tests run against a mock provider that records each interaction into a contract file, which is published to a shared store, often called a broker. The provider's build fetches the contracts and replays each interaction against the real provider. Before a deploy, a check asks the store whether this version has been verified against the other side's deployed versions.

The strength is precision. The provider learns exactly which fields are in use, so it can remove the others safely. The cost is machinery and discipline: the consumers have to keep their recorded expectations honest and small.

### Choosing

| | Shared code | Schema-first | Consumer-driven |
|---|---|---|---|
| Best when | One repo, one language, deployed together | Many consumers, several languages, a public API | A few known consumers that deploy on their own schedules |
| Catches | Any mismatch inside one build | Breaking changes to the schema, version against version | A provider change that breaks something a real consumer uses |
| Misses | Old builds still running | Changes in meaning; fields nobody uses | Uses no consumer recorded |
| Cost | Almost none | A schema file and a checker | Recording, a store, verification in every provider build |
| Hoist uses it for | `sync-schema.ts`, `limits.ts` | The content schemas, in effect | A small, in-process version in the sync client tests |

## Hoist's contracts, read from the code

### The sync protocol

`lib/progress/sync-schema.ts` defines the request: an optional guest `snapshot`, up to 500 `events` (`MAX_EVENTS_PER_BATCH`), optional `settings`, the learner's `today` and a `full` flag. The route `app/api/progress/sync/route.ts` validates every body with `readBody(request, SyncRequestSchema, MAX_SYNC_BYTES)`.

Look closely at how the client uses the module:

```ts
// lib/progress/sync.ts
import type { SettingsPayload, SyncEventInput } from "./sync-schema";
```

It imports types only. TypeScript erases them at build time, so the client never runs the schema. The agreement on shape is checked by the compiler, once, when the bundle is built. That is a fair choice: it keeps Zod out of the client's sync code. But it means the shared module is a contract test for one build only.

The response goes the other way and is not shared at all. The server returns a `SyncResult`, declared in `lib/progress/server.ts`. The client reads it as `SyncResponse`, a separate, hand-written interface in `lib/progress/sync.ts`. Today they match field for field. Nothing makes them match. If someone renamed `applied` on the server, the client would still compile, read `undefined`, and delete none of the events it sent.

#### The size limits: a real contract test

The best example of contract testing in Hoist came from a bug. The "App review" section of PROGRESS.md records that "an oversized guest snapshot (a file over the server limit) made the sign-in merge fail on every load". The schema refused the whole request, so one large file blocked everything.

The fix moved the limits into `lib/progress/limits.ts`, a small module without Zod that both sides can import. It holds `MAX_FILES` (50), `MAX_FILE_CHARS` (200,000), `MAX_ID_CHARS`, `MAX_PATH_CHARS` and `MAX_NAME_CHARS`, and a function, `codeFitsSync`, that says whether a saved file set fits. The schema uses the constants. The device store (`lib/progress/local.ts`) and the sign-in snapshot in `signInMerge` use `codeFitsSync`, so code that does not fit stays on the device and is never sent.

That creates two implementations of one rule: the hand-written `codeFitsSync` and the Zod `SavedCodeSchema`. `tests/unit/sync-server.test.ts` has a block called "code size limits (device side agrees with the protocol)". It feeds eight cases, from "a small file set" through "one file too many" to "a very long id", to both, and asserts they agree:

```ts
// tests/unit/sync-server.test.ts
expect(codeFitsSync(code as never)).toBe(SavedCodeSchema.safeParse(code).success);
```

Notice what the test does not do. It does not hard-code "accepted" or "rejected" for each case. It asserts that the two sides give the same answer. If someone raises `MAX_FILE_CHARS` in the schema but not in `codeFitsSync`, this test fails, whichever direction is wrong. That is the core move of a contract test: put the same input to both sides of the agreement and compare.

#### Agreements no test pins yet

Reading the code at the time of writing, three agreements in the sync contract are kept by coincidence rather than by a test. Each is a good first contract test to write.

**Batch size.** The client sends at most `SYNC_BATCH_SIZE` events per batch, a literal 200 in `lib/progress/sync.ts`. The server accepts up to `MAX_EVENTS_PER_BATCH`, a literal 500 in `sync-schema.ts`. The client does not import the server's number, so a one-line test should pin the relation. There is a second path: `signInMerge` sends the whole compacted queue in one request, without slicing it to 200. Compaction keeps only the latest `code`, `activity` and `settings` event per key; completions, reveals, review cards and achievements each stay separate. A queue that built up during a long pause, such as after a 401, could pass 500 events, and then the sign-in request would get a 400 that nothing on that path splits. Write the test before you trust this reading or the code.

**Whole-body size.** The per-field limits are shared, but the 8 MiB cap, `MAX_SYNC_BYTES`, is private to the route file. Do the arithmetic. One `code` event at the limits can hold 50 files × 200,000 characters = 10,000,000 characters, which is at least 10,000,000 bytes in UTF-8, since every character takes one byte or more. The cap is 8 × 1,024 × 1,024 = 8,388,608 bytes. So a single event that passes `codeFitsSync` can be about 1.2 times larger than the body the route accepts. The client would treat the resulting 413 as transient and retry. A batch reaches the cap sooner: compaction keeps one `code` event per file set, so five file sets of 2,000,000 characters each, every one within the limits, already make a body over 8 MiB. A learner is unlikely to do this, but nothing in the tests says they cannot. The test that pins this would fail today, which is its value: someone has to decide which number moves.

**The response.** A test can call `applySync` and parse the result with a Zod schema that mirrors `SyncResponse`. That turns a silent rename into a red test. The "Try it" at the end of this chapter asks you to write it.

*Illustrative sketch, not code from the repository. `SYNC_BATCH_SIZE` is exported from `lib/progress/sync.ts`; `MAX_SYNC_BYTES` is not exported today and would need to move to a shared module.*

```ts
it("the client never builds a batch the server must refuse", () => {
  expect(SYNC_BATCH_SIZE).toBeLessThanOrEqual(MAX_EVENTS_PER_BATCH);
});

it("the largest code event the device will send fits under the body cap", () => {
  // Characters are at least one byte each in UTF-8, so this is a lower bound.
  expect(MAX_FILES * MAX_FILE_CHARS).toBeLessThan(MAX_SYNC_BYTES);
});
```

#### Why shared code is not enough here

Suppose every agreement above is pinned. You have proved that today's client and today's server agree. But a tab opened last Tuesday runs last Tuesday's `sync.ts`, and the `hoist-sync` queue holds events in whatever shape the client used when it wrote them. Shared code cannot speak for those. The only way to know that today's server accepts last Tuesday's request is to keep a copy of that request and parse it, as the section on compatibility over time describes.

### The host and sandbox protocol

The host page and the sandbox talk only through `postMessage`, and every message carries `v: PROTOCOL_VERSION`. The protocol, its message flow and its Zod schemas live in `lib/runner/types.ts`.

`PROTOCOL_VERSION` is defined twice. `lib/runner/types.ts` has `export const PROTOCOL_VERSION = 1 as const`, and so does `lib/runner/constants.ts`. The header of `constants.ts` explains why: the sandbox bundle (`public/sandbox/runtime.js`, built by `scripts/build-sandbox.ts`) must not import `types.ts`, because that would pull Zod and the content schemas into it. So the sandbox side keeps dependency-free copies of the version and the limits.

Two copies of one number will drift unless something holds them together. Here, a test does. `tests/unit/runner-sandbox-parts.test.ts` has "keeps the sandbox constants in step with types.ts and the helper list with the schemas", which asserts that `PROTOCOL_VERSION`, `DEFAULT_TIMEOUT_MS`, `LOOP_GUARD_MS` and `MAX_CONSOLE_ENTRIES` are equal in both modules. The host sends with the copy in `constants.ts` but parses replies with the Zod schemas built from `types.ts`. If someone bumps the version in one file only, the two disagree, and the host drops every message the sandbox sends, starting with `ready`. This test turns that into a failure in the unit suite instead of a broken runner.

Validation is split the same way. The host checks what it receives with Zod (`parseSandboxMessage`). The sandbox checks what it receives with `validateHostMessage` in `lib/runner/sandbox/validate.ts`, written by hand because Zod would add weight and probes `new Function`, which the frame's Content Security Policy forbids. So host messages have two validators: `parseHostMessage` in `types.ts`, which defines the contract, and the hand-written one, which the sandbox actually runs.

Three test files cover the protocol:

| File | What it checks |
|---|---|
| `tests/unit/runner-protocol.test.ts` | Well-formed messages pass `parseHostMessage` and `parseSandboxMessage` in both directions; a wrong version (`v: 2`), an unknown type and a bad payload are dropped |
| `tests/unit/security-protocol.test.ts` | Every variation of a valid `done` message is rejected (a string `v`, a host-only type sent upwards, `null` results and more); `__proto__` keys do not pollute objects; a flood of 20,000 malformed messages passes nothing up; window messages never reach the host |
| `tests/unit/runner-sandbox-parts.test.ts` | `validateHostMessage` accepts well-formed host messages and drops malformed ones; the constants match |

There is a gap between the first and the third. The Zod validator and the hand-written one are each tested with their own lists of examples. Nothing feeds the same list to both. If the Zod schema gains an optional field and the hand-written validator does not, both test files can stay green while the sandbox drops messages the host thinks are valid. The fix is the same move as the size-limit test: one table of messages, both validators, assert they agree.

*Illustrative sketch, not code from the repository.*

```ts
const cases: unknown[] = [
  { v: PROTOCOL_VERSION, type: "ping", nonce: "n" },
  { v: PROTOCOL_VERSION, type: "replay", runId: "r" },
  { v: 2, type: "ping", nonce: "n" },
  { v: PROTOCOL_VERSION, type: "run" }, // missing request
  // ... one row per message type and per optional field
];
for (const message of cases) {
  it(JSON.stringify(message), () => {
    expect(validateHostMessage(message) !== null).toBe(parseHostMessage(message) !== null);
  });
}
```

The version number is only useful if it changes when the contract does, and nothing forces that today. A cheap guard is a snapshot test of the protocol's shape: write the message types and their fields to a stored file, and fail when it changes. The failure prompts one question in review: is this change additive, or must `PROTOCOL_VERSION` move? It matters because the runtime can lag the page by one fetch. With a bump, that lag fails cleanly: the host drops the old runtime's `ready` and gives up after `BOOT_TIMEOUT_MS` (10 seconds, in `lib/runner/frame-transport.ts`). Without one, an old runtime accepts messages whose shape it does not know, and the failure can appear anywhere.

### Content as a contract between authors and the app

Hoist's lessons, projects and challenges are TypeScript modules under `content/`. The app reads them; authors write them. That is a contract between two groups of people who change things at different times.

`lib/content/core.ts` turns each module into validated content in four steps: take its default export, replace file placeholders with file contents, validate it with its kind's Zod schema, and check that its slugs match its folder. The schemas are listed in `CONTENT_SCHEMAS` in `lib/content/schemas.ts`. `scripts/validate-content.ts` then checks references, standards, and finally runs every solution and wrong example in headless Chromium.

This is close to the consumer-driven idea, turned around. Every lesson is a recorded expectation of what the app supports, and the whole content tree is checked against the app on every change. `npm run ci` runs `validate:content` after the unit tests, so an app change that breaks one lesson fails the build. DECISIONS.md states the rule the schemas follow: "Every schema and protocol change is optional, so existing content means what it meant." There are negative fixtures too: `tests/fixtures/content-broken/` holds small trees that must fail, such as `solution-fails`, and `tests/unit/validator-broken.test.ts` checks the validator catches them. A checker that never fails proves nothing.

## Testing compatibility over time

Shared code checks today against today. Compatibility tests check today against the past and, where you can, the past against today.

### Golden fixtures

A **golden fixture** is a saved copy of a real message, kept in the repository and never edited. Each time the shape of a message changes, you add a new fixture next to the old ones. A test parses every fixture with today's schema.

Three rules make them useful:

1. **Capture, do not hand-write.** A fixture should be what a real client sent. Hoist's `tests/unit/sync-client.test.ts` already captures every request body its fake server receives into a `requests` array. Writing a few of those to files gives you real fixtures.
2. **Never edit one.** If an old fixture stops parsing, the schema broke compatibility. Editing the fixture to match hides exactly the failure you wanted to see.
3. **Delete only with a reason.** Remove a fixture only when no client that could send it can still exist, and say so in the change.

*Illustrative sketch, not code from the repository.*

```ts
// tests/unit/sync-compat.test.ts
const dir = path.join(__dirname, "../fixtures/sync-requests");
for (const name of fs.readdirSync(dir)) {
  it(`today's server still accepts ${name}`, () => {
    const body = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
    const parsed = SyncRequestSchema.safeParse(body);
    expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
  });
}
```

Hoist's schemas already contain several decisions such fixtures would protect. `SavedCodeSchema` gives `fileUpdatedAt` a default of `{}`, so a body without it still parses. `ActivityDaySchema` makes `items` and `sources` optional; DECISIONS.md says a row from before milestone 6 "counts as one device, `_`". And `tests/unit/sync-client.test.ts` has "an older server without codeDeletes still merges as before", a small test of the other direction: a new client reading an old server's answer.

### The compatibility table

There are four directions to test. Write them as a matrix and decide, for each, what you need and whether Hoist has it.

| Direction | What must hold | What the test needs | In Hoist today |
|---|---|---|---|
| Old request to new server | Last month's bodies still parse and still mean the same | Golden request fixtures | Not yet; the "Try it" starts it |
| New response to old client | Fields old clients read are still there, with the same types | A schema of what each old client reads | One case: the `codeDeletes` test above |
| New request to old server | After a rollback, the old server accepts what new clients send | The previous release's schema, run against new fixtures | Not tested; [the rollout chapter](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md) recommends shipping acceptance of a new event type one release before any client sends it |
| Old response to new client | A new client copes with an answer that lacks new fields | New fields optional on the client side | Yes: `codeDeletes?` in `SyncResponse` |

The third row is the hardest, because you need the old provider. One practical way is to keep the schema module from the last release in the test tree, or check it out from the release tag in continuous integration, and parse today's fixtures with it.

### Additive changes and the tolerant reader

An **additive change** adds something optional and changes nothing that exists. A **tolerant reader** accepts what it understands and ignores the rest. Both are described in detail in [Service boundaries and contracts](../08-system-design/07-service-boundaries-and-contracts.md). For testing, the point is that each has a test you can write.

For an additive change, the test is that old fixtures still parse and give the same result as before. For a tolerant reader, the test is a fixture with a field the reader has never seen. Zod's `z.object` removes unknown keys by default, so Hoist's request schemas already pass that test. Its discriminated unions do not: an event with an unknown `type` fails `SyncEventSchema`, and the whole body is refused. That is deliberate, and a fixture with an unknown event type documents it.

The idea behind tolerant readers is often traced to the robustness principle in RFC 761, the TCP specification, by Jon Postel: be strict in what you send and generous in what you accept. Treat it as a default with limits. Being generous with an unknown optional field is safe. Being generous with a value you cannot interpret, such as guessing the unit of a number, lets bad data in quietly.

## Provider states and examples

A recorded interaction is only meaningful in a known situation. "Send a code event and expect it in `applied`" depends on whether the account already has a newer copy, or a deletion of that code. A **provider state** is a named precondition that the provider's test setup creates before replaying an interaction, such as "the account has a code deletion at time T".

Hoist's server tests already work this way, without the name. `tests/unit/sync-server.test.ts` opens a fresh in-memory database for each test, inserts one user, and then uses a helper:

```ts
// tests/unit/sync-server.test.ts
const sync = (body: unknown) =>
  applySync(db, userId, SyncRequestSchema.parse(body), { index: INDEX, now: NOW });
```

A test sets up its state by syncing first (a guest snapshot, or a deletion), then sends the request under test. `NOW` is a fixed date, so time is part of the state too.

`tests/unit/sync-client.test.ts` goes one step further. Its fake `fetch` routes `/api/progress/sync` through the real `SyncRequestSchema` and the real `applySync`, returning a 400 for a body that fails validation, "Like the route", as its comment says. So the real client's real requests meet the real provider logic in one process. That is a small consumer-driven check: if the client starts sending something the schema refuses, these tests fail.

Notice its limit. The fake copies the route's behaviour by hand: a 400 for an invalid body, and a 401 when the test switches it into an "unauthorized" mode. It has no 403 from `guardMutation` and no 413 from `readBody`. A copy of a provider inside a consumer test is itself a contract that can drift, and the same agreement test applies: feed the same bodies to the fake and to the real route handler, and compare status codes.

When you write examples, prefer few and specific:

- **One example per behaviour the consumer depends on**, not one per field. "A 400 means split the batch" is a behaviour. "`applied` is an array of strings" is part of every example already.
- **Match on type where the value does not matter.** An event id is any non-empty string up to 100 characters; asserting one exact id blocks harmless provider changes.
- **Match on value where it does.** A day string must be `YYYY-MM-DD`; a `kind` must be `quiz` or `predict`.
- **Include the failure cases.** An oversized file, an unknown event type and an expired session are part of the contract as much as the happy path.

## Where contract tests run and what they block

In Hoist, both sides of every contract live in one repository, so one pipeline checks them. `.github/workflows/ci.yml` has a `ci` job that runs `npm run ci`, which is lint, typecheck, `npm test` and `validate:content`. Every contract test described here is in `npm test`, and the content contract is `validate:content`. A change to the client, the route, the schema or the sandbox runs all of them, and a red job marks the change as failing before it is merged.

That is the simple case. When the two sides live in different repositories, or deploy on different schedules, the placement matters more:

| Event | What runs | What it blocks |
|---|---|---|
| A consumer changes what it sends or reads | The consumer's tests record a new contract version and publish it | Nothing yet; the provider has not verified it |
| A provider changes | The provider verifies every published consumer contract, including those of versions now deployed | The provider's merge, if any deployed consumer's contract fails |
| A new contract is published | The store triggers the provider's verification for that contract | The consumer's deploy, until the provider has verified it |
| Either side is about to deploy | A check asks whether this version is verified against the other side's deployed versions | That deploy |

Two details make this work. The provider verifies against the consumer versions that are deployed, not only the latest; for a browser client that includes old bundles, so Hoist's equivalent is its set of golden fixtures. And the deploy check runs at deploy time, because the other side may have changed since you merged. Keep contract tests fast and out of slow suites, or people will start skipping them.

## What contracts cannot catch

Contract tests check that each side honours an agreement. They cannot check that the agreement is right, or that it holds under conditions the examples do not describe.

**Meaning drift.** The fast-clock bug in [Debugging production issues](07-debugging-production-issues.md) passed every schema check. The event's `at` was a valid millisecond count. What it meant, "the device's clock", differed from what the server assumed, "close to the server's clock". No shape test finds that. What helps is writing meaning into the schema's comments and the protocol header, and testing the edges of meaning directly, as `sync-server.test.ts` now does with an event an hour fast.

**Performance.** A body of 8 MiB minus one byte satisfies the contract. Whether the server can parse and merge it quickly enough is a different question, and the 413 analysis above shows that a body near the limit can be reachable.

**Ordering under load.** Contract tests send one request at a time. Two tabs flushing the same queue at once, or a sign-in merge racing a debounced flush, are questions about concurrency, not shape. They need load and fault testing, the subject of [the next chapter](11-load-and-chaos-testing.md).

**Uses nobody recorded.** A consumer-driven contract covers what consumers wrote down. A field that a client reads in some rare path, and that no test exercises, is invisible to the provider. The provider removes it, every check passes, and the rare path breaks.

**Their own flakiness.** Contract tests are usually deterministic. If one becomes flaky, for example because it reads the clock, fix it as [Flaky tests and test reliability](09-flaky-tests-and-test-reliability.md) describes. A test people have learned to rerun no longer blocks anything.

## Key takeaways

- End-to-end tests check one pair of builds. A real system runs several clients against one or two servers at once, so test each side against the agreement instead of testing every pair.
- A contract covers shape, meaning, errors, limits, ordering and idempotency. Write the error table out; it often shows a status the client handles wrongly.
- The core move of a contract test is to give the same input to both sides of an agreement and assert they agree, as Hoist's `codeFitsSync` versus `SavedCodeSchema` test does.
- Shared code only proves that one build agrees with itself. Old tabs, cached pages and queued events need golden fixtures that today's schema must still parse.
- Contract tests cannot catch changes in meaning, slowness or races; test meaning at its edges and leave load and concurrency to load and chaos testing.

## Try it

Write `tests/unit/sync-compat.test.ts` in a scratch branch. Save three sync request bodies that an older client would send as JSON files under `tests/fixtures/sync-requests/`: a batch with a `code` event whose saved code has no `fileUpdatedAt`; a sign-in body whose snapshot has an activity day without `items` or `sources`; and a batch of `completion` and `activity` events with no `today` field. Assert that each parses with today's `SyncRequestSchema`. Then write a small Zod schema that mirrors the client's `SyncResponse` interface in `lib/progress/sync.ts`. Use the `sync` helper pattern from `tests/unit/sync-server.test.ts` to run each fixture through `applySync`, and assert the result parses with your response schema. Finally, rename `applied` in what `applySync` returns, on a throwaway copy, and confirm your test fails. Write two sentences on which of the three fixtures you would be most worried to lose, and why. For a fuller version with provider states and a rollback check, see [Exercise 20: Contract-test the sync client and server](../07-practice/20-contract-test-the-sync-protocol.md).

## Senior signals

- When they change one side of a boundary, they ask who else is running an older version of the other side, and they name the oldest one.
- They write contract tests that compare two implementations of one rule, rather than tests that hard-code one side's answers.
- They keep golden fixtures of real old messages, refuse to edit them to make a test pass, and record why when one is finally deleted.

---

Next: [Load, soak and chaos testing](11-load-and-chaos-testing.md)
