# Exercise 21: Load-test the sync API

> **Level:** 3 Advanced
> **Time:** 6 to 10 hours
> **Draws on:** [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md), [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md), [Performance engineering](../04-systems/01-performance.md), [Observability for frontend engineers](../04-systems/06-observability.md), [Load, soak and chaos testing](../03-quality/11-load-and-chaos-testing.md)
> **Summary:** Run an honest load test of POST /api/progress/sync on a production build, find the knee of the latency curve, explain it with Little's law and SQLite's single writer, and compare with the capacity chapter's predictions.

## Goal

Find out how many sync requests a second one Hoist server can carry before learners feel it. End with one capacity number, its error bars, the cause of the limit taken from a CPU profile, and a list of where the [capacity chapter](../08-system-design/10-capacity-cost-and-slos.md) was right and wrong.

## Background

A load test is an experiment. It has a **hypothesis** (a prediction that could turn out false), a **workload** that looks like real traffic, and a **stopping rule** (the condition, written in advance, that ends a step or the whole run). Without all three, the graphs cannot settle anything.

Most load tests measure the **load generator**, the program that sends the traffic. If it runs short of processor time or connections, requests wait inside it, and that wait looks like server latency. If it waits for each answer before sending again, it slows down whenever the server does, and the slow moments vanish from the results. Half of this exercise is proving your generator did neither.

The capacity chapter already designed this test, in "Designing a load test for `POST /api/progress/sync`" and "Environment parity". Read both; do not redesign them. This exercise runs that design and checks its numbers. [Load, soak and chaos testing](../03-quality/11-load-and-chaos-testing.md) explains percentiles and the knee, and its Try it builds a closed-model generator with one account. Here you add seeded accounts, an open model, a profile and a report.

What the route does, from the code:

- `app/api/progress/sync/route.ts` runs `guardMutation` (an Origin check; this route has no rate limit), `requireSession`, then `readBody` with an 8 MiB cap. `readBody` in `lib/auth/api.ts` calls `JSON.parse`, then `SyncRequestSchema.safeParse`, a Zod validation.
- `applySync` in `lib/progress/server.ts` calls `loadProgress`, which reads the learner's whole history. It merges, then `saveProgressDiff` finds changed rows by comparing `JSON.stringify` of every row before and after, and writes them in one transaction. After the write, `maybeIssueCertificates` runs, and the route adds `listCertificates` to the response.
- `lib/db/client.ts` opens one better-sqlite3 connection per process and sets `journal_mode = WAL`. better-sqlite3 is synchronous: while a query runs, the whole Node.js process waits. There is one writer, and it runs on the only thread that serves requests.
- The client (`lib/progress/sync.ts`) sends batches of up to 200 events (`SYNC_BATCH_SIZE`), one batch at a time per device: `flush()` never has two requests in flight. The server accepts up to 500 (`MAX_EVENTS_PER_BATCH`).

`npm run perf` (`scripts/perf.ts`) does not help here: it measures page performance with one throttled browser and an idle server, and says nothing about API load. [Exercise 13](13-profile-and-fix-a-slow-page.md) and [Exercise 6](06-performance-budget-in-ci.md) use it.

## Constraints

- **Production build only:** `npm run build`, then `npm run start`, never `next dev`. `HOIST_DIST_DIR=.next/load` keeps your build separate.
- **A separate database file,** set with `HOIST_DB_PATH` for the seed script and the server, outside any folder a file-sync tool watches (`DECISIONS.md`, "Full end-to-end run", records OneDrive distorting measurements).
- **No accounts through the signup route.** `AUTH_RATE_LIMITS` in `lib/auth/rate-limit.ts` allows 5 sign-ups per address key, then one every 2 minutes. Seed by script.
- **An open-model generator and a closed-model one.** You report the open model; the closed one shows what it hides.
- **A workload built from `lib/progress/sync-schema.ts`,** every share and size written down as an assumption.
- **Warm-up excluded,** and its length recorded.
- **Per step: p50, p95, p99, maximum, request count, throughput, errors by status code** and the generator's processor use, with the machine state as in [Exercise 13](13-profile-and-fix-a-slow-page.md). A step where the generator passes about 70% of a core is not evidence.

### Without the Hoist repository

Write a small Node HTTP server with better-sqlite3 and Zod. One POST route parses and validates a JSON batch, reads all of the user's rows, merges, and writes the changed rows in a transaction. Seed users with 10 to 2,000 rows each. Every step below still applies.

