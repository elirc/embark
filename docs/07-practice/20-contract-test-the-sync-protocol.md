# Exercise 20: Contract-test the sync client and server

> **Level:** 3 Advanced
> **Time:** 6 to 8 hours
> **Draws on:** [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md), [Service boundaries and contracts](../08-system-design/07-service-boundaries-and-contracts.md), [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md), [Exercise 3: A versioned message protocol](03-message-protocol-validator.md), [Contract and consumer-driven testing](../03-quality/10-contract-testing.md)
> **Summary:** Write consumer-driven contract tests that prove old and new versions of Hoist's sync client and server still understand each other, including events that sat in an offline queue for a week.

## Goal

In a copy of the Hoist repository, build a contract suite for `POST /api/progress/sync` and `GET /api/progress`. You finish with four things: recorded contracts stored as data files and named by client version, a provider check that replays every contract from the last N client versions against the real route handler, a schema-diff check that flags changes which are not additive, and a written list of additive-only rules. Then you break the protocol on purpose three ways and show which check catches each break.

## Background

A shared schema module proves that the client and the server agree at one commit. In production they never run at one commit. A tab opened last Tuesday still runs last Tuesday's client. An event written to the offline queue before a deploy is sent, unchanged, after it. A rollback puts an old server in front of new clients. A **contract test** checks compatibility *across* versions, not within one.

Here is the contract as the code states it today:

- **The client**, `lib/progress/sync.ts`. Local changes become events in an IndexedDB queue (database `hoist-sync`). `flush` sends them in order, at most `SYNC_BATCH_SIZE` (200) per request, `SYNC_DEBOUNCE_MS` (1,000 ms) after the last change. Before sending, `compact` drops a `code`, `activity` or `settings` event that a later one in the batch supersedes. The client deletes the ids the server lists in `applied`. It reads the answer through a hand-written `SyncResponse` interface, whose optional `codeDeletes` is "absent from older servers": a small tolerant reader.
- **The status codes the client acts on.** In `flush`, a 400 makes the client resend the batch one event at a time and delete every event the server refuses. A 401 pauses sync and keeps queueing. Every other failure, including a 403, 413 or 429, backs off from 1 second, doubling to 60 seconds. The client does not read `Retry-After`.
- **The server**, `app/api/progress/sync/route.ts`. In order: `guardMutation` (403 if the Origin is wrong), `requireSession` (401), `readBody` with `MAX_SYNC_BYTES` (8 MiB; 413 if larger, 400 for bad JSON or a failed schema), then `applySync` in `lib/progress/server.ts`. The sync route passes no route name to `guardMutation`, so it never answers 429 today.
- **The schema**, `lib/progress/sync-schema.ts`. `SyncRequestSchema` accepts up to `MAX_EVENTS_PER_BATCH` (500) events from a discriminated union of eight types. Its header explains that every event is state-based and idempotent: a replayed or reordered event changes nothing.
- **The read side**, `app/api/progress/route.ts`. `GET /api/progress` returns `data`, `settings` and `certificates`. No code in `lib/`, `app/` or `components/` calls it today; only end-to-end tests in `tests/e2e/` do. Keep that in mind for step 1.

The best existing test is `tests/unit/sync-client.test.ts`. Its fake `fetch` sends the real client's requests through the real `SyncRequestSchema` and the real `applySync` on an in-memory database. It is good at what it does. But it cannot catch a breaking change, because both sides come from the same commit: the client builds its events from the schema module's types, and the fake server parses with that same module. Make a field required and the compiler leads you to make today's client send it. The test goes green. Every event queued before the change now fails.

