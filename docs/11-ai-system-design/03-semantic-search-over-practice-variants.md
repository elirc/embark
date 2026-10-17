# AI case 3: semantic search and recommendations over 18,000 practice variants

> **Reading time:** 25 minutes
> **Prerequisites:** [Exercise 16: Design search and recommendations over 18,000 practice variants](../07-practice/16-design-search-and-recommendations.md), [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Data at scale](../08-system-design/03-data-at-scale.md), [Performance engineering](../04-systems/01-performance.md)
> **Summary:** Add embeddings and hybrid retrieval to Hoist's MiniSearch index so learners find practice by meaning, with vector sizes, offline behaviour and a judged relevance score worked out in numbers.

A learner wants to practise something they half remember from a shopping task, so they press Ctrl+K and type "make every price bigger by ten percent". Hoist has a family of 60 exercises for exactly that. It is called "Transform every number" (`affine-map` in `lib/practice/metadata.ts`), and variant 17 asks the learner to "Return a new array after multiplying every number by 18, then adding -13" (`lib/practice/array-families.ts`). Hoist's search returns nothing at all.

That is not a bug in the search code. The learner and the author used different words for the same idea, and a word index cannot see that two phrases mean the same thing. This case adds **embeddings** to fix it. An embedding is a list of numbers (a **vector**) that a model produces from a text, trained so that texts with similar meanings get vectors that sit close together. [Retrieval-augmented generation](../10-ai-engineering/04-retrieval-augmented-generation.md) teaches embeddings, cosine similarity and fusion in general. This chapter applies them to one Hoist feature, and shows the four new problems they bring: the size of the vectors, a dependency on a model, offline behaviour and privacy.

This case starts where [exercise 16](../07-practice/16-design-search-and-recommendations.md) stops. That exercise sizes the word index at full catalogue size, compares architectures, and lists the deterministic signals a recommender can use; none of that is repeated here. This case adds meaning, and reuses the exercise's judged queries to prove that meaning helps. It follows the shape of [Four worked case studies](../08-system-design/12-case-studies.md). Every number that does not cite a file or a measurement is an **assumption**.

## Requirements and non-goals

### What search does today

Every fact here comes from the repository:

- `scripts/build-search-index.ts` collects documents from `lib/search/build.ts` and from `buildStudioSearchDocs` in `lib/search/studio.ts`, and writes one MiniSearch index to `public/search-index.json` before every build and dev server.
- `lib/search/options.ts` indexes `title`, `keywords` and `text`, boosting title 4 times and keywords 2 times. Prefix matching is on, fuzzy matching applies only to words longer than four characters, stop words are dropped, and every query word must match (`combineWith: "AND"`).
- The index holds 1,680 documents. Practice appears as 300 of them, one per family, each linking to variant 001; the comment on `buildStudioSearchDocs` says to index families, "not thousands of near-duplicate variants".
- The file is 895,553 bytes against `searchIndexBytes: 950 * KIB` (972,800 bytes) in `scripts/perf-budgets.ts`, which leaves about 75 KiB of headroom.
- `loadSearchIndex` in `lib/search/client.ts` fetches MiniSearch and the index on the palette's first open. `groupResults` shows hits in the fixed order of `SEARCH_GROUPS` (lessons, projects, challenges, Learning Studio, practice bank, glossary, cheat sheets), at most six per group.
- The service worker serves the index **stale-while-revalidate** (`lib/offline/caching.ts`): it answers from its cache at once and fetches a fresh copy in the background. The index is not precached, so search works offline only on a device that opened search once while online.
- The privacy page (`app/privacy/page.tsx`) says a guest's recent searches stay in the browser ("None of it is sent to Hoist") and promises "No requests to other sites". Queries never leave the device today.

### The failure, measured

I loaded the real `public/search-index.json` with the options from `lib/search/options.ts` (minisearch 7.2.0, the installed version) and ran a few queries:

| Query | Results | What the learner wanted |
|---|---|---|
| make every price bigger by ten percent | 0 | Transform every number |
| keep only big numbers | 0 | Keep the qualifying values |
| where would this value go in a sorted list | 0 | Binary search insertion point |
| multiply then add | 4, none of them the family | Transform every number |
| binary search insertion point | 1, the family | Binary search insertion point |

