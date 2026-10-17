# Search systems

> **Reading time:** 18 minutes
> **Prerequisites:** [Data at scale](03-data-at-scale.md), [Caching layers and invalidation](04-caching-and-invalidation.md), [Performance engineering](../04-systems/01-performance.md)
> **Summary:** How search works inside (inverted indexes, text analysis, BM25 scoring, fuzzy and prefix matching, autocomplete) and how to measure relevance, using Hoist's MiniSearch index as the seed.

**Relevance** is how well search results match what the person who typed the query wanted. Many teams treat it as a matter of taste: someone decides the results "look a bit off", raises a boost from 2 to 3, tries the same few queries, and ships. Nobody can say whether that helped, because nobody wrote down what "good" meant.

This chapter argues the opposite: search quality is engineered and measured. Every part of a search system makes a decision you can name, and every decision changes numbers you can compute. Hoist's search is a complete search system in miniature: a build step, an index, text analysis, a scoring function, typo handling, a result list and a memory of recent queries, in about 700 lines across `lib/search/` and `components/search/SearchPalette.tsx`.

[Data at scale](03-data-at-scale.md) placed search documents as a copy you can rebuild from content, and [Caching layers and invalidation](04-caching-and-invalidation.md) treated `public/search-index.json` as a cached derived artifact with a size budget. This chapter opens the file and looks at how it finds things.

## The pipeline in one table

Every search system, from a browser palette to a cluster of hundreds of machines, has the same stages.

| Stage | What it decides | Hoist's version |
|---|---|---|
| Document building | What a searchable record contains | `buildSearchDocs` in `lib/search/build.ts`, plus `buildStudioSearchDocs` in `lib/search/studio.ts` |
| Indexing | Which words point at which records | `scripts/build-search-index.ts`, run by `npm run build:search`, `predev` and `prebuild` |
| Text analysis | How text becomes searchable terms | `tokenize` and `processSearchTerm` in `lib/search/options.ts` |
| Retrieval | Which records match a query | MiniSearch 7.2.0 with `prefix`, `fuzzy` and `combineWith: "AND"` |
| Scoring | The order of the matches | BM25+ inside MiniSearch, with field boosts `title: 4, keywords: 2` |
| Presentation | What the learner sees | `groupResults` in `lib/search/client.ts`: fixed group order, at most six hits per group |
| Memory | What the system remembers about queries | `lib/search/recent.ts`: the last five queries, on this device only |

When search "feels wrong", the fault is in one of these rows, and the fix belongs in that row.

## Anatomy of an inverted index

An **inverted index** maps each term to the records that contain it. A document naturally lists its words; the index turns that around so that a word lists its documents. It has four parts.

- The **term dictionary** is the set of every distinct term in the collection. A query starts by looking its terms up here.
- A **postings list** belongs to one term and lists every document that contains it. Each entry is a **posting**, and it usually carries the **term frequency**: how many times the term appears in that document.
- **Document and field lengths** record how many terms each field of each document holds, plus the average. Scoring uses them to treat a match in a short title differently from one in a long paragraph.
- **Stored fields** are values kept so a result can be shown without going back to the source. **Indexed fields** are broken into terms and searched. A field can be either, both or neither.

In MiniSearch the dictionary is a **radix tree**: a tree of characters in which every chain of single-child nodes is merged into one node. `node_modules/minisearch/src/SearchableMap/SearchableMap.ts` calls it "a radix tree (compressed prefix tree)". Each term leads to a map from field to postings, and each posting maps a short document id to a term frequency.

*Illustrative sketch, not MiniSearch's real types:* one dictionary entry.

```ts
// term -> field id -> (short document id -> term frequency)
type Postings = Map<number, Map<number, number>>;
const entry: [string, Postings] = [
  "closure",
  new Map([
    [0, new Map([[481, 1], [1045, 1]])], // title field: two documents
    [1, new Map([[481, 1], [1045, 1], [212, 1]])], // keywords field: three documents
  ]),
];
```

