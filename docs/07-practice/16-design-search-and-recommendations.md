# Exercise 16: Design search and recommendations over 18,000 practice variants

> **Level:** 4 Design
> **Time:** 8 to 12 hours
> **Draws on:** [Approaching a system design](../08-system-design/01-approaching-a-design.md), [Data at scale](../08-system-design/03-data-at-scale.md), [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Performance engineering](../04-systems/01-performance.md)
> **Summary:** Decide what happens to Hoist's in-browser search when it must cover every practice variant and suggest what to practise next, then prove the decision with measurements.

## Goal

Write a system design doc, using the [system design doc template](../templates/system-design-doc.md), for two features that share data. The first is search that covers lessons, projects, challenges, glossary terms, cheat sheets, Studio concepts and all 18,000 practice variants. The second is a "what to practise next" suggestion. Back the architecture with index sizes and build times you measured, and back the ranking with a relevance score on queries you judged by hand.

Level 4 is design work: the deliverable is a document a team could build from, and the prototype exists only to make its numbers trustworthy.

## Background

### Search today

Global search opens with Ctrl+K or Cmd+K (`SPEC.md`, section 5.14). Before every build and dev server, `scripts/build-search-index.ts` collects documents (`lib/search/build.ts`, `lib/search/studio.ts`) and writes one MiniSearch index to `public/search-index.json`. MiniSearch is a full-text search library written in JavaScript. Its core is an **inverted index**: a map from each word to the documents that contain it, so a lookup does not scan every document.

The configuration lives in `lib/search/options.ts` and is explained in `DECISIONS.md` under "Search" and "Search index size". Three fields are indexed (`title`, `keywords`, `text`), with title boosted 4 times and keywords 2 times. Prefix matching is on. Fuzzy matching, which forgives a typo, applies only to words longer than four characters, so "let" does not match "net". Every query word must match (`combineWith: "AND"`), and a short stop-word list is dropped from documents and queries. Only six fields are stored for display: `type`, `title`, `excerpt`, `meta`, `href` and `access`.

The current index holds 1,680 documents:

| Type | Documents |
|---|---|
| Studio concepts | 600 |
| Glossary terms | 340 |
| Practice families | 300 |
| Challenges | 300 |
| Lessons | 91 |
| Projects | 39 |
| Cheat sheets | 10 |

Practice is already there, but as one document per family, each linking to variant 001. The comment on `buildStudioSearchDocs` gives the reason: index the families, "not thousands of near-duplicate variants". A variant's title is its family title plus "· variant 17", and its statement is generated on demand by `getPracticeChallenge` in `lib/practice/catalog.ts`, with different data for each variant. The same object also carries the solution and the hidden tests, which must never reach an index.