The last row shows what lexical search is good at. **Lexical search** matches the words of the query against the words of the documents, and when the learner uses the author's words, the right family comes first. The first three rows fail twice over. The words differ ("bigger" against "multiplier"), and with AND matching a single unmatched word removes every result. Switching to OR matching is not the fix. On the ten-query set in the evaluation section below, OR matching dropped the mean reciprocal rank from 0.158 to 0.023, because loosely matched lessons flood the first group the palette shows.

### Requirements

- A learner who describes a task in their own words finds the right practice family in the first five results the palette shows, on a judged set of paraphrased queries.
- Queries that already work keep working: a query using a family's own title still puts that family first in its group.
- A practice page can show "more like this" and "next harder" suggestions. The same store on the same day gives the same suggestions, as `lib/practice/selection.ts` does for the daily pick.
- Lexical results appear exactly as fast as today. Once the query model has loaded, results found by meaning join them within 300 ms of the last keystroke on a mid-range phone (assumption: a target, to be measured).
- Nothing new enters any page's first load. The search index stays within 950 KiB, and every new file gets its own line in `scripts/perf-budgets.ts`.
- Offline, nothing gets worse than today, and the design states exactly when search by meaning works offline.
- Queries stay on the device, and the browser makes no requests to other sites.
- No solution, alternative solution, wrong solution or hidden test reaches any search or embedding artefact.

### Non-goals

- Answering questions in prose with citations. That is [AI case 5](05-handbook-support-assistant.md).
- A model choosing what each learner studies. That is [AI case 8](08-model-chosen-review-scheduler.md).
- Sharding the word index or running a search cluster. That is exercise 16 and [exercise 30](../07-practice/30-design-a-search-cluster.md).
- Search in languages other than English. Hoist's content is in English.

## Estimates

| Input | Value | Source |
|---|---|---|
| Documents in the index | 1,680, of which 300 are practice families | `public/search-index.json`, `lib/search/studio.ts` |
| Practice variants | 300 × 60 = 18,000 | `PRACTICE_COUNT`, `VARIANTS_PER_FAMILY` in `lib/practice/metadata.ts` |
| Numbers per vector | 384 | Assumption: a small sentence-embedding model |
| Bytes per number | 4 (float32), 1 (int8), 1/8 (binary) | Definitions below |
| Query model download | 25 MB | Assumption: a model of about 20 to 30 million parameters stored as int8 |
| Slow network | 1.6 Mbit/s down, 150 ms latency | The `fast3g` profile in `tests/perf/editor-tti.spec.ts` |
| Arithmetic speed, cheap phone | 100 million multiply-adds a second in JavaScript | Assumption; time it |

**Quantisation** stores each number in fewer bits. **int8** maps each float to a whole number from -128 to 127, plus one scale factor per vector, which keeps most of the ranking quality. **Binary quantisation** keeps only the sign of each number, one bit, and compares vectors by counting the bits that differ. It is 32 times smaller than float32 and loses more quality, especially with small models.

```text
Bytes per vector at 384 numbers:  float32 384 × 4 = 1,536    int8 384 × 1 = 384    binary 384 ÷ 8 = 48

Family level, every current document (1,680):
  float32  1,680 × 1,536 = 2,580,480 B ≈ 2,520 KiB   (2.6 times the whole 950 KiB index budget)
  int8     1,680 ×   384 =   645,120 B ≈   630 KiB
  binary   1,680 ×    48 =    80,640 B ≈    79 KiB

Variant level (18,000 variants + 1,680 other documents = 19,680):
  float32 19,680 × 1,536 = 30,228,480 B ≈ 28.8 MiB
  int8    19,680 ×   384 =  7,557,120 B ≈  7.2 MiB
  binary  19,680 ×    48 =    944,640 B ≈ 922 KiB    (on its own, 97% of the index budget)

Time to fetch on 1.6 Mbit/s (vectors barely compress; assume no gzip saving and measure it):
  family int8      645,120 × 8 =   5.2 Mbit ÷ 1.6 ≈ 3.2 s
  variant int8   7,557,120 × 8 =  60.5 Mbit ÷ 1.6 ≈ 38 s
  query model   25,000,000 × 8 = 200 Mbit   ÷ 1.6 ≈ 125 s, about 2 minutes (10 s on 20 Mbit/s)
```