### Hoist's indexed and stored fields

`SEARCH_OPTIONS` in `lib/search/options.ts` indexes `title`, `keywords` and `text`, and stores `type`, `title`, `excerpt`, `meta`, `href` and `access`. The comments on `SearchDoc` mark `text` and `keywords` as "indexed, not stored": a learner never sees a lesson's concept tags in a result, so there is no reason to ship them twice. `excerpt` and `meta` are stored but not indexed, and `title` is both.

`lib/search/build.ts` decides what fills each field. A lesson's `text` is its summary; its `keywords` are its concepts, its section headings and its track title. A challenge's `text` is only the first prose paragraph of its statement (`firstParagraph`), a choice made for the size budget. `lib/search/studio.ts` indexes practice families, not their thousands of variants. The index holds 1,680 documents: 91 lessons, 39 projects, 300 challenges, 340 glossary terms, 10 cheat sheets, 600 Studio concepts and 300 practice families.

### Estimate: postings and bytes per document

[The caching chapter](04-caching-and-invalidation.md) measured the file at 1,680 documents and 874.6 KiB, about 0.52 KiB per document; that figure is not derived again here. What it hides is how those bytes split. Loading the file with `MiniSearch.loadJSON` and counting gives:

- 4,213 distinct terms.
- 39,711 postings: 5,001 in `title`, 11,192 in `keywords`, 23,518 in `text`.
- 39,711 / 1,680 ≈ 23.6 postings per document.
- The serialised `index` section is 418.8 KiB, so 418.8 × 1,024 / 39,711 ≈ 10.8 bytes per posting, term strings and JSON punctuation included.
- 1,496 terms (36% of the dictionary) have exactly one posting.

So `text` holds 59% of the postings (23,518 / 39,711) and is the first field to trim if the index must shrink. And the index proper is under half the file; the stored fields are about 43% of it. A search system's size is set as much by what it stores for display as by what it indexes.

## Text analysis

**Text analysis** is the chain of steps that turns raw text into terms. The same chain must run on documents at build time and on queries at search time, or they will not meet. `lib/search/options.ts` says the build script and the client "must use identical options or `MiniSearch.loadJSON` rejects the index".

1. **Tokenising** splits text into pieces called tokens. Where it splits decides what can ever match.
2. **Normalising** makes tokens that should be equal actually equal: lower-casing, folding accents ("naïve" to "naive") and Unicode normalisation, covered in [Text, Unicode and encodings](../01-foundations/08-text-unicode-and-encodings.md).
3. **Stop-word removal** drops very common words that carry little meaning, such as "the" and "of".
4. **Stemming** cuts words to a shared root, so "closures" and "closure" become one term. **Lemmatising** is a related, dictionary-based step that maps each word to its base form, so "ran" becomes "run", which cutting endings cannot do.

### What Hoist does

Hoist's `tokenize` splits on whitespace and a long list of punctuation, including hyphens, dots, underscores and slashes. DECISIONS.md, under "Search", records why: so that "template-literal", "console.log" and "template literal" meet.

`processSearchTerm` lower-cases each token and drops it if it is shorter than two characters or in `STOP_WORDS`, a set of 53 English words. The comment above the list says each of them "sat in hundreds of documents and together they were an eighth of the index". The list exists for the size budget, not for relevance. Because the same function runs on queries, and because of `combineWith: "AND"`, "the event loop" still finds the lesson: "the" is dropped before it can demand a match.

There is no stemming, and the results show it. Search the real index for `closure`: the glossary term "Closure" comes first, but the lesson "Closures" is third, because "closures" matches "closure" only as a prefix, at a lower weight (the arithmetic comes below). Search for `closures` and the lesson comes first. A learner who types the singular is served slightly worse than one who types the plural.