## Steps

1. **Write the hypothesis from the chapters.** Before measuring, copy their numbers. The capacity chapter assumes 2 ms per write and puts its 440-a-second peak at 88% busy, with about 80 ms at p99. The load chapter turns the same 2 ms into a ceiling of 1,000 ÷ 2 = 500 requests a second and predicts a knee near 350 to 400 for small requests. State your SLO, for example the capacity chapter's goal of p99 under 250 ms and under 0.1% errors. Then write one sentence you could be wrong about: "One process holds the SLO up to 350 requests a second with the chapter's mix."

2. **Seed accounts and sessions.** A device never has two requests in flight, so no account should receive overlapping requests. Use Little's law: if each active learner syncs about once every 15 seconds (the chapters' assumption), 500 requests a second needs 500 × 15 = 7,500 learners active at once. The capacity chapter suggests 50,000 accounts; seed at least 10,000, with a script built on `lib/auth/accounts.ts`, the way `scripts/db-seed-pro.ts` uses that module.

   *Illustrative sketch, not code from the repository.*

   ```ts
   // scripts/load-seed.ts (yours, not committed). lib/progress/server.ts imports "server-only",
   // which throws outside the react-server condition, and the repository's scripts are CommonJS
   // (no top-level await), hence main() and the flag:
   //   HOIST_DB_PATH=... LOAD_SESSIONS_FILE=... NODE_OPTIONS=--conditions=react-server npx tsx scripts/load-seed.ts
   import { writeFileSync } from "node:fs";
   import { createSession, createUser } from "@/lib/auth/accounts";
   import { closeDb, getDb } from "@/lib/db/client";
   import { emptyProgress } from "@/lib/progress/merge";
   import { saveProgressDiff } from "@/lib/progress/server";

   async function main() {
     const db = getDb();
     const sessions: { userId: string; token: string }[] = [];
     for (let i = 0; i < 10_000; i++) {
       const user = await createUser(db, {
         email: `load${i}@example.test`,
         password: "load-test-password-1",
         displayName: `Load ${i}`,
       });
       saveProgressDiff(db, user.id, emptyProgress(), makeHistory(i)); // your history generator
       sessions.push({ userId: user.id, token: createSession(db, user.id).token });
     }
     writeFileSync(process.env.LOAD_SESSIONS_FILE!, JSON.stringify(sessions));
   }
   main().finally(closeDb);
   ```

   `createUser` hashes with argon2id, about 50 ms each (`SECURITY.md`), so 10,000 accounts take about 10,000 × 0.05 = 500 seconds, and 50,000 about 42 minutes. Spread the histories (assumptions to replace with field data): 70% light (10 to 50 completions, 2 saved code sets), 25% medium (100 to 300 completions, 10 sets), 5% heavy (1,000 or more completions, 50 sets). Empty accounts make `loadProgress` look cheap. Every run adds rows, so keep a copy of the seeded file and start each run from a fresh copy. Delete the sessions file when you finish.

3. **Build the payload generator from the schemas.** The chapter gives the request mix (85% ordinary edits, 10% reconnects, 4% sign-in merges, 1% largest batch). You decide what goes inside each request. A starting event mix, every share an assumption:

   | Event type | Share | Shape and size |
   |---|---|---|
   | `activity` | 55% | Counters for a day and source; `minutes` grows every time, so the row really changes. Set `at` to now and `day` to its UTC day: `eventsToProgress` silently drops an implausible day, and the request then writes nothing |
   | `code` | 20% | A file set: 3 files of about 2 KB each, 1 in 20 at 20 KB |
   | `completion` | 12% | A real `itemId` from the content, so certificate checks do real work |
   | `review` | 8% | A whole review card with a later `lastReviewedAt` (the merge keeps the most recently answered copy) and a new `box` and `dueOn` |
   | `reveal`, `achievement`, `settings`, `codeDelete` | 5% together | As the schema allows |

   Every event is idempotent (applying it twice has the same effect as once), so a replayed event writes nothing: give each a fresh `id` and new state. Run every generated body through `SyncRequestSchema.safeParse` before the test. A 400 during the test means your generator is wrong, and the real client would then resend that batch one event at a time (`flush()` in `lib/progress/sync.ts`), a different workload.

   Size check: a 200-event reconnect with 20% code events is about 40 × 6 KB + 160 × 0.2 KB ≈ 270 KB, far under the 8 MiB cap but enough for `JSON.parse` and Zod to show in a profile.