Three conclusions follow. Variant-level vectors are out of reach at any precision that keeps quality: 7.2 MiB of int8 is eight times the budget of the file the palette already waits for. Family-level int8 vectors fit in a separate file of about 630 KiB that loads after the palette opens. And the vectors are not the expensive part: the query model is about 40 times larger than the family vectors. Every later decision is really about that model.

The query itself is cheap. Embedding a short query with a small model on a mid-range phone is assumed to take 50 to 200 ms once the model is loaded, and loading the model from the cache is assumed to take one to three seconds per page. A server-side embedding call instead costs one round trip: at least 150 ms on the slow profile, plus about 20 ms of model time (assumption), and it needs a network.

[Retrieval-augmented generation](../10-ai-engineering/04-retrieval-augmented-generation.md) reached the opposite conclusion for its own corpus and put vectors on the server. Both are right. That chapter embeds 1,625 prose chunks at an assumed 1,024 numbers in float32, about 6.3 MiB. This case embeds 1,680 short titles and descriptions, where a smaller model is enough, stored as int8. Change two inputs and the answer changes, which is why the arithmetic has to be shown.

## High-level design

```text
learner types in the palette (lib/search/client.ts)
          │
          ├──► lexical: MiniSearch over search-index.json ── top 30 by score ──────┐
          │                                                                         │
          └──► vector: query model in a Web Worker ──► query vector                 │
                    │                                                               │
                    ▼                                                               ▼
               brute-force dot product over search-vectors.<hash>.bin ──► fusion (reciprocal rank)
               (1,680 int8 rows, family level), top 30 above a floor                │
                                                                                    ▼
                                                        optional rerank (not in version 1)
                                                                                    ▼
                                                        groupResults: SEARCH_GROUPS order, 6 per group
```

1. The palette opens. As today, `loadSearchIndex` fetches MiniSearch and the index. If the learner has turned on search by meaning, the palette also starts loading the query model and the vector file in a **Web Worker**, a background thread that keeps the page responsive.
2. On each debounced keystroke, lexical results render at once, exactly as today.
3. When the worker returns the query vector, it scores every document vector and keeps the top 30 whose similarity is above a floor, set from judged queries.
4. **Reciprocal rank fusion** (RRF) merges the two ranked lists. It ignores the raw scores, which are on different scales, and gives each document the sum, over the lists it appears in, of 1 / (k + its rank), with k = 60.
5. The fused list goes through `groupResults` unchanged, so the palette keeps its groups and its keyboard behaviour. If the learner has already moved the selection with the arrow keys, the list does not reorder under them; the results found by meaning wait for the next keystroke.

A **reranker** is a second model that reads the query and one document together and scores the pair. It is more accurate than comparing two separate vectors, much slower, and a second download. Version 1 leaves it out.

### A worked fusion example

The query is "multiply then add". The lexical list is real, from the measured index. The vector list is illustrative, not measured.

| Rank | Lexical (measured) | Vector (illustrative) |
|---|---|---|
| 1 | practice: Add only the multiples | practice: Transform every number |
| 2 | challenge: Add up the multiples | challenge: Celsius to Fahrenheit |
| 3 | term: Arithmetic operator | challenge: Multiplier factory |
| 4 | challenge: Celsius to Fahrenheit | term: Arithmetic operator |

With k = 60, and scores multiplied by 1,000 to make them readable:

| Document | From lexical | From vector | RRF × 1,000 |
|---|---|---|---|
| Celsius to Fahrenheit | 1/64 = 15.63 | 1/62 = 16.13 | **31.75** |
| Arithmetic operator | 1/63 = 15.87 | 1/64 = 15.63 | **31.50** |
| Transform every number | none | 1/61 = 16.39 | 16.39 |
| Add only the multiples | 1/61 = 16.39 | none | 16.39 |
| Add up the multiples | 1/62 = 16.13 | none | 16.13 |
| Multiplier factory | none | 1/63 = 15.87 | 15.87 |

The table teaches two things. First, agreement wins: the two documents that both lists found go to the top, although neither list put them first. Second, "Transform every number" and "Add only the multiples" tie exactly. A tie broken by whatever order a `Map` happened to hold can change between builds, so break ties by the better single rank and then by document id. Here both best ranks are 1, and `practice:affine-map` sorts before `practice:sum-multiples`.