The file is 895,553 bytes (874.6 KiB) against a 950 KiB budget (`searchIndexBytes` in `scripts/perf-budgets.ts`; trust the constant, not the 800 KiB in that file's header comment). Gzip shrinks the file to about 213 KiB on the wire, but the browser still parses all of it. `lib/search/client.ts` imports MiniSearch and fetches the index together on the first open, then keeps the result for the page. The service worker serves `/search-index.json` stale-while-revalidate (`lib/offline/caching.ts`) but does not precache it: `PRECACHE_ASSETS` holds only the sandbox runtime and the manifest. So search works offline only on a device that opened search at least once while online. Recent searches stay in `localStorage` (`lib/search/recent.ts`). Queries never leave the device.

### Choosing what to practise today

Nothing in Hoist ranks practice for a person yet. Three pieces come close:

- `lib/practice/selection.ts`: `dailyPracticeId(day)` hashes the date to one of `PRACTICE_COUNT` variants (300 families times `VARIANTS_PER_FAMILY`, which is 60). `surprisePracticeId` picks from the families the bank is showing, and `nextPracticeId` moves to the next variant, wrapping from 60 to 1. All of it is deterministic: the day is an argument, and the code never reads the clock or uses randomness.
- `lib/progress/review.ts`: spaced review, where an item comes back after a growing gap. Cards sit in five boxes with gaps of 1, 3, 7, 14 and 30 days. A correct answer moves a card up a box; a wrong one sends it back to box 1. `selectDue` returns the most overdue cards first.
- `lib/progress/dashboard.ts`: `continueTarget` returns the last unfinished item, or the next one after it. It reads the device's store and works the same for guests and signed-in learners.

The raw material: each `Completion` (`lib/progress/types.ts`) has `itemType`, `itemId`, `solutionRevealed` and `completedAt`; each `ReviewCard` has `box`, `dueOn` and `lastResult`; each `PracticeFamily` (`lib/practice/metadata.ts`) has `concepts` and `difficulty`. Completions and cards are personal learning history. The privacy page (`app/privacy/page.tsx`) promises "No analytics, advertising or third-party trackers" and no requests to other sites. Your design must keep both promises.

## Constraints

- **Offline.** Search must work offline at least as well as it does today, and you must state exactly which documents a device can search offline.
- **Privacy.** No query, completion, review card or recommendation goes to a third party. Anything sent to Hoist's own server is listed with its reason, and the privacy page wording is checked against it.
- **At least three architectures**, compared on the same criteria, chosen from: one bigger client index; a sharded or lazily loaded client index (split into files fetched only when needed); a server search service; a hybrid that queries the server online and falls back to a local index offline.
- **Measured, not guessed.** Sizes and times come from your own runs, with machine, power state, Node version and MiniSearch version recorded. Hoist has minisearch 7.2.0 installed; use the same version.
- **Budgets hold.** MiniSearch stays out of every page's first load. Any file the palette needs before it can show a result gets a size budget that you state and justify.
- **Deterministic recommendations.** The same store on the same day gives the same suggestion, as in `selection.ts`.
- **A scratch project** for the prototype, not the Hoist repository.

## Steps

1. **Requirements and estimates.** Write functional requirements ("a learner who types 'lower bound' sees the family and can open a variant they have not solved") and non-functional ones with numbers: time to first result on a cold open, bytes before the first result, offline coverage. Then estimate. A worked start, from today's file:

   - Bytes per document: 895,553 / 1,680 = 533 bytes, about 0.52 KiB.
   - Variants at the same rate: 18,000 × 0.52 KiB = 9,360 KiB, about 9.1 MiB. With today's documents added, about 10 MiB, more than ten times the budget.
   - On the wire: today's gzip ratio is 213 / 874.6 ≈ 0.24, so 9.1 MiB × 0.24 ≈ 2.2 MiB.
   - On the 1.6 Mbit/s profile in `tests/perf/editor-tti.spec.ts` (`HOIST_PERF_NETWORK=fast3g`), 2.2 MiB is 17.6 Mbit, and 17.6 / 1.6 = 11 seconds before the first result.

   A quick trial while this exercise was written (each variant's first statement paragraph as `text`, 90-character excerpts) gave about 10.9 MiB for the variants alone, 1.5 MiB gzipped: bigger per document than estimated, but more compressible, because variants repeat their family's wording. Estimates give the order of magnitude. Measurements decide.

   For a server option, estimate load too. Assume, as an invented figure, 20,000 learners a day, 3 searches each and 4 requests per search after debouncing (waiting for a pause in typing): 20,000 × 3 × 4 = 240,000 requests a day, or 240,000 / 86,400 ≈ 2.8 per second, about 28 at a tenfold peak. One process handles that. Load is not the hard part here; offline and privacy are.

2. **Measure in a scratch project.** Build indexes at 1x (1,680 documents), 10x (16,800) and 30x (50,400); the full catalog, 19,680, falls between the last two. Use the options from `lib/search/options.ts` unchanged. For each size, record the median of three runs of: raw and gzipped JSON size, build time (`addAll` plus serialising), `MiniSearch.loadJSON` time in Chrome at 4x CPU throttling, heap size after loading, and the slowest of ten typical queries.

   *Illustrative sketch, not code from the repository.*

   ```ts
   import MiniSearch from "minisearch";
   import { SEARCH_OPTIONS, type SearchDoc } from "./options"; // copied from Hoist

   export function buildAndTime(docs: SearchDoc[]) {
     const start = performance.now();
     const index = new MiniSearch<SearchDoc>(SEARCH_OPTIONS);
     index.addAll(docs);
     const json = JSON.stringify(index);
     return { ms: performance.now() - start, bytes: Buffer.byteLength(json) };
   }
   ```

   Say how you made the documents. Random words inflate the vocabulary; copies of one document compress far too well. Text generated by `getPracticeChallenge` is closest to the truth.

3. **Design.** Fill a table with one row per architecture and the same columns for each. A start, to correct with your own numbers:

   | Architecture | Bytes before first result | Searchable offline | Queries leave the device | Main cost |
   |---|---|---|---|---|
   | One bigger client index | All of it, megabytes | Everything, once fetched | No | Parse time and memory on cheap phones |
   | Sharded or lazy client index | A small core plus one shard | Only shards already fetched | No | Shard routing, many cached files |
   | Server search service | A few KiB per query | Nothing | Yes, to Hoist's server | A new service to run; offline search lost |
   | Hybrid with offline fallback | Server online, core index offline | The core index | Online only | Two paths whose results differ |

   Then choose, and say what would change your mind. A position to argue against: keep one client index at the family level, as today, and do not index variants at all. A query that matches a family opens the variant the recommender picks for this learner. Add variant shards only if your judged queries show that learners search for something only a variant contains.

4. **Plan the relevance evaluation.** Write 25 to 40 queries that learners would type, and for each one judge which documents are relevant on a scale of 0 to 2. For example, "binary search" should find the lesson at `/lessons/algorithms/binary-search`, the glossary term and the practice family "Binary search insertion point"; "multiply then add" should find the family "Transform every number". Pick one metric and compute it with a script. **Mean reciprocal rank** (MRR) averages 1 divided by the position of the first relevant result: ranks 1, 3 and "not found" give (1 + 1/3 + 0) / 3 = 0.44. Measure rank in the list the learner actually sees. `groupResults` in `lib/search/client.ts` shows groups in a fixed order (`SEARCH_GROUPS`) with at most six hits each, so a top-scoring practice family can still appear below six lessons. Score today's index first, so you have a baseline to beat.

5. **Recommendation signals and cold start.** List each signal, where it comes from and what it suggests. Examples: a due review card for a lesson (suggest families that share that lesson's concepts); a revealed solution (suggest another variant of the same family); several clean passes in one family (suggest a harder family with the same concepts). Write the tie-break rule that makes the result deterministic. Then cover **cold start**, the case where there is no history yet: a guest on a first visit gets `dailyPracticeId(today)` or the dashboard's `firstStep`, and you say when a learner has enough history to switch. Write the privacy rules as testable statements, for example: "recommendations are computed in the browser from the device's store; no new field is synced; the server never receives a recommendation or a query typed into the palette".

6. **Caching and invalidation.** Using [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), decide how each index file is named, cached and replaced. Cover three Hoist details. First, the builder and the client must use identical options or `loadJSON` rejects the index (the comment at the top of `lib/search/options.ts`), so mixing files from two builds must be impossible. Second, the service worker trims its asset cache to `MAX_ASSETS`, 1,500 entries (`lib/offline/sw.ts`), so every shard competes with scripts and images for a place. Third, a tab opened before a deploy may ask for a shard that the new build has renamed.

7. **Failure modes.** For each, give what the learner sees and what the code does: the core index fails to load; the device is offline and the needed shard was never fetched; a shard and its manifest come from different builds; the browser evicts storage; the progress store is empty or unreadable; the search server is slow or down.

8. **Rollout.** Describe the order of changes, the flag that turns the new search on (see [Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md)), the new budget line in `scripts/perf-budgets.ts`, the relevance score that must not drop, and how to go back. [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md) covers releasing in stages.

## Acceptance criteria

- [ ] The doc follows the system design doc template, and each non-functional requirement has a number and a way to measure it.
- [ ] At least one estimate shows its arithmetic and is later compared with a measurement.
- [ ] Index size, build time and load time are measured at 1x, 10x and 30x, as medians of three, with machine, power state and versions recorded.
- [ ] At least three architectures are compared in one table with the same columns, and one is chosen with a stated revisit trigger.
- [ ] The doc states which documents are searchable offline on a device that has opened search once, and on one that never has.
- [ ] The privacy rules are written as testable statements, and every piece of learner data that leaves the device is listed.
- [ ] A judged set of at least 25 queries exists, with a metric computed by a script, for today's index and for the prototype.
- [ ] The recommender's signals, tie-break rule and cold-start behaviour are specified.
- [ ] Caching, invalidation, failure modes and rollout each have their own section.

## Stretch goals

- **Typo tolerance.** Hoist forgives typos only in words longer than four characters. Measure what raising fuzziness to 0.3, or applying it to every word, does to query time, to MRR and to false matches such as "let" finding "net". State the setting you would ship.
- **Per-locale indexes.** Suppose the content were translated. Estimate the size of one index per language against one shared index, and say how stop words, tokenising and the offline cache would change.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Measurements | Sizes guessed or copied | Three sizes measured, medians reported | Estimates checked against measurements, gaps explained, method reproducible |
| Architecture trade-offs | One option, or straw men | Three or more on the same criteria | Each option at its strongest, a clear choice, and the number that would reverse it |
| Offline and privacy | Not addressed | Offline coverage and data flows stated | Testable privacy rules, offline coverage per device state, privacy page checked |
| Relevance evaluation | "Results look good" | A judged set and one metric | Baseline scored, metric matches what the palette shows, regressions blocked in rollout |
| Recommendation design | A list of ideas | Signals, cold start and tie-breaks specified | Deterministic, explainable to the learner, and built only from data already on the device |
| Doc clarity | Hard to follow | Complete and readable | A reviewer could approve or challenge each decision without asking you |

## Reflection questions

1. Which of your estimates was furthest from your measurement, and what did the estimate leave out?
2. Did any judged query need a specific variant rather than its family? What does that say about indexing variants?
3. Which part of your design would change if Hoist later moved recommendations to the server, and what would you need to tell learners?
4. Explain to a junior engineer, in three sentences, why a server search service makes offline search harder.

Back to the [practice set](README.md). Related chapters: [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Offline and resilience](../04-systems/05-offline-and-resilience.md). Back to the [Hoist engineering handbook](../README.md).