4. **Build the generator, both models.** Use a small Node script, or a load-testing tool that supports a fixed arrival rate. Send `content-type: application/json`, the `hoist_session` cookie, and an `origin` header equal to the scheme and host you call (or to `HOIST_PUBLIC_URL` if you set it; `expectedOrigin` in `lib/auth/request.ts`); otherwise `guardMutation` answers 403 and you measure refusals.

   | | Open model | Closed model |
   |---|---|---|
   | What is fixed | Arrival rate (requests a second) | Number of workers, each waiting for its answer |
   | When the server slows | Sending carries on; requests pile up | Sending slows; the server gets a rest |
   | Timed from | The scheduled moment | The moment the request was sent |
   | What it answers | What learners would feel | How much throughput the process can deliver |
   | Its trap | The generator needs many sockets at the knee | **Coordinated omission**: the slow moments are never sampled |

   For the open model, time each request from its scheduled moment, as in the chapter's sketch, and record **send lag**: the time from the scheduled moment to the actual send. If p99 send lag passes a few milliseconds, the generator is behind and the step does not count. Check your HTTP client's connection limit too. At 400 a second and 2 seconds of latency, Little's law puts 400 × 2 = 800 requests in flight, and a pool of 64 connections queues the rest inside the generator.

   Before testing Hoist, **calibrate**: aim the generator at a tiny server that answers 200 at once, and raise the rate until send lag grows. That is the generator's own ceiling; stay below half of it.

5. **Prepare and warm up.** Run the generator on a second machine if you can; if not, record that. Save the load chapter's event-loop delay probe as `probe.mjs` and start the server with `NODE_OPTIONS=--import=<file: URL of probe.mjs>` (on Windows a bare drive-letter path is read as a URL scheme and fails), so it reports without changing app code. The first sync request builds the content index (`getContentIndex` in `lib/progress/server-index.ts`), and V8 compiles hot functions over the first minutes. Send 50 requests a second for 3 minutes and discard the results.

6. **Step the rate up.** Use the chapter's stress shape: start at 50 a second and add 50 every 2 minutes. Write the stopping rule first, for example: end the series when p99 is over twice the SLO for 30 seconds, or errors pass 1%; abort at once on any 400, 401 or 403, since those mean a broken setup. Record one row per step:

   | Offered | Completed a second | p50 | p95 | p99 | Max | n | 5xx | Server CPU | Event-loop delay p99 | Generator CPU |
   |---|---|---|---|---|---|---|---|---|---|---|

   Then run the closed model with 1, 2, 4, 8, 16 and 32 workers and put its p99 beside the open model's at similar throughput. The gap is coordinated omission, measured on your own server.

7. **Find the knee.** The **knee** is the step where completed throughput stops following offered load and p99 rises sharply. Re-run with steps of 10 between the last good step and the first bad one. Then drop to half the rate and time how long p99 takes to settle.

8. **Apply Little's law.** For a step below the knee, the average number of requests inside the server is L = throughput × mean latency. *Illustrative numbers, not a Hoist measurement:* at 300 completed a second and 9 ms mean, L = 300 × 0.009 = 2.7. For a single-server queue, L = ρ ÷ (1 − ρ), where ρ is utilisation, so ρ = 2.7 ÷ 3.7 ≈ 0.73. Check it against the process's processor use and against ρ = throughput × S, where S, the service time per request, comes from step 9. If all three roughly agree, the single event loop is the limit. If L is much larger than ρ explains, something else is queueing: the generator's pool, the socket backlog, or a slow disk on commit. Finally compare the ceiling, 1 ÷ S, with the knee.

9. **Find the cause with a CPU profile.** Profile a separate run just below the knee; a profiler adds overhead, so never take latency from a profiled run. Either start with `next start --experimental-cpu-prof`, which writes a profile to `.next-profiles/` on exit, or with `next start --inspect` and record 30 seconds of one step from DevTools, which keeps warm-up out. In the bottom-up view, put every millisecond of route time into one bucket:

   | Bucket | Where it shows in the profile |
   |---|---|
   | Reading and parsing the body | `request.text()`, `JSON.parse` inside `readBody` |
   | Validation | Zod's `safeParse` frames |
   | Reading history | `loadProgress`, `listCodeDeletions` (which also runs a pruning `DELETE` on every sync), `getStoredSettings`, and better-sqlite3's statement calls under them |
   | Merging and diffing | `mergeProgress`, `changed` and its `JSON.stringify` calls |
   | Writing | `saveProgressDiff` and the transaction commit |
   | Certificates and response | `maybeIssueCertificates`, `listCertificates`, response serialisation |
   | Framework | Next.js routing and request handling |

   Divide the total by the requests served in the window to get S. Do this for light and heavy accounts separately. If S grows with history, the capacity number depends on your account mix; say so in the report.