Now pass the fused list through `groupResults`. Challenges come before practice in `SEARCH_GROUPS`, so the palette shows Celsius to Fahrenheit, Add up the multiples and Multiplier factory first, and Transform every number fourth. That is a reciprocal rank of 1/4 = 0.25, against 0 for lexical alone. It is also a warning. The group order limits how high any practice family can appear, so measure rank in the list the learner sees, exactly as exercise 16 says.

## Data model

New build artefacts sit next to `public/search-index.json`. A new step at the end of `scripts/build-search-index.ts` writes them from the same document list as the word index, so the two cannot describe different documents.

| Artefact | Contents | Cached by the service worker as |
|---|---|---|
| `search-vectors.<hash>.bin` | 1,680 rows of 384 int8 numbers, then one float32 scale per row | Stale-while-revalidate; the hash in the name makes each build a new file |
| `search-vectors.json` | The manifest below | Stale-while-revalidate |
| `query-model.<hash>.bin` and its tokenizer file | The query model, served by Hoist itself | Stale-while-revalidate, fetched only after the learner opts in |

*Illustrative sketch of the manifest, not code from the repository:*

```json
{
  "format": 1,
  "modelId": "example-small-embedder",
  "modelRevision": "a1b2c3",
  "dimension": 384,
  "quantisation": "int8",
  "indexSha256": "9f2e…",
  "vectors": "search-vectors.4c1d77ab.bin",
  "docIds": ["lesson:…", "practice:affine-map", "…"],
  "inputSha256": { "practice:affine-map": "e41b…", "…": "…" }
}
```

Four rules make the artefacts safe to cache and to replace:

- **One model per artefact.** `modelId` and `modelRevision` name the model that produced every row, and the query model carries the same two values. If they differ, the client uses lexical search only. Vectors from two models are not comparable, so a file that mixes them is wrong even when every row looks valid.
- **Paired with the word index.** `indexSha256` is the SHA-256 hash of the exact `search-index.json` this build wrote. The index is served stale-while-revalidate under a fixed name, so a device can hold last week's index with this week's manifest. The client hashes the index text it loaded (a few milliseconds of work; measure it) and uses the vectors only when the hashes match.
- **Row order is explicit.** `docIds` maps row *i* to a document id. The client never assumes two files list documents in the same order.
- **Re-embed only what changed.** `inputSha256` holds a **content hash** for each document: a fingerprint of the exact text that was embedded. Hoist has no content hash today; this adds one. The build keeps a local cache keyed by model id, model revision and content hash. An ordinary content release then embeds only the documents whose text changed, and a model change misses every key, which forces a full rebuild by construction.

## Deep dive 1: what to embed

The obvious plan embeds every variant, because each variant has its own statement. The statements show why that adds size and little recall. Every variant of `affine-map` reads "Return a new array after multiplying every number by F, then adding O", and only F and O change (`lib/practice/array-families.ts`). Embedding models represent meaning, and these 60 texts mean nearly the same thing, so their vectors should sit almost on top of each other (an expectation to check, not a measurement).

Near-duplicates do worse than waste bytes. If 60 rows of one family all match a query, the top 30 vector hits could come from one or two families, and `groupResults` shows at most six practice hits. The palette would then show six variants of "Transform every number" and no other practice family. Variant-level vectors trade diversity for nothing, unless a query names something only one variant contains. A learner who types "multiply by 18" is naming a parameter, and numbers are where lexical search beats embeddings, not where it needs help.

So embed at family level, and make the family text richer than today's search document:

- the family title and description from `lib/practice/metadata.ts`;
- its `concepts` and `difficulty`;
- one sample statement, taken from variant 1 through `getPracticeChallenge`, because statements carry the verbs a learner uses ("multiplying", "adding").

Never embed the rest of what `getPracticeChallenge` returns. The same object carries `solution`, `alternative.code`, `wrongSolution`, `explanation` and `hiddenTests`. A vector built from a solution turns search into an answer-finder, and nobody can inspect a vector later to see what went into it. The guardrail section below checks the inputs for that reason.

Check the near-duplicate claim before you rely on it. Embed all 60 variants of every family once, offline, and compute the average similarity within each family and between families. If similarity within a family is close to 1 for almost every family, family level loses almost nothing. A family whose variants spread out, for example a text family whose example words change, is a candidate for a handful of extra rows, not 60.

## Deep dive 2: where the query is embedded