There is no accent folding either: fair for an English curriculum, not for one in French or Japanese.

### A homonym the analyser cannot see

The second result for `closure` is the Studio concept "Delegated iteration forwards closure" (`content/studio/wave4-language/protocols.ts`). There, "closure" means an iterator being closed, not a function keeping its surrounding variables. No tokeniser or stemmer can tell the senses apart. This limit of word matching is one reason teams add **semantic search**, which compares meaning through vector embeddings; [Semantic search over practice variants](../11-ai-system-design/03-semantic-search-over-practice-variants.md) designs it for Hoist. Measure how often the problem happens before adding it.

## Scoring

Retrieval finds the matches. **Scoring** orders them. Almost every text engine starts from two ideas.

- **Term frequency (TF):** a document that mentions a term more often is more likely to be about it.
- **Inverse document frequency (IDF):** a rare term tells you more than a common one. "Closure" in 2 titles out of 1,680 is a strong signal; "function" in 174 `text` fields is a weak one.

Multiplying them gives the classic TF-IDF score, which has two weaknesses. TF grows without limit, so repeating a word 20 times beats using it twice. And it ignores length, so a long page that mentions everything beats a short page about one thing.

### BM25: saturation and length normalisation

**BM25** fixes both and is the standard ranking function in open-source text search. "The Probabilistic Relevance Framework: BM25 and Beyond" by Stephen Robertson and Hugo Zaragoza explains its origins. MiniSearch 7.2.0 uses BM25+, which adds a small floor so a match in a very long field never scores near zero ("Lower-bounding term frequency normalization" by Yuanhua Lv and ChengXiang Zhai). The function is `calcBM25Score` in `node_modules/minisearch/src/MiniSearch.ts`, with `defaultBM25params = { k: 1.2, b: 0.7, d: 0.5 }`. For one term in one field of one document:

```text
idf   = ln(1 + (N − n + 0.5) / (n + 0.5))
score = idf × (d + tf × (k + 1) / (tf + k × (1 − b + b × len / avgLen)))
```

