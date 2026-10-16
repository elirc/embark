# Exercise 18: Design sync for a million learners across regions

> **Level:** 4 Design
> **Time:** 10 to 15 hours
> **Draws on:** [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md), [Data at scale](../08-system-design/03-data-at-scale.md), [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md), [State management and local-first sync](../02-design/04-state-management-and-local-first-sync.md), [TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md)
> **Summary:** Take Hoist's single-server sync to three regions and a million learners, keep the merge guarantees, and prove them with a partition simulation.

## Goal

Write a system design doc, from the [system design doc template](../templates/system-design-doc.md), that takes Hoist's progress sync from one SQLite file to three **regions** (groups of data centres in one part of the world, such as Europe, the Americas and Asia-Pacific) serving a million learners. Back it with a Vitest simulation of three in-memory regions with random delays and **network partitions** (links that stop delivering messages for a while), proving that every region ends with the same progress and deleted code never returns. This is the capstone of the practice set: it builds on [Exercise 8](08-guest-merge-property-tests.md), [Exercise 9](09-idempotent-offline-queue.md) and [Exercise 14](14-expand-migrate-contract.md).

## Background

Today sync is one process and one file:

- **Storage.** `lib/db/client.ts` opens `data/hoist.db` with better-sqlite3, one connection per process.
- **Upload.** `lib/progress/sync.ts` queues every local write and flushes one second after the last change (`SYNC_DEBOUNCE_MS`), in batches of up to 200 events (`SYNC_BATCH_SIZE`). `app/api/progress/sync/route.ts` caps a body at 8 MiB (`MAX_SYNC_BYTES`).
- **State-based events.** An event carries a whole state (a completion, a saved-code row, a device's counters for a day), so applying one twice or out of order changes nothing.
- **Download.** `GET /api/progress` (`app/api/progress/route.ts`) returns the full snapshot, settings and certificates.
- **The merge.** `mergeProgress` in `lib/progress/merge.ts` is commutative, associative and idempotent; `tests/unit/merge-properties.test.ts` checks this over 300 seeded random snapshots (associativity over the first 120). `DECISIONS.md` ("Merge rules") records per-device activity counters (`sources[deviceId]`: the larger counter per device, summed, capped at 1,440 minutes) and the review-card rule (the most recent answer wins, then the higher box, then the later due day).
- **Deletes.** A **tombstone** is a record that says "deleted at time T", kept so that other copies learn of the delete. Hoist keeps them in `code_deletions` for 90 days (`CODE_DELETION_TTL_MS` in `lib/progress/server.ts`). A copy survives only if its `updatedAt` is later than the deletion, so a tie counts as deleted (`DECISIONS.md`, "App review").
- **The clock clamp.** `FUTURE_SLACK_MS` is 10 minutes. `applySync` clamps an activity event's time to server time plus 10 minutes before checking that its day is plausible (only the day and counters are stored), records deletion times clamped the same way, and `putCode` clamps code saved through `PUT /api/code`. Code inside a sync batch keeps the device's times.

### What the merge does not cover

The guarantees hold for the six arrays in `ProgressData`. Some sync state lives outside them:

| State | Where | Why it is outside the guarantee |
|---|---|---|
| Tombstones | `applySync` in `lib/progress/server.ts` | Applied after `mergeProgress`, as a filter backed by its own table |
| Settings | `mergeSettings`, same file | Keeps the stored copy when `stored.updatedAt >= incoming.updatedAt`, so on equal times the first copy to arrive wins |
| Certificates | `maybeIssueCertificates` in `lib/progress/certificates.ts` | A random public id per learner and track, unique only inside one database |
| Accounts and sessions | `lib/auth/` | Email uniqueness and password changes cannot be merged at all |

Active-active relying on the merge is only as safe as the parts really in the merge.

## Constraints

- Follow the template. Every estimate shows its arithmetic, with invented inputs marked as assumptions.
- Compare at least three **topologies** (ways of placing data and routing writes): a single primary region with regional edges, a home region per learner, and multi-region **active-active** (every region accepts writes for every learner) relying on the merge.
- State latency and availability targets as numbers, and describe what a learner sees during each region's outage.
- Define how tombstones and the clamp behave across regions whose server clocks differ, and with devices whose clocks are wrong.
- Do not change the rules in `mergeProgress`. Any new rule must itself be commutative, associative and idempotent, with property tests.
- **No acknowledged progress may be lost.** The client drops an event from its queue once the server lists its id in `applied`, so an acknowledgement must survive the failures you design for, or the client must keep something to resend.
- The migration from SQLite loses no progress and signs no one out.
- The simulation uses the real `mergeProgress`, a seeded random number generator and a virtual clock, with no real timers or network, and runs in under 10 seconds.

## Steps

1. **Requirements and estimates.** A worked start; redo it with your own assumptions.

   Assume 1,000,000 learners with accounts, 30% active on a term-time day (300,000), 30 active minutes each, one sync request every 15 seconds while active (the template's example rate), 4 events per request, and a split of 45% Europe, 35% Americas, 20% Asia-Pacific. All are assumptions.

   ```text
   Requests a day:   300,000 × (1,800 s / 15 s) = 36,000,000
   Average:          36,000,000 / 86,400 s ≈ 417 requests a second
   Peak factor:      3 (evening) × 1.5 (first week of term) = 4.5
   Busiest region:   417 × 0.45 × 4.5 ≈ 845 requests a second (Europe)
   Events there:     845 × 4 ≈ 3,400 events a second
   ```

   Storage per learner after a year (assumptions): 1,500 completions × 120 bytes = 180 KB; 40 saved-code rows × 6 KB = 240 KB; 365 activity days × 100 bytes ≈ 37 KB; 300 review cards × 100 bytes = 30 KB. About 0.5 MB, so 1,000,000 × 0.5 MB = 500 GB. Tombstones are small: [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md) estimates 18 MB per 100,000 learners, so about 180 MB.

   Cross-region bandwidth: if each request changes about 1.5 KB of rows (assumption), active-active copies it to two regions: 417 × 1.5 KB × 2 ≈ 1.25 MB a second, or about 108 GB a day. A home region with one standby elsewhere sends each change once: about 54 GB a day.

   At the template's assumed 2 ms per write, Europe's peak needs 845 × 2 ms = 1.69 seconds of writer time every second. One SQLite writer cannot supply that, so start from a database server such as Postgres, as [From one box to many](../08-system-design/02-from-one-box-to-many.md) plans.

2. **Set targets.** The interface reads IndexedDB, so no learner waits for sync. Target what learners notice:
   - **Cross-device freshness:** a completion on the laptop shows on the phone within 10 seconds at the 95th percentile.
   - **Sign-in merge:** under 2 seconds at the 99th percentile.
   - **Availability:** the sync API answers in 99.9% of minutes per region per month, about 43 minutes of failure allowed.
   - **RPO and RTO.** The **recovery point objective** (RPO) is how much acknowledged data a failure may lose: zero, for progress. The **recovery time objective** (RTO) is how long sync may stay down; pick it and defend it.

3. **Compare topologies.** Start from this table and change every cell you disagree with.

   | | Single primary plus edges | Home region per learner | Active-active with the merge |
   |---|---|---|---|
   | Where writes go | One region; edges end the encrypted connection and forward | The learner's home, found in a directory | Any region, copied to the others |
   | Latency far from the writer | One ocean round trip (70 to 150 ms), unseen by the learner | Local for most learners | Local for everyone |
   | One region lost | Sync and sign-in stop worldwide; devices queue | That region's learners queue until failover | Requests move elsewhere |
   | What must be mergeable | Nothing new | What failover and failback copy | Everything, including the table above |
   | Data residency | Hard | Natural | Hard |

   A reasonable default to argue against: **a home region per learner, with the merge as the safety net for failover and failback.** Sync runs in the background, so active-active's latency gain is invisible. One home keeps accounts, certificates and settings with a single writer, and because the merge is idempotent, copying a learner's rows elsewhere and merging again is safe to repeat. It gives up a directory to run, and a failover step during which affected learners cannot sign in. Choose yours, and say what it gives up.

4. **Data placement and partitioning.** Partition by user id, since `applySync` works on one learner's rows. Decide where the directory from email to home region lives (1,000,000 × about 100 bytes = 100 MB); route by the session's user id, not the network address, so a travelling learner still reaches their rows; and say how a learner's home moves.

5. **Clocks and tombstones across regions.** Decide each rule, and test each in step 7.
   - **Clamp once, where the write arrives, and copy the result.** A phone 20 minutes fast sends a code delete to Europe, which records the deletion at its own time plus 10 minutes, and Asia-Pacific's server clock is 2 seconds ahead of Europe's. If each region re-clamps the copied delete, they store deletion times 2 seconds apart, so a save in that window counts as deleted in one region and kept in the other until something reconciles the two times, and the answer then depends on which region's clock is fastest rather than on what Europe decided.
   - **Unclamped code times.** A phone 3 days fast saves a snippet on Tuesday, stamped Friday. On Wednesday the laptop deletes it, and the tombstone says Wednesday. "Survives if `updatedAt > deletion.at`" keeps the snippet. Decide whether to clamp code times on arrival, and what that costs a learner offline for a week.
   - **Tombstones as mergeable state.** For example, a map from scope and id to the latest deletion time, merged by maximum, with visible code filtered by the existing survival rule. Prove its merge has the three properties.
   - **Pruning.** Each region prunes at 90 days by its own clock. Does a tombstone copied back from a region that has not pruned yet matter?

6. **Failure modes and failover.** Use the template's failure table. Cover a region down, a region cut off but still serving its learners, replication lag, the directory down, a device writing to its old home after a move, and a server clock 15 minutes wrong. One row, for the level of detail:

   | Failure | Detection | Effect on learners | Mitigation | Degraded behaviour |
   |---|---|---|---|---|
   | Europe lost before its last writes reached the standby | Health checks; replication lag alarm | Learning continues offline; sign-in fails until failover | Promote the standby; devices resend recent acknowledged events | The queue retries from 1 s up to 60 s; the API answers 503, never 401, because a 401 pauses sync (`stopOn` in `lib/progress/sync.ts`) |

   The hard part is writes Europe acknowledged but never copied. Compare: copy to a second region before acknowledging (one unseen ocean round trip per sync); keep acknowledged events on the device for 24 hours and resend after failover (harmless, since events are state-based); or ask affected devices for a full snapshot (within the 8 MiB cap). Then say how you stop the old primary and the promoted standby from both accepting writes: the merge protects progress rows from two writers, not certificates or settings ties.

7. **Build the simulation.** Each region has its own state, clock offset and inbox. Devices send events to a region; regions copy state through a network with random delays and random partitions. At the end, heal every link and deliver everything.

   *Illustrative sketch, not code from the repository.*

   ```ts
   import { codeKey, mergeProgress } from "@/lib/progress/merge";
   import type { ProgressData } from "@/lib/progress/types";

   interface RegionState {
     data: ProgressData;
     tombstones: Map<string, number>; // codeKey -> latest deletion time
     clockOffsetMs: number; // this region's clock minus true time
   }

   function apply(region: RegionState, data: ProgressData, tombstones: [string, number][]): void {
     region.data = mergeProgress(region.data, data);
     for (const [key, at] of tombstones) {
       region.tombstones.set(key, Math.max(region.tombstones.get(key) ?? -Infinity, at));
     }
   }

   /** What a learner is served: code survives only if saved after its deletion. */
   function visible(region: RegionState): ProgressData {
     return {
       ...region.data,
       savedCode: region.data.savedCode.filter((c) => {
         const at = region.tombstones.get(codeKey(c));
         return at === undefined || c.updatedAt > at;
       }),
     };
   }
   ```

   Use the mulberry32 generator from `tests/unit/merge-properties.test.ts` over at least 200 seeds, and assert for each:
   - **Convergence:** after healing, `visible` is equal in all three regions.
   - **No resurrection:** code deleted at T and not saved after T is absent everywhere.
   - **No lost progress:** every completion sent is present, with at least its XP.
   - **No double counting:** each day's activity equals the sum over devices of each device's largest counter.

   Then plant four faults and record a failing seed for each: copy `data` without tombstones, re-clamp with each region's clock, keep the first settings copy on equal times, and lose a region without your step 6 answer.

8. **Rollout and migration.** Plan reversible stages: Postgres in one region, with the maintenance window and 503 rule from [From one box to many](../08-system-design/02-from-one-box-to-many.md); a home-region column added by expand, migrate, contract ([Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md)); then learners moved to the new regions in batches (copy, merge, switch the directory, merge again), comparing `GET /api/progress` from old and new homes after each batch. Explain why a device writing to the old home mid-move loses nothing, and how you would move a batch back.

## Acceptance criteria

- [ ] The doc follows the template, with peak events per second, storage per learner and cross-region bandwidth worked out and assumptions marked.
- [ ] The doc lists the sync state outside `mergeProgress` and says how the chosen topology handles each item.
- [ ] Three topologies are compared in a table, and the choice names what it gives up.
- [ ] Latency, availability, RPO and RTO targets are numbers, and each region's outage is described from the learner's side.
- [ ] Clamp and tombstone rules across regions are written, and any new merge rule has property tests.
- [ ] The failure table covers the six failures in step 6, including acknowledged writes not yet copied.
- [ ] The simulation runs three regions with random partitions, delays and clock offsets over at least 200 seeds in under 10 seconds.
- [ ] All four assertions pass, and each planted fault is recorded failing.
- [ ] Every migration stage is reversible, and the plan explains why moves lose no progress.

## Stretch goals

- **Data residency for one region.** Suppose one region's learners must have their progress stored only there. What breaks: failover targets, the global directory, backups, support tools?
- **Cost comparison of topologies.** Price each per month with assumed prices for instances, storage and transfer. At what learner count would your choice change?

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Estimates | No numbers, or no working | Events per second, storage and bandwidth estimated | Arithmetic shown, regional peaks separated, each number tied to a decision |
| Topology trade-offs | One topology described | Three compared in a table | Choice tied to background sync and the state outside the merge, with what it gives up |
| Consistency and conflict handling | "The merge handles it" | Tombstone and clamp rules written | Settings ties, certificates and unclamped code times resolved, new rules property-tested |
| Failure and failover | Region outage only | Failure table with detection and mitigation | Acknowledged-but-uncopied writes, two writers and the 503 rule handled |
| Simulation evidence | None, or one happy path | Partitions, delays and the four assertions | Each planted fault caught on a recorded seed; fast and deterministic |
| Migration plan | "Copy the data" | Stages in order | Every stage reversible, with a parity check and a reason moves lose nothing |

## Reflection questions

1. Which item outside the merge did you find yourself, and which only when the simulation failed?
2. Describe one learner for whom your topology's delay is visible. Is that acceptable?
3. A region's clock jumps 15 minutes ahead for an hour. What does it store, and what do other regions see afterwards?
4. If you had to drop one migration stage, which would it be, and what risk would you accept?

Back to the [practice set](README.md) and the [Hoist engineering handbook](../README.md).