The documents can be embedded at build time, anywhere. The query cannot: it exists only when the learner types it. That one fact decides the privacy and offline story.

| | Small model in the browser | Embedding call on Hoist's server |
|---|---|---|
| Download | About 25 MB once per model version (assumption), plus a WebAssembly runtime | None |
| Latency per query | 50 to 200 ms on a mid-range phone (assumption) | At least one round trip: 150 ms or more on the slow profile |
| Cheap phones | Memory and CPU pressure; may have to stay off | Same speed as any device |
| Offline | Works once the model and vectors are cached | Search by meaning stops; lexical search continues |
| Query privacy | The query never leaves the device; the privacy page holds | Every query reaches Hoist's server; the privacy page must change |
| Third parties | None, if Hoist serves the model file itself | None if Hoist runs the model; if it calls a hosted embedding API, that vendor sees queries |
| Serving cost | Bandwidth for the model, once per device | A model server, or per-call API charges for every query |
| Model change | Ship a new model file and new vectors together | Swap the server model and the vectors together |

The server column is simpler to build, and it fails two of Hoist's requirements. The privacy page promises guests that recent searches are not sent to Hoist, so a server call means rewriting that promise; forwarding queries to a hosted embedding API adds a third party that sees what learners type ([Privacy and data governance for AI features](../10-ai-engineering/14-privacy-and-data-governance-for-ai.md)). And offline, search by meaning stops.

The browser column keeps both promises, at the price of the download. "No requests to other sites" also means Hoist serves the model file itself. The choice for Hoist is the browser, behind a "Search by meaning" switch that states the download size. Fetch the model only after the learner opts in, never on page load, and never while the browser reports a data-saver setting or a slow connection.

The trade-off: we keep queries on the device and search by meaning offline, giving up zero-download convenience, because Hoist's privacy page is a promise learners already rely on.

## Deep dive 3: exact or approximate search

**Brute force**, also called exact search, compares the query vector with every document vector and keeps the best. An **approximate nearest-neighbour** (ANN) index skips most comparisons by following a prepared structure, such as a graph that links each vector to its near neighbours, and can miss the true best match. The arithmetic decides which one Hoist needs.

```text
Work per query = documents × numbers per vector (one multiply-add each)

Family level:    1,680 × 384 =   645,120 multiply-adds ÷ 100 million a second ≈ 6.5 ms on a cheap phone
Variant level:  19,680 × 384 = 7,557,120 multiply-adds ÷ 100 million a second ≈ 76 ms
Binary, variant level: 19,680 × (384 ÷ 32) = 236,160 XOR-and-count steps on 32-bit words, under 1 ms (assumption)

Break-even for a 20 ms vector budget on a cheap phone:
  20 ms × 100 million a second = 2 million multiply-adds ÷ 384 ≈ 5,200 vectors
```

At family level, brute force takes about 6.5 ms and is exact, so an ANN index would add code, build time and approximation for nothing. A graph index also costs memory: at an assumed 16 links of 4 bytes each, 64 bytes per row, which is more than a binary vector and a sixth of an int8 one. Brute force stays right until several thousand vectors on cheap phones, and even then binary brute force with int8 rescoring of the top hits may be enough. Reach for "approximate" only with a measurement showing brute force missing its target.

*Illustrative sketch, not code from the repository:* the whole vector search.

```ts
// rows: 1,680 × 384 int8 values; scales: one float per row; q: the query vector.
// Vectors are normalised at build time, so the dot product is the cosine similarity.
function topK(q: Float32Array, rows: Int8Array, scales: Float32Array, k: number, floor: number) {
  const dim = q.length;
  const hits: { row: number; score: number }[] = [];
  for (let r = 0; r < scales.length; r++) {
    let dot = 0;
    for (let i = 0; i < dim; i++) dot += q[i]! * rows[r * dim + i]!;
    const score = dot * scales[r]!;
    if (score >= floor) hits.push({ row: r, score });
  }
  return hits.sort((a, b) => b.score - a.score || a.row - b.row).slice(0, k);
}
```

## Deep dive 4: recommendations by similarity

Search answers what the learner typed. A recommendation answers what the learner did. Exercise 16 lists the signals; this deep dive adds only what embeddings change.