10. **Change one thing and re-run.** Write a prediction first ("removing X cuts S by about Y ms, so the knee moves from A to B"). Make one change on a branch, for example a cheaper way to find changed rows, or skipping a read the route does not need. Rebuild into a second directory, start from a fresh copy of the seeded database, and re-run the same steps. Alternate the two builds if you can.

11. **Write a one-page report** with what each step produced, ending in one capacity number with error bars. For the error bars, repeat the knee search three times from fresh database copies and report the lowest rate that met the SLO in all three, with the spread and step size: "330 requests a second (runs: 330, 350, 340; steps of 10)". Record it in a [capacity plan](../templates/capacity-plan.md).

## Acceptance criteria

- [ ] The hypothesis and SLO are written down, with the chapters' predicted numbers, before any traffic is sent.
- [ ] The server is a production build on a separate database file, and accounts and sessions were seeded by script, not through the signup route.
- [ ] The event mix, batch sizes and account histories are listed as assumptions, and every body passed `SyncRequestSchema` before the run.
- [ ] The open-model generator times from the scheduled moment, records send lag, and was calibrated against a trivial server.
- [ ] A closed-model run is reported beside the open-model one, with the coordinated omission gap stated in milliseconds.
- [ ] Warm-up is excluded and its length recorded; every step has p50, p95, p99, max, n, throughput, errors by status code, server CPU and generator CPU.
- [ ] The knee is located with finer steps, and Little's law is applied to measured numbers.
- [ ] A CPU profile attributes route time to buckets and gives a measured S.
- [ ] One change was predicted, made and re-measured, and the report gives a capacity number with error bars.

## Stretch goals

- **Soak test for memory growth.** Run at half the knee for 4 hours, sampling resident memory, heap used and the size of the database's `-wal` file every 5 minutes. Write the slope that would count as a leak before you start. [Memory and leaks](../04-systems/09-memory-and-leaks.md) explains how to find what holds memory once you see one.
- **WAL on and off.** `openDb` in `lib/db/client.ts` sets `journal_mode = WAL`. On a branch, change it to `DELETE` and re-run the step series. In this build that also moves `synchronous` from NORMAL to FULL (an fsync at every commit), as Storage internals traces, so set `synchronous` explicitly in both runs or you change two things at once. Explain the difference in commit cost, and why readers in a second process would now block the writer. [Storage internals](../08-system-design/13-storage-internals.md) covers the log.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Workload realism | One account, the same event every time | Seeded accounts, schema-valid events with fresh state, the chapter's mix | History spread, event mix and batch sizes stated as assumptions; account count derived from Little's law; no overlapping requests per account |
| Generator honesty | Closed model only, latency timed from send | Open model timed from the schedule, generator CPU recorded | Calibrated ceiling, send lag per step, connection limit checked, closed-model gap measured and explained |
| Analysis | A graph with no conclusion | Knee found, percentiles per step | Finer steps at the knee; Little's law agrees with CPU and S; recovery time measured |
| Cause found | "The database is slow" | Profile buckets for one run | S measured for light and heavy accounts, the dominant bucket named, and the change's predicted effect checked |
| Report | Numbers without context | One page with a capacity number | Error bars from repeated runs, environment recorded, each chapter prediction marked right or wrong with the reason |

## Reflection questions

1. Which number in the capacity chapter was most wrong: the 2 ms service time, the knee, the p99 at peak, or the request mix? Why was it wrong, and what would you change in the chapter?
2. How large was the gap between your closed-model and open-model p99 at the same throughput? What would a team have decided if it had seen only the closed-model number?
3. Your capacity number depends on account history. What would you measure in production to know when it has stopped being true?
4. If two Node.js processes shared the database file, what would you expect to happen to the knee, and what does that say about "just add more instances"?

Back to the [practice set](README.md). Related chapters: [Load, soak and chaos testing](../03-quality/11-load-and-chaos-testing.md), [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md), [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md). Back to the [Hoist engineering handbook](../README.md).