`N` is the number of documents, `n` the number whose field contains the term, `tf` the term frequency, `len` the field's length and `avgLen` that field's average (3.65 terms for `title`, 7.1 for `keywords`, 21.2 for `text` in Hoist's file). Two MiniSearch details are easy to miss: `n` is counted per field, so a term can be rare in titles and common in text; and `len` counts distinct tokens before `processTerm` runs (see `add` in the same file), so stop words lengthen a field without being indexed.

**Saturation** is controlled by `k`. At average length, one occurrence contributes 1.0 to the TF part; two give 2 × 2.2 / 3.2 = 1.375; three 1.571; ten 1.964. Each repeat earns less.

**Length normalisation** is controlled by `b`. With `b = 0.7`, a field shorter than average shrinks the denominator, so one match scores higher. `b = 0` ignores length; `b = 1` counts it in full.

A real case: for `closure`, the glossary term "Closure" has a one-term title against an average of 3.65, and "closure" is in 2 titles.

- idf = ln(1 + (1,680 − 2 + 0.5) / 2.5) = ln(672.4) ≈ 6.51.
- TF part = 1 × 2.2 / (1 + 1.2 × (0.3 + 0.7 × 1 / 3.65)) = 2.2 / 1.59 ≈ 1.38.
- Field score = 6.51 × (0.5 + 1.38) ≈ 12.26.

The Studio concept's four-term title gets a TF part of 0.96 and a field score of 9.54. Shorter titles win, which is usually what you want.

### Field boosts and the final score

A **field boost** multiplies a field's score. Hoist's are `title: 4, keywords: 2`, with `text` at the default 1. The glossary term's title score of 12.26 becomes 49.05, its keywords score of 12.28 becomes 24.55, and its `text` lacks the exact term. The total, 73.60, is exactly what `index.search("closure", { prefix: false, fuzzy: false })` returns. Every number here can be checked against the library, which is why you read the source instead of quoting a formula from memory.

Two more rules finish the score: prefix and fuzzy matches carry a weight below 1, and `search` multiplies each total by the number of distinct query terms matched.

### AND versus OR: precision against recall

**Precision** is the share of returned results that are relevant. **Recall** is the share of relevant documents that were returned. Returning more usually raises recall and lowers precision.

`combineWith` joins the per-term results. With `"OR"`, MiniSearch's default, matching any term is enough; with `"AND"`, a document must match every term left after analysis.

| Query | Results with AND | Results with OR |
|---|---|---|
| `template literal` | 19 | 36 |
| `asynchronus functon` (two typos) | 5 | 232 |

With OR, most of those 232 match only "function". The scorer still puts the best first, but the palette shows up to six results in each of seven groups, so OR would fill every group with weak matches. AND suits a short list that a learner scans; OR suits a long ranked list where only the top matters.

## Fuzzy and prefix matching

**Edit distance**, here Levenshtein distance, is the smallest number of single-character insertions, deletions and substitutions that turn one word into another. "promis" to "promise" is 1; "destructurign" to "destructuring" is 2.

A `fuzzy` value below 1 is a fraction of the term's length: the allowed distance is `Math.round(term.length × fuzzy)`, capped by `maxFuzzy` (default 6). Hoist uses a function:

```ts
fuzzy: (term) => (term.length > 4 ? 0.2 : false),
```

A five-letter word gets 1 edit; a thirteen-letter word gets round(2.6) = 3. The length rule exists, says DECISIONS.md, because "let" must not match "net". Without it, "let" would get round(0.6) = 1 edit, and the real dictionary has nine terms within one edit of it: yet, vet, get, lets, left, lit, lot, set and pet. Forcing `fuzzy: 0.2` on `let` raises the result count from 63 to 172. For a short word, one edit is a large share of the word, so a typo allowance becomes a different word. Fuzzy matches are weighted `0.45 × len / (len + distance)` (default `weights: { fuzzy: 0.45, prefix: 0.375 }`), less than half an exact match.

With `prefix: true`, a query term also matches every dictionary term that starts with it, weighted `0.375 × len / (len + 0.3 × extra)`, where `extra` is the characters added. "closure" matching "closures" gets 0.375 × 8 / 8.3 ≈ 0.36, which is why the lesson "Closures" ranks third for `closure`. Prefix matching is what lets "templ" find "template" mid-word. Hoist applies it to every query term, not only the last.

### The cost of term expansion

Both are **term expansion**: one query term becomes many dictionary terms, each bringing its postings list to score. They cost different things.

Prefix expansion is cheap to find in a radix tree (walk to the prefix, list everything below) but can bring many postings. Each keystroke of "console" in the real index:

| Query so far | Dictionary terms | Postings to score | Results |
|---|---|---|---|
| `c` | none (the one-character query term is dropped) | 0 | 0 |
| `co` | 208 | 1,910 | 1,054 |
| `con` | 82 | 436 | 328 |
| `cons` | 25 | 143 | 111 |
| `const` | 11 | 75 | 78 |
| `console` | 2 | 34 | 25 |

Fuzzy expansion usually finds few terms, but finding them is work. `fuzzySearch` (`node_modules/minisearch/src/SearchableMap/fuzzySearch.ts`) walks the tree while filling a Levenshtein table, one row per character along each branch it follows and one column per query character plus one, abandoning a branch once every cell in the newest row exceeds the allowed distance. As an upper bound, the 4,213 terms hold 30,070 characters, so a 13-character query fills at most 30,070 × 14 ≈ 421,000 cells. Shared prefixes and pruning cut the real figure far below that, but fuzzy cost grows with dictionary size and query length, not with the number of matches.

### Estimate: what a keystroke costs

Measured in Node.js on a desktop, after warm-up, averaged over 500 runs. Separate sessions on the same machine differed by up to about 5×, depending on what else was running, so read these as ranges:

- An exact-only lookup of one term: about 0.01 to 0.04 ms.
- `destructurign` with fuzzy: about 0.4 to 1.9 ms, against about 0.01 ms without. It finds one term with 19 postings, so the time is the tree walk.
- `co`: about 2 to 14 ms. Fuzzy is off for two letters; this is prefix expansion and scoring 1,910 postings.

Assume a mid-range phone is 4 times slower (an assumption; check with DevTools CPU throttling). `co` then costs about 10 to 55 ms before React renders a row. [Performance engineering](../04-systems/01-performance.md) flags main-thread tasks over 50 ms as long tasks and sets an INP budget of 200 ms. So the costliest keystroke in Hoist's palette is the second one, not a long typo, and on a slow, busy phone it can reach the long-task line.

One cheap change: `prefix: (term) => term.length >= 3` makes `co` cost under 0.1 ms but return nothing, and drops `js` from 51 results to 6. Whether that is worth it is a relevance question, answered with numbers later.

## Autocomplete

**Autocomplete** offers what to type, or what to open, before the person finishes typing.

**Query completion** suggests whole queries, such as "event loop" after "event l". The classic structure is a **trie**: a tree with one character per edge, where each path from the root spells a prefix and a node that ends a stored phrase holds its weight. A radix tree is a trie with single-child chains merged, so it needs far fewer nodes. To answer fast, each node can keep a short list of its best completions. [Typeahead and autocomplete](../09-system-design-case-studies/09-typeahead-autocomplete.md) designs this at scale.

**Search as you type** shows results directly instead. Hoist does this: `SearchPalette.tsx` computes `searchGrouped(state.index, query)` in a `useMemo` that depends on the query, so every keystroke runs a full search.

MiniSearch's suggestion API is `autoSuggest` (prefix on the last term only, by `defaultAutoSuggestOptions`). Hoist does not use it. Each suggestion is the index terms one document matched, so on the real index `autoSuggest("event lo")` ranks "event loop logorder logs" first: document terms are not the queries people type.

### A per-keystroke latency budget

Set the budget first. If the palette must respond inside the 200 ms INP budget, and rendering needs part of it, give search a share such as 50 ms on the slowest supported phone. Hoist fits today, except perhaps two-letter prefixes on slow phones.

When a search is too slow for every keystroke, **debounce** it: wait for a short pause in typing, often 100 to 150 ms, then search once. Every result then arrives that much later. A typist with 80 ms between keys skips the costly `co` and `con` searches; one with 250 ms between keys gains nothing. Hoist debounces its live preview (`lib/runner/debounce.ts`) but not search, which is right while each search fits the budget. The other option is a Web Worker, leaving the main thread only to render.

### Recent searches, and why there is no "popular" list

With an empty query, the palette offers recent searches from `lib/search/recent.ts`: up to `MAX_RECENT = 5` queries in `localStorage`, newest first, de-duplicated regardless of case. DECISIONS.md records that "a query is stored as recent only when a result is opened". That is a small relevance decision: a query that found nothing worth opening is not worth offering again.

Popular-query completion would need a log of every learner's queries. Hoist keeps none: `app/privacy/page.tsx` promises "No analytics, advertising or third-party trackers", and recent searches stay on the device. Such a feature needs a privacy decision before code.

## Measuring relevance

A relevance evaluation needs a set of queries, a judgment of what each should return, and a metric that turns a ranked list into a number.

A **judgment list** holds, for each query, the documents a person has rated, for example 0 (not relevant), 1 (related), 2 (useful) or 3 (the best answer). Unjudged documents count as 0. It is slow to write and is the most valuable artifact a search team owns.

### Four metrics

- **Precision@k**: the share of the top k results that are relevant (here, grade 2 or 3).
- **Recall@k**: the share of all relevant judged documents that appear in the top k.
- **MRR**, mean reciprocal rank: for each query, 1 divided by the position of the first relevant result (0 if none), averaged over queries. [Exercise 16](../07-practice/16-design-search-and-recommendations.md) uses it.
- **NDCG@k**, normalised discounted cumulative gain: each result adds its grade divided by log₂(position + 1), so positions 1, 2 and 3 count 1, 0.631 and 0.5. That sum is the **DCG**; dividing it by the DCG of the ideal order gives a number from 0 to 1.

### A worked computation on three Hoist queries

The rankings below are the real output of `index.search(query)` today. The grades are one engineer's judgments, which is what a judgment list is.

| Query | Judged relevant (grade) | Actual top 3 (grade) |
|---|---|---|
| `closure` | lesson "Closures" (3), term "Closure" (3), Studio "Closures and private state" (2), challenge "Counter factory" (2) | term "Closure" (3), Studio "Delegated iteration forwards closure" (0), lesson "Closures" (3) |
| `event loop` | lesson "Call stack and event loop" (3), term "Event loop" (3), challenge "Predict the event loop" (2), Studio "The call stack and run-to-completion" (2) | term "Event loop" (3), challenge "Predict the event loop" (2), lesson "Call stack and event loop" (3) |
| `array methods` | lesson "map, filter, find" (3); terms map, filter and reduce, the reduce lesson and the arrays cheat sheet (2 each); term join (1) | term "join" (1), term "map" (2), term "filter" (2) |

**Precision@3**: 2/3, 3/3 and 2/3, a mean of (0.667 + 1 + 0.667) / 3 ≈ 0.78.

**Recall** for `closure`: 2/4 = 0.5 at 3, and 4/4 at 10, since the other two are fourth and tenth.

**MRR**: first relevant results at positions 1, 1 and 2, so (1 + 1 + 0.5) / 3 ≈ 0.83.

**NDCG@3**:

- `closure`: DCG = 3 + 0 + 1.5 = 4.5. Ideal order 3, 3, 2 gives 3 + 1.893 + 1 = 5.893. NDCG ≈ 0.76.
- `event loop`: DCG = 3 + 1.262 + 1.5 = 5.762 against 5.893. NDCG ≈ 0.98.
- `array methods`: DCG = 1 + 1.262 + 1 = 3.262. Ideal order 3, 2, 2 gives 5.262. NDCG ≈ 0.62.
- Mean ≈ (0.76 + 0.98 + 0.62) / 3 ≈ 0.79.

The numbers point at causes in different rows of the pipeline table. `closure` loses to a homonym and the missing stemmer: text analysis. `array methods` puts the best lesson eighth: it matches both words, but only in its keywords and summary, while every glossary title in the family, such as "map (array method)", has both words in a short field with the highest boost. That is document building. Neither is fixed by a boost: setting the title boost to 2, or to 8, leaves all three top-3 lists unchanged, which the script in "Try it" confirms in a minute. A boost change made by feel would have done nothing for these queries, or changed queries nobody checked.

One caution: the palette does not show this ranked list. `groupResults` shows lessons first, then projects, challenges, Studio, practice, glossary and cheat sheets, six at most of each. For `closure` the learner sees the lesson first and the top-scored glossary term much lower. Exercise 16 measures rank in the list the learner sees. Judge both: the ranked list tests the scorer, the grouped list tests the product.

### Offline judgments, click signals and Hoist

**Offline evaluation** runs a fixed judgment list against a candidate index, with no users. **Online evaluation** watches real users, usually through clicks, which carry **position bias**: people click the first result more because it is first, not because it is best. A raw click log mostly confirms the current ranking unless you correct for position.

Hoist has no click signal, because it has no analytics, so offline judgments are its main tool. Run the set before any change to boosts, fuzzy settings, stop words or the fields in `build.ts`, and put both sets of numbers in the pull request. "Relevant Search" by Doug Turnbull and John Berryman is a practical book on this way of working. Model-backed retrieval needs the same discipline; see [Evaluating RAG](../10-ai-engineering/05-evaluating-rag.md) and [Evals](../10-ai-engineering/08-evals.md).

## When search becomes a service

A server search engine runs the same pipeline across many machines, which adds four ideas. This stays conceptual; [Exercise 16](../07-practice/16-design-search-and-recommendations.md) and [Design a search cluster](../07-practice/30-design-a-search-cluster.md) make the decision.

**Shards and replicas.** A **shard** is a slice of the index holding some of the documents, with its own dictionary and postings, so the index can outgrow one machine. A **replica** is a full copy of a shard on another machine, adding read capacity and surviving a lost machine. Search is usually sharded by document, so every query asks every shard, unlike the per-learner partitions in [Data at scale](03-data-at-scale.md), where most queries touch one.

**Refresh interval and near-real-time.** Server engines write new documents into small segments that never change once written. A document becomes searchable only after a **refresh** makes its segment visible, often about a second later. This is **near-real-time** search: fast, but not read-your-writes. A learner who saves a snippet and searches for it at once may not find it, and the design must say what happens then.

**Rebuild and swap with an alias.** When analysis or fields change, build a complete new index beside the old one, check it (offline relevance set included), then point an **alias**, the stable name queries use, at it in one step. Rollback is moving the alias back. Hoist does this per deploy: each build writes a fresh `search-index.json`, and the deploy is the swap.

**Fan-out latency.** A query sent to every shard is as slow as the slowest reply. "The Tail at Scale" by Jeffrey Dean and Luiz André Barroso explains why this dominates at scale. Suppose each shard answers in 5 ms at the median but takes 50 ms or more one time in a hundred. For n shards, the chance a query waits on at least one slow reply is 1 − 0.99ⁿ:

| Shards | Queries that wait for a slow shard |
|---|---|
| 1 | 1% |
| 8 | 1 − 0.99⁸ ≈ 7.7% |
| 32 | 1 − 0.99³² ≈ 27.5% |
| 100 | 1 − 0.99¹⁰⁰ ≈ 63.4% |

At 100 shards, more than half of all queries wait 50 ms or more, so the median query is at least ten times slower than the median shard. The remedies are fewer, larger shards; sending a second copy of a slow request to another replica (a **hedged request**); and returning partial results when a shard misses its deadline. Each trades latency against cost or completeness. [Resilience patterns](09-resilience-patterns.md) covers deadlines, and [Capacity, cost and SLOs](10-capacity-cost-and-slos.md) covers percentile targets.

## What I would choose for Hoist

Keep MiniSearch in the browser. The content is public, changes only on deploy and fits in one file. In-browser search needs no server, works offline and sends no query anywhere, which keeps the privacy page's promise. Two-letter prefixes on slow phones are a tuning question, not an architecture one.

Before anyone changes a boost, the fuzzy rule or the stop words, add an offline relevance test: a checked-in file of judged queries, run by the unit tests, failing when the agreed metric falls below the baseline. `tests/unit/search-index.test.ts` checks behaviour on fixture content (prefixes, typos, grouping, caps). It cannot notice "the closures lesson fell to eighth", because fixture content is not the curriculum.

*Illustrative sketch of a proposed test; neither file exists, and `buildRealIndex` and `score` are helpers you would write:*

```ts
// tests/unit/search-relevance.test.ts (proposed)
import judgments from "../fixtures/search-judgments.json"; // [{ query, relevant: string[] }]

it("keeps precision@3 and MRR at or above the baseline", async () => {
  const index = await buildRealIndex(); // buildSearchDocs over the real content, as the build script does
  const { precisionAt3, mrr } = score(index, judgments);
  expect(precisionAt3).toBeGreaterThanOrEqual(0.75);
  expect(mrr).toBeGreaterThanOrEqual(0.8);
});
```

Build the index from content inside the test, as `scripts/build-search-index.ts` does, so it never reads a stale `public/search-index.json`. Start with 30 to 50 queries written by more than one person. When a learner reports a bad result, add the query and its judgment first, then fix it.

Move to a server engine only when search must cover per-learner content, such as a learner's own snippets, which cannot go into a public file. The judgment list moves with you and becomes the new engine's acceptance test.

## Key takeaways

- A search system is a pipeline of named decisions: document building, indexing, text analysis, retrieval, scoring, presentation and memory. A relevance problem lives in one of them, and so does its fix.
- An inverted index is a term dictionary, per-field postings lists and field lengths, plus stored fields for display. Hoist's has 4,213 terms and about 23.6 postings per document, and its stored fields are nearly as large as its index.
- BM25 limits the reward for repeating a word and favours short fields. Read the library's formula and defaults (`k: 1.2, b: 0.7, d: 0.5` in MiniSearch 7.2.0) rather than quoting them from memory.
- Fuzzy and prefix matching are both term expansion: fuzzy costs a tree walk and must be limited on short words; prefix costs postings and is most expensive on the shortest queries.
- Relevance is measured with a judgment list and metrics such as precision@k, MRR and NDCG. Run the offline set before any change to boosts, fuzzy settings or stop words; with no click data, it is Hoist's main tool.

## Try it

Write 10 queries a learner might type, including single words, two-word phrases, a typo and a two-letter query. For each, browse the content and pick the ideal top 3 document ids, such as `lesson:functions/closures` or `term:event-loop` (the id formats are in `lib/search/build.ts` and `lib/search/studio.ts`). Run `npm run build:search`, then write a scratch script in the repository root.

*Illustrative sketch:*

```ts
// relevance-scratch.ts: run with `npx tsx relevance-scratch.ts [titleBoost]`; do not commit it
import fs from "node:fs";
import MiniSearch from "minisearch";
import { SEARCH_INDEX_PATH, SEARCH_OPTIONS, type SearchDoc } from "./lib/search/options";

const judged: Record<string, string[]> = {
  closure: ["lesson:functions/closures", "term:closure", "studio:closure-state"],
  // ...9 more
};
const index = MiniSearch.loadJSON<SearchDoc>(fs.readFileSync(SEARCH_INDEX_PATH, "utf8"), SEARCH_OPTIONS);
const titleBoost = process.argv[2] ? Number(process.argv[2]) : 4;
let p3 = 0;
let rr = 0;
for (const [query, ideal] of Object.entries(judged)) {
  const ids = index
    .search(query, { boost: { title: titleBoost, keywords: 2 } })
    .map((r) => String(r.id));
  p3 += ids.slice(0, 3).filter((id) => ideal.includes(id)).length / 3;
  const first = ids.findIndex((id) => ideal.includes(id));
  rr += first === -1 ? 0 : 1 / (first + 1);
}
const n = Object.keys(judged).length;
console.log(`precision@3 ${(p3 / n).toFixed(2)}  MRR ${(rr / n).toFixed(2)}`);
```

Record precision@3 and MRR. Change one setting, for example the title boost from 4 to 2, and run it again. For each query whose top 3 changed, decide whether it got better or worse and which row of the pipeline table caused it. End with one sentence: would you ship the change, and which number convinced you? Allow about 50 minutes; most of it goes on choosing the ideal results.

## Senior signals

- Before tuning anything, they write down the queries and expected results, agree on one metric and record a baseline.
- When a result is wrong, they find the stage that caused it (document fields, analysis, expansion, scoring or presentation) and fix it there, rather than adjusting a boost until the one query they tried looks right.
- They state a per-keystroke latency budget and measure the worst keystroke, not the typical one, on the slowest device they support.

---

Next: [Workflow and job orchestration](19-workflow-and-job-orchestration.md)