**More like this.** For each family, its nearest families by vector similarity, computed at build time: 300 families × 10 neighbours is 3,000 entries, a few kilobytes of JSON. Every learner then gets recommendations without the model. The table is identical on every device, because the browser computes no floating-point sums. And a reviewer can challenge an odd neighbour before learners see it.

**Next harder.** The nearest neighbours whose `difficulty` is one step above the current family's (`easy`, `medium`, `hard` in `lib/content/schemas.ts`), ordered by similarity and then by family id.

History decides which list to show. It comes from data already on the device, with types in `lib/progress/types.ts`:

- A `Completion` with `itemType: "challenge"` and an `itemId` shaped like `practice-affine-map-017`, which is how `ChallengeSolver` records a solved variant. It records one only after a passing submit, and the reference solution appears only after that pass, so `solutionRevealed` stays false: a completion simply means the learner solved that variant. While the learner has solved fewer than three variants of a family (a threshold to tune), suggest "more like this" at the same difficulty; after that, suggest "next harder".
- A `ReviewCard` whose `lastResult` is `"wrong"` points at a lesson through `lessonId`. Suggest the families closest to that lesson, from the same build-time table extended with lesson-to-family neighbours.

The choice of variant stays deterministic in the style of `lib/practice/selection.ts`: hash a key made of the day and the family id with `seededHash`, skip variants the learner has completed, and never read the clock or use randomness inside the function. The same store on the same day gives the same suggestion. No model chooses anything at run time. Letting a model choose what to study is a different design with its own evaluation, in [AI case 8](08-model-chosen-review-scheduler.md).

## Failure modes

| Failure | What the learner sees | What the code does |
|---|---|---|
| A new model version | Nothing different until both files arrive | Every vector shifts, so the build re-embeds everything; the client uses vectors only when the manifest's model id and revision match the query model's |
| A content release, old vectors cached | Lexical results only, for one visit | The hash of the loaded index does not match `indexSha256`; stale-while-revalidate fetches the new files for next time |
| Vector file or model evicted while offline | Lexical results, with a quiet note that search by meaning needs a connection | The service worker in `lib/offline/sw.ts` trims its asset cache to `MAX_ASSETS` (1,500 entries, set in `lib/offline/caching.ts`), and the browser can clear storage under pressure; lexical search works as today |
| The model fails to load on a low-memory phone | The switch turns itself off and says why | The worker reports the error; the palette never waits for it |
| A query in another language | Few or no results by meaning, rather than confidently wrong ones | The similarity floor drops weak matches; an English model maps other languages poorly, and lexical results still show |
| A solution-like snippet ranks highly | Must not happen | Solutions never reach any artefact; the input check below fails the build if one does |
| Fusion ties | The same order on every device | Ties break by best single rank, then document id |

The language row deserves care. Lexical search fails loudly: no results. Vector search fails quietly: it always returns the nearest documents, even when nothing is near. The similarity floor turns quiet failure back into honest emptiness. Set it from the judged queries, and add a few deliberately unanswerable ones, such as a question about cooking, to test it ([Designing products around uncertainty](../10-ai-engineering/15-designing-products-around-uncertainty.md)).

## Evaluation and guardrails

Exercise 16's method is the test: write queries learners would type, judge which documents are relevant, and score the list the palette actually shows. Report **mean reciprocal rank** (MRR: the average, over queries, of 1 divided by the position of the first relevant result) and **recall at 5** (the share of queries with a relevant result in the first five). Report both for three systems: lexical only, vector only and hybrid. [Evaluating retrieval-augmented generation](../10-ai-engineering/05-evaluating-rag.md) defines both metrics in more detail.

A small set, run while writing this chapter, gives the baseline. It has ten queries with one target family each: six paraphrases (such as "keep only big numbers" and "split a list into groups of three") and four in the authors' words (such as "binary search insertion point" and "sliding window totals"). It was scored on the grouped, displayed order.

| System | MRR | Recall at 5 | Source |
|---|---|---|---|
| Lexical, AND (today) | 0.158 | 3 of 10 | Measured against `public/search-index.json` |
| Lexical, OR | 0.023 | 0 of 10 | Measured; loosely matched lessons fill the first group |
| Vector only | To measure | To measure | Needs the chosen model |
| Hybrid (RRF) | To measure | To measure | Needs the chosen model |