Read the theory first: golden fixtures and provider states in [Contract and consumer-driven testing](../03-quality/10-contract-testing.md), [consumer-driven contract tests](../08-system-design/07-service-boundaries-and-contracts.md#consumer-driven-contract-tests) and [tolerant readers](../08-system-design/07-service-boundaries-and-contracts.md#tolerant-readers), and why an unknown event type loses data in [Zero-downtime migrations](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md#protocol-and-event-versioning-during-rollout). This exercise builds the machinery. The `postMessage` protocol is [Exercise 3](03-message-protocol-validator.md), storage changes under a fixed wire format are [Exercise 14](14-expand-migrate-contract.md), and the queue itself is [Exercise 9](09-idempotent-offline-queue.md).

## Constraints

- Work in a copy of the repository or a scratch project with stand-ins of the same shape. Do not change the original.
- **Contracts are data, not code.** Each one is a JSON file holding a recorded request, the provider state it needs, and the expected response. Store them in one folder per client version, for example `contracts/sync/<client-version>/<interaction>.json`. Never edit a recorded contract.
- The provider check runs the real handler (`POST` from `app/api/progress/sync/route.ts`, `GET` from `app/api/progress/route.ts`) against every contract from the last N client versions, with a fresh database for each contract.
- Time is part of the provider state. Fix the clock for every replay, and store the recording time in the contract.
- Write the additive-only rules down before step 5, in a short document that names allowed and forbidden changes with one Hoist example each. Allowed, for instance: a new optional field, or a new event type the server already accepts. Forbidden: renaming, tightening a limit, changing a meaning.
- No real secrets or session tokens in contract files. Create the session in the provider setup.

## Steps

1. **Inventory the contract.** List every request shape, response field, status code and limit the client relies on, and where in the code it relies on it. Start from this table and finish it:

   | Status | Who sends it | What the client does | Where |
   |---|---|---|---|
   | 200 | `ok(...)` in the sync route | Deletes acknowledged ids, records `earned` | `flush` |
   | 400 | `readBody` (validation or bad JSON) | Resends one event at a time, deletes refused events | `flush` |
   | 401 | `requireSession` | Pauses sync, keeps queueing | `stopOn` in `flush` |
   | 403 | `guardMutation` (Origin) | Backs off and retries forever | `stopOn` |
   | 413 | `readBody` (over 8 MiB) | Backs off and retries forever | `stopOn` |
   | 429 | Not sent by the sync route today | Backs off; ignores `Retry-After` | `stopOn` |

   Add the limits: 200 per batch on the client against 500 in the schema, and `MAX_SYNC_BYTES` against the per-file limits in `lib/progress/limits.ts`. Add the path that bypasses the 200 cap: `signInMerge` sends the whole compacted queue in one request. For `GET /api/progress`, decide who the consumer is. If only end-to-end tests read it, decide whether they record contracts or the endpoint is internal and free to change. A provider is free to change anything no consumer recorded, so this decision matters.

2. **Record consumer contracts from the client.** `configureSyncForTests` accepts a `fetcher`. Write a recording fetcher that forwards each request to an in-process provider, as the existing test's fake does, and writes the request, the response status and the response body to a contract file. Drive the real client through one interaction per behaviour it depends on: a plain batch, a full 200-event batch, a `code` event without `fileUpdatedAt`, a `codeDelete`, a sign-in with a guest snapshot, a sign-in of the same account (queued events, no snapshot; `signInMerge` always sends `full: true`), a 400 and a 401. In each file, mark which response fields the client reads and how to match each one: by type (an event id is any string) or by value (an `*At` time is milliseconds since 1970 and must equal the recorded value under the fixed clock). Leave volatile fields, such as `certificates`, unmatched unless the client reads them.

   *Illustrative sketch of one contract file, not a file in the repository.*

   ```json
   {
     "client": "2026-09-21-3f9c1ab",
     "interaction": "code event without fileUpdatedAt is applied",
     "providerState": { "now": 1790000000000, "account": "empty" },
     "request": {
       "method": "POST",
       "path": "/api/progress/sync",
       "body": {
         "events": [{ "id": "e1", "type": "code", "code": {
           "scope": "snippet", "scopeId": "s1",
           "files": { "main.js": "let a = 1;" }, "updatedAt": 1789999990000 } }],
         "settings": { "values": {}, "updatedAt": 0 },
         "today": "2026-09-21",
         "full": true
       }
     },
     "response": {
       "status": 200,
       "match": {
         "applied": { "equals": ["e1"] },
         "data.savedCode[0].updatedAt": { "equals": 1789999990000 },
         "settings": { "type": "object" }
       }
     }
   }
   ```

   Hoist has no client version number; `package.json` says `0.1.0`. Choose an identifier, such as the build date plus the commit. If your copy's history does not hold three distinct sync clients, make them: today's, one that adds an optional request field, and one that sends a new event type.

3. **Verify the provider.** For each contract, open a fresh database, create the user and a session, build the provider state, set the clock, and call the route handler with a `Request` that carries the session cookie and a same-origin `Origin` header. `tests/unit/certificates-api.test.ts` shows the pattern: `HOIST_DB_PATH` set to `:memory:` and `createSession` from `lib/auth/accounts.ts`. Call `closeDb` from `lib/db/client.ts` between contracts so the next `getDb` opens a new database. The route calls `applySync` without a `now`, so the server reads `Date.now()`: set the clock with Vitest's `vi.setSystemTime` before you create the session and replay. Compare the response with the matchers.

   Size the version matrix before you build it. A worked estimate; replace the assumptions with your own numbers. The window is the 90 days that `CODE_DELETION_TTL_MS` already assumes a device may stay offline. At 3 releases a week (assumed), that is 13 weeks × 3 = 39 client versions. At 12 interactions each (assumed), that is 39 × 12 = 468 replays. At 20 ms per replay with a fresh database (assumed; measure it), the suite takes 468 × 0.02 s ≈ 9.4 seconds, which fits in every pull request. If it did not, record a new version folder only when a contract differs from the previous version, so N counts protocol changes, not releases.

4. **Diff the schemas.** Zod 4, the version in `package.json`, converts a schema to JSON Schema with `z.toJSONSchema`. Convert `SyncRequestSchema` at the previous release and at the current one, and write a checker that walks both and flags non-additive changes: a property added to `required`, a `maxItems`, `maxLength` or `maximum` that went down, a `minimum` that went up, an enum value or `oneOf` branch removed, a property removed or renamed. Pass `io: "input"`, because the request schema's job is to accept input; in output mode a field with a default, such as `fileUpdatedAt`, shows as required.

   Find this check's blind spots before you trust it. In a quick test, `z.toJSONSchema` dropped a `.refine` without a warning. `FilesSchema` counts files in a refinement, so lowering `MAX_FILES` produces no diff at all, and neither does a change to the `Day` check. Write the blind spots in your rules document, and make sure some recorded contract covers each one.

5. **Break it on purpose, three ways.** Before each break, predict in writing which check catches it. Then make the change in your copy, run all checks, and record what happened.

   | Break | What the client does when it happens | Expected catch |
   |---|---|---|
   | Lower `MAX_EVENTS_PER_BATCH` to 100 | A 200-event batch gets a 400, then goes out as 200 single requests | Schema diff (`maxItems` 500 to 100); the provider check through the 200-event contract from step 2 |
   | Make `stepId` required | An old queued `code` event gets a 400 and is deleted from the queue: the learner's code is lost without a message | Schema diff (`required` grew); the provider check on every contract with a `code` event that has no `stepId` |
   | Send `completedAt` in seconds | The server accepts a valid integer; completions now date from January 1970 | Neither, unless a contract matches the time by value or a rule says what an `*At` means |

   The third row is the lesson. A change of unit passes every check of shape. Add a meaning rule that each recorded contract carries, for example "every `*At` is in milliseconds and lies between 2020 and the provider's clock plus one day", and show that it catches the break. Then try the reverse: the server starts reading `completedAt` as seconds. Show that value matchers on old contracts catch that one.

   Make each failure message one a developer can act on without opening the test. Name the contract and the client version, the status or field that differed, and what that client does as a result:

   ```text
   contract 2026-09-21-3f9c1ab/code-event-without-stepId
     expected 200, got 400 validation (fields: events)
     client effect: flush() resends the batch one event at a time and deletes refused
     events from the queue, so learners on this client lose this code.
   ```

6. **Replay the queue case.** An event written by client N-2 must still apply when client N finally sends it. The queue stores events as they were written, and the new client sends them unchanged inside a new request. Build mixed requests: an N-2 event inside an N request, next to N events. Replay them with the clock set 7 days after the recording, and again at 89 and 91 days, either side of the tombstone window. Check one detail in `eventsToProgress` as you go: an `activity` event's day is judged against the event's own `at`, clamped to the server clock plus 10 minutes, so a week-old event should still count.

   The new client is a reader here too: `compact` runs over old events with today's code. Feed every recorded event from older versions through it, and check that it neither crashes nor merges two events that should stay apart.

## Acceptance criteria

- [ ] The inventory lists every status code, response field and limit the client relies on, with the code location for each, including the 401, 413 and 429 behaviour and the `signInMerge` path.
- [ ] Contracts are JSON files in per-version folders, recorded through `configureSyncForTests`, with matchers that say type or value for each field.
- [ ] The provider check runs the real route handlers against every contract from at least three client versions, each with a fresh database and a fixed clock.
- [ ] The schema-diff check flags each non-additive change in its list, and its blind spots are written down with the contract that covers each.
- [ ] The additive-only rules document names at least three allowed and three forbidden changes, each with a Hoist example.
- [ ] All three breaks were made, each predicted in writing first, and the result of every check recorded, including the break no shape check catches.
- [ ] A meaning rule catches the seconds-for-milliseconds break.
- [ ] Mixed-version requests with N-2 events apply correctly at 7 days after recording.
- [ ] Every failure message names the contract, the client version, the difference and the client's behaviour.

## Stretch goals

- **Block a deploy.** Run the provider check in continuous integration, extending `.github/workflows/ci.yml` in your copy, and fail the deploy, not only the merge, when a contract from a client still in use fails. Say how you know which clients are in use. [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md) covers where such a gate belongs.
- **A deprecation window policy with dates.** Write how long a contract stays in the suite, for example "90 days after the last release that recorded it", with a worked example using real dates, and a check that fails on a contract past its date that nobody retired on purpose. Add an optional version header to sync requests, itself an additive change, so the server can log which clients still send each shape.
- **New request to old server.** Parse today's contracts with the previous release's schema module. This rollback direction shows why the server must accept a new event type one release before any client sends it.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Contract coverage | Happy-path requests only | Every request shape and status code the client uses | Also the `signInMerge` path, response fields matched by type or value with reasons, and an explicit decision about `GET /api/progress` |
| Version matrix | One version against itself | Three or more client versions replayed against the current server | Sized with shown arithmetic, mixed-version queue requests at 7, 89 and 91 days, and a rule for when a new version folder is recorded |
| Break detection | Breaks not tried | All three tried and each result recorded | Predictions written first, schema-diff blind spots found and covered, and a meaning rule that catches the unit change |
| Actionable failures | A bare assertion error | Names the contract and the field | Names the client version, the difference and what that client does to the learner's data |
| Write-up | No rules document | Allowed and forbidden changes listed | Each rule has a Hoist example and the check that enforces it; a reviewer could judge a new change from it alone |

## Reflection questions

1. The existing in-process test and your contract suite both run the real `applySync`. Describe one change only the contract suite catches, and one only the in-process test catches.
2. Which response fields did you match by value, and which by type? Where did a type matcher hide a real break?
3. The client deletes events the server refuses with a 400. That protects the rest of the batch from one bad row. What does it cost during a bad deploy, and would you change it?
4. Contracts cannot see concurrency or load. Which failure would you take to [Exercise 21](21-load-test-the-sync-api.md) or [Exercise 22](22-chaos-drill-the-offline-queue.md) instead, and why does it not belong here?

Back to the [practice set](README.md) or the [Hoist engineering handbook](../README.md).