The set leans towards paraphrases, which flatters any system that understands meaning, and ten queries are too few to trust a small difference ([Evals](../10-ai-engineering/08-evals.md) shows why). Grow it to 25 to 40 queries, report paraphrases and exact-word queries as separate **slices** (subsets scored on their own), and add unanswerable queries for the floor.

The shipping rule has three parts:

1. Hybrid must beat lexical on MRR over the full judged set.
2. Hybrid must not lose any query that lexical had at rank 1 in its group. The exact-word slice is where embeddings can quietly make things worse, for example by ranking `Promise.all` next to `Promise.allSettled` because both are about combining promises.
3. Hybrid must also beat the cheap fix described under "Cost": model-written keywords added to the word index. If keywords alone come close, ship the keywords.

The second guardrail protects the answers. You cannot search a vector for text, so check what went into it. The build writes the exact text it embedded for each document, and a test checks that text against every variant's answers.

*Illustrative sketch, not code from the repository:*

```ts
import { getPracticeChallenge } from "@/lib/practice/catalog";
import { PRACTICE_FAMILIES, VARIANTS_PER_FAMILY } from "@/lib/practice/metadata";
import { practiceId } from "@/lib/practice/selection";

/** embedded: document id → the exact string the build embedded for it. */
export function assertNoAnswersEmbedded(embedded: Map<string, string>): void {
  for (const family of PRACTICE_FAMILIES) {
    const input = embedded.get(`practice:${family.id}`) ?? "";
    for (let v = 1; v <= VARIANTS_PER_FAMILY; v++) {
      const c = getPracticeChallenge(practiceId(family.id, v))!;
      const codeLines = [c.solution, c.alternative.code, c.wrongSolution]
        .flatMap((code) => code.split("\n").map((line) => line.trim()))
        .filter((line) => line.length > 20 && !line.startsWith("function solve("));
      const hiddenAnswers = c.hiddenTests
        .map((t) => JSON.stringify(t.expected))
        .filter((text) => text.length > 8);
      for (const text of [...codeLines, ...hiddenAnswers]) {
        if (input.includes(text)) throw new Error(`${family.id} variant ${v}: answer text embedded`);
      }
    }
  }
}
```

Checking all 18,000 variants is cheap, because `getPracticeChallenge` builds one variant on demand and never runs generated code. Run the same check over `search-index.json` and the recommendation table, since a careless change could leak an answer into any of them.

## Cost

**Does the Claude API offer embeddings?** The Claude API reference used for this chapter documents no embeddings endpoint, so this design does not assume one. The document vectors come from the same small open model the browser uses, run in Node at build time, or, in the server design, from a hosted embedding API from another vendor. This chapter quotes no price for such an API; check the vendor's current pricing.

Build-time embedding cost is counted in tokens or CPU seconds, once per content release:

```text
Family level:   1,680 documents × about 80 tokens (assumption)  ≈ 134,000 tokens per full rebuild
Variant level: 18,000 × about 45 tokens + 134,000 (assumption) ≈ 944,000 tokens per full rebuild
Ordinary release, with content hashes: only the changed documents, usually a few dozen
Open model in Node: 1,680 × about 10 ms (assumption) ≈ 17 s of CPU per full rebuild
```

Serving cost is close to zero in the browser design. The server does no work per query, and the bandwidth is the 630 KiB vector file and the 25 MB model, once per version, for learners who opt in.

A Claude model does have a cheap role at build time: writing the phrases a learner might type. For each family, send the title, description, concepts and the variant-1 statement, never the solution, and ask for eight short phrasings. A person reviews them, and the accepted ones go into the family's `keywords` field for MiniSearch and into the text that is embedded. With prices from the `claude-api` reference (cached 2026-10-06; check before relying on them), Claude Haiku 5.5 (`claude-haiku-5-5`) costs $0.10 per million input tokens and $0.50 per million output tokens for prompts up to 100,000 tokens, and the Message Batches API halves that for work nobody waits on:

```text
Input:   300 families × 500 tokens (assumption) = 150,000 tokens × $0.10 per million = $0.015
Output:  300 families × 120 tokens (assumption) =  36,000 tokens × $0.50 per million = $0.018
Total ≈ $0.033; with the batch discount ≈ $0.017 per full run
Review:  300 × 8 = 2,400 phrasings × 5 s each (assumption) = 12,000 s ≈ 3.3 hours of a person's time
```

The model costs under two cents; the reviewer costs hours. The word index has about 75 KiB of headroom, so measure what the keywords add. This is the cheap fix the hybrid must beat: for "keep only big numbers", a reviewed phrase such as "keep only the big numbers" in the family's keywords may be all that is missing, because AND matching needs every query word somewhere in one document. [Cost and latency engineering for model calls](../10-ai-engineering/10-cost-and-latency-engineering.md) covers batching in more depth.

## What we would build first

1. **Measure the gap.** Grow the judged set to 30 or more queries in slices, and score today's index. If paraphrased queries turn out to be rare, stop here.
2. **Ship the cheap fix.** Model-written, human-reviewed keywords for the 300 families, inside the index budget. Score it.
3. **Prototype the hybrid offline.** Family-level int8 vectors, brute force and RRF, in a scratch project, scored against the same set. Ship only if it passes all three parts of the shipping rule.
4. **Release behind a flag and an opt-in.** Add budget lines in `scripts/perf-budgets.ts` for the vector file and the model, and keep the input check in the build.
5. **Add recommendations** from the build-time neighbour table. They need no model on the device, so they can ship even if search by meaning does not.

The trade-off: we embed families, not variants, and run the query model in the browser behind an opt-in, giving up matches on single variants and search by meaning for learners who skip the download, because that keeps queries on the device, works offline and fits a budget a cheap phone can carry.

**Evolution.** If the whole index grows tenfold, to about 16,800 documents, the int8 file reaches about 6.2 MiB and brute force about 65 ms on a cheap phone. Then try binary vectors with int8 rescoring of the top hits before reaching for an ANN index. If Hoist ever adds server-side search for other reasons, the vector half can move with it, and the privacy page changes in the same release. [Migrating between systems](../08-system-design/25-migrating-between-systems.md) covers running both paths side by side.

## Interviewer probes

**"Why not just use a vector database?"** At 1,680 vectors it adds a service, a network hop and a privacy change to replace a 6.5 ms loop. It earns its place with millions of vectors, frequent writes or filtering across tenants.

**"What happens offline?"** Lexical search works as today. Search by meaning works only where the model, the vectors and a matching index are all cached; otherwise the palette falls back to lexical results and says so.

**"How big is the index?"** 895,553 bytes of word index, about 630 KiB of int8 family vectors in a separate file, and about 25 MB of model (assumption) after an opt-in. Variant vectors would be 7.2 MiB.

**"How do you know hybrid is better?"** From MRR and recall at 5 on judged queries in displayed order, against lexical and the keyword fix, with no exact-title query getting worse.

## Key takeaways

- Lexical search fails on paraphrase because the words differ, and because AND matching drops a whole query over one unmatched word. Switching to OR made Hoist's measured score worse, not better.
- Embed at the level where meaning differs. Hoist's 60 variants per family differ in numbers, so family-level vectors give nearly all the recall at a fraction of the size, and keep results diverse.
- The query model, not the vectors, is the expensive part of on-device semantic search. Where the query is embedded decides privacy and offline behaviour, so decide that first.
- At a few thousand vectors, brute force is exact and fast. An approximate index needs a measurement showing that brute force misses its latency target.
- Ship hybrid search only when it beats lexical, and beats the cheap keyword fix, on judged queries scored in the order the palette shows; and check the embedding inputs, because a vector cannot be inspected.

## Try it

Copy the ten-query idea from the evaluation section and write ten queries of your own, at least three of them in the authors' exact words. In a scratch project, load `public/search-index.json` with the options from `lib/search/options.ts`, group results as `groupResults` does, and compute MRR and recall at 5 for AND and for OR matching. Then write two to four keywords by hand for each target family, rebuild only those documents in your scratch index, and score again. Finish with three sentences: how much of the gap your keywords closed, which queries still fail, and whether those failures justify a 25 MB model download. Allow about an hour.

## Senior signals

- They show that the expensive parts are the model download and the privacy promise, not the vectors, and they decide where the query is embedded before choosing a model.
- They refuse to index near-duplicates, and they back the refusal with a measurement of similarity within and between families.
- They set the shipping rule before building: beat lexical and the cheap fix on judged, displayed-order queries, with no regression on exact-word queries.

---

Next: [AI case 4: a lesson-authoring agent with the content validator in the loop](04-lesson-authoring-agent.md)
