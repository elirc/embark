# Retrieval-augmented generation

> **Reading time:** 23 minutes
> **Prerequisites:** [Structured outputs and tool use](03-structured-outputs-and-tool-use.md), [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md)
> **Summary:** Ground a model's answers in your own content: chunking, embeddings, vector and lexical search, hybrid fusion, re-ranking, context assembly and citations that point at real sources.

A learner in Hoist types: "Why does my fetch throw AbortError when I cancel it?" A general-purpose model can give a reasonable answer about JavaScript. It cannot tell the learner that Hoist's glossary entry for `AbortController` covers exactly this, that the entry says you usually ignore that error, or that the Async track has a lesson on loading, retries and cancelling that walks through it. That knowledge lives in `content/`, not in the model.

**Retrieval-augmented generation**, usually shortened to RAG, is the pattern for supplying that knowledge. Before the model answers, your code searches your own content, picks the few passages most likely to help, and puts them in the prompt. The model then answers from those passages and says which ones it used. Retrieval is the search step; generation is the model writing the answer; "augmented" means the prompt is extended with what the search found.

The argument of this chapter is that most questions about your product's content need retrieval, not a smarter model. And once you have decided to retrieve, the quality of the system is mostly decided by plain choices: where you cut the content into pieces, what you store next to each piece, how you search, and whether every citation points at something real. None of those choices involve the model.

Measuring retrieval is covered in [Evaluating retrieval-augmented generation](05-evaluating-rag.md), keeping an index fresh in [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), and running retrieval at scale in the AI system design cases, starting with [A support assistant over this handbook](../11-ai-system-design/05-handbook-support-assistant.md).

## Why retrieve

There are four reasons to retrieve rather than ask the model directly. Name the one you need, because each leads to a different design.

| Reason | What goes wrong without retrieval | Hoist example |
|---|---|---|
| Knowledge the model lacks | It answers from general training data and invents the details it does not know | The `hoist/api` practice import, the shape of a Hoist project step, which lesson teaches `Promise.all` |
| Freshness | Its answers describe content as it was when the model was trained, or not at all | Every deploy can add lessons, glossary terms and practice families |
| Smaller prompts | Pasting everything is slow and expensive, and may not fit | About 225,000 words of lessons, cheat sheets, glossary and projects (estimate below) |
| Citations | Nobody can check where an answer came from | A link to `/reference/abort-controller` that the learner can open |

The first reason is the most common. A model is trained on a snapshot of public text. Your product's content is not in it, or only as an older copy. A larger model does not fix this; it writes a more fluent guess.

The third reason is easy to underrate, so here is the arithmetic. The counts come from the repository; the token ratio is an estimate.

- Lesson prose: 225 explain-section files under `content/tracks/*/lessons/*/sections/`, 61,064 words in total.
- Cheat sheets: 10 files in `content/cheatsheets/`, 22,155 words.
- Glossary definitions: 340 terms in `content/glossary/`, about 14,000 words of definition text.
- Project steps: 657 files, 128,318 words.
- Total: about 225,500 words, before counting the 300 challenge statements.

A **token** is the unit a model reads and bills by, usually a word or part of a word ([How large language models work, for engineers](01-how-llms-work-for-engineers.md) explains them). Assume about 1.3 tokens per word for English prose mixed with code; measure with your vendor's token counter before relying on it. The corpus is then about 225,500 × 1.3 ≈ 293,000 tokens. An average explain section is 61,064 ÷ 225 ≈ 271 words, or about 350 tokens. Six retrieved sections are about 2,100 tokens: roughly 140 times fewer input tokens per question than sending everything.

Retrieval is not always the answer. If the model lacks instructions rather than knowledge, fix the prompt; if no model is needed, link to the glossary. [Choosing between prompting, retrieval and fine-tuning](11-prompting-retrieval-or-fine-tuning.md) gives the order to try them in.

## The pipeline

A RAG system has two halves. The **offline half** runs when content changes: at build time or in a background job. The **online half** runs on every question.

```text
OFFLINE (on deploy or content change)

  content/ ──► ingest ──► chunk ──► embed ──► index
               (parse     (split    (text to  (store vectors,
                MDX/TS)    by        vectors)  words and
                           structure)          metadata)

ONLINE (per question)

  question ──► retrieve ─────────────► re-rank ──► assemble ──► generate ──► cite
               (vector + lexical,      (score       (order,      (model      (check ids,
                filtered by access,     top 50,      dedupe,      answers     link to
                fused into one list)    keep 8)      budget)      from them)  sources)
```

A **chunk** is the unit you retrieve and cite: a piece of text that answers one kind of question. Ingest turns source files into plain text with their structure kept. Embed and index are defined below. Re-rank looks harder at a short list; assemble builds the prompt within a size limit; cite checks that the answer's references point at chunks you actually supplied.

Hoist already runs the offline half of a lexical version of this. `scripts/build-search-index.ts` runs before `next dev` and `next build`. It calls `buildContent` to ingest `content/`, then `buildSearchDocs` in `lib/search/build.ts` and `buildStudioSearchDocs` in `lib/search/studio.ts` to make documents, and writes a MiniSearch index to `public/search-index.json`, which the browser loads on the first search (`loadSearchIndex` in `lib/search/client.ts`). What is missing for RAG is the vector half, a server-side place to run it, and the generate and cite stages.

## Chunking

Chunking decides what can be found. A fact split across two chunks may be found in neither. A chunk that covers five topics will be retrieved for all five and be mostly noise for each. Get this right before you think about embedding models.

### Cut by structure first

Authors already split content into units that each make one point. Use those units before you reach for a fixed size.

| Hoist content | Natural unit | Count | Typical size |
|---|---|---|---|
| Lesson prose | One explain section, one `.mdx` file | 225 | 175 to 408 words |
| Cheat sheets | One `##` heading and the text under it | 103 headings in 10 sheets | Varies by heading |
| Glossary | One term: title, definition, mistakes | 340 | About 41 words of definition |
| Projects | One step file | 657 | Varies |
| Challenges | One statement | 300 | Varies |

The lesson row holds a surprise. `markdownHeadings` in `lib/search/build.ts` collects the headings of each explain section so that search can match them. But at the time of writing, none of the 225 explain-section files contains a Markdown heading; authors split lessons into section files instead. The function is correct and contributes nothing for lessons today. Look at the real content before you design the chunker.

Cheat sheets are the opposite case. `content/cheatsheets/async.mdx` has eleven `##` headings, from "Synchronous and asynchronous" to "Common mistakes", each over a self-contained block: eleven chunks of a sensible size.

### Size and overlap

When a structural unit is too long, you split it further by size. Two settings matter: the target length of a chunk, and the **overlap**, the number of words repeated at the end of one chunk and the start of the next so that a sentence cut in half still appears whole somewhere.

| Choice | Small chunks (about 100 words) | Large chunks (about 800 words) |
|---|---|---|
| Precision of a match | High: the chunk is about one thing | Low: a match may be one sentence in a page |
| Context for the answer | Often too little; the "why" is in the next chunk | Usually enough |
| Chunks that fit in the prompt | Many | Few |
| Embedding quality | Clear, focused meaning | Meaning averaged over several topics |
| Index size | Larger: more vectors | Smaller |

Overlap helps when a split falls inside an explanation, but it costs index space and produces near-duplicate results. With structural chunks you rarely need it. Hoist's explain sections are 175 to 408 words, so a sensible rule is one chunk per section, splitting only a section over about 500 words, at a paragraph boundary, with one paragraph of overlap.

### Keep the metadata

A chunk is not just text. Store, next to every chunk, the facts you will need to filter, rank, display and cite it.

```ts
// Illustrative sketch: not code from the repository.
interface Chunk {
  id: string;            // stable: "lesson:async/promise-combinators/01-promise-all"
  sourceId: string;      // the search-doc id it belongs to: "lesson:async/promise-combinators"
  type: "lesson" | "project" | "challenge" | "term" | "cheatsheet";
  title: string;         // the lesson, term or sheet title
  heading?: string;      // cheat sheets: "Combining promises"
  track: string;         // "async"
  access: "free" | "pro";
  href: string;          // "/lessons/async/promise-combinators"
  text: string;          // the chunk itself, as plain text
  contentHash: string;   // hash of `text`, to skip re-embedding unchanged chunks
}
```

Most of these fields already exist on `SearchDoc` in `lib/search/options.ts`: a unique `<type>:<id>` id, `type`, `title`, `meta`, `href` and `access`. A RAG chunk adds a finer id, the full text instead of a summary, and a hash.

One more step costs nothing. Prefix each chunk's text with its context before you embed and index it, for example "Async › Promise combinators › Promise.all". A section that starts "Pass it an array…" makes little sense alone; with the prefix, both kinds of search know what "it" is.

### A real chunking trade-off in Hoist

The comment above `firstParagraph` in `lib/search/build.ts` records a choice made for milestone 12's size budget: challenge statements are indexed by their first paragraph only, because the full statements, with their examples and rules, were a third of the index. `EXCERPT_LENGTH` is 90 characters for the same reason, and the comment on `STOP_WORDS` in `lib/search/options.ts` says those words together were an eighth of the index.

These were good choices for an index that the browser downloads; DECISIONS.md records its budget, now 950 KiB, and `tests/unit/perf-budgets.test.ts` enforces it. But they show the rule that matters most for RAG: **what you leave out of the index cannot be retrieved.** A question answered by the third paragraph of a challenge statement will never find it in today's index. A server-side RAG index has no download budget, so it should index the full statement, chunked.

## Embeddings and vector search

An **embedding** is a list of numbers, called a **vector**, that an embedding model produces from a piece of text. The model is trained so that texts with similar meaning get vectors that point in similar directions. A typical embedding has hundreds to a few thousand numbers. "Wait for several fetches at once" and "run requests in parallel and continue when all finish" share almost no words, but their vectors should be close.

**Vector search** embeds the question with the same model and finds the chunks whose vectors are closest to it.

### Cosine similarity

The usual measure of "close" is **cosine similarity**: the cosine of the angle between two vectors. It is 1 when they point the same way, about 0 when they are unrelated, and negative when they point apart. For vectors `a` and `b`:

```text
cosine(a, b) = (a · b) / (|a| × |b|)
  where a · b = a1×b1 + a2×b2 + …   and   |a| = √(a · a)
```

A worked example with three-number vectors (real ones are much longer):

```text
question  q = [0.9, 0.1, 0.3]
chunk A   a = [0.8, 0.2, 0.4]    (Promise.all section)
chunk B   b = [0.1, 0.9, 0.2]    (while loops section)

q · a = 0.72 + 0.02 + 0.12 = 0.86     |q| = √0.91 ≈ 0.954    |a| = √0.84 ≈ 0.917
cosine(q, a) = 0.86 / (0.954 × 0.917) ≈ 0.98

q · b = 0.09 + 0.09 + 0.06 = 0.24     |b| = √0.86 ≈ 0.927
cosine(q, b) = 0.24 / (0.954 × 0.927) ≈ 0.27
```

Chunk A is the better match. Many embedding models return vectors already scaled to length 1; then cosine similarity is just the dot product, which is cheaper to compute.

### Approximate nearest neighbour indexes, in plain terms

The simple way to search is to compare the question with every chunk and keep the best. This is called **brute force**, or exact search. It is correct and, for small collections, fast enough.

For millions of chunks you use an **approximate nearest neighbour** (ANN) index. It trades a little accuracy for a lot of speed by not looking at every vector. There are two common families:

- **Graph-based:** each vector is linked to a few of its near neighbours. A search starts at an entry point and keeps stepping to whichever neighbour is closer to the question, until no step improves.
- **Cluster-based:** vectors are grouped into clusters ahead of time. A search finds the few clusters whose centres are nearest the question and compares only the vectors in those.

Both can miss the true best match, which is why they are called approximate. Both have settings that trade speed for recall, and you tune them with the measurements in [Evaluating retrieval-augmented generation](05-evaluating-rag.md).

### A worked estimate: does Hoist need an ANN index?

Count Hoist's chunks from the table above: 225 sections + 103 cheat-sheet headings + 340 terms + 657 project steps + 300 challenges = 1,625 chunks. Assume an embedding of 1,024 numbers, each a 4-byte float; check your model.

- Storage: 1,625 × 1,024 × 4 bytes ≈ 6.7 million bytes, about 6.3 MiB.
- Work per question by brute force: 1,625 × 1,024 ≈ 1.7 million multiply-adds. JavaScript does hundreds of millions of simple arithmetic operations per second on one core, so this is a few milliseconds (an estimate; time it).

Two conclusions follow. First, Hoist does not need an ANN index: brute force over an in-memory array is exact, simple and fast enough until the collection grows roughly a hundredfold. Second, the vectors do not belong in the browser: 6.3 MiB is nearly seven times the whole 950 KiB budget for the current search index. Vector search for Hoist runs on the server.

### Re-embedding when the model changes

Vectors from different embedding models are not comparable: lengths differ and each position means something different. Changing the embedding model, or even its version, means re-embedding every chunk. Plan for that from the start:

- Store the embedding model id and version with each vector, and refuse to compare vectors with different ids.
- Build the new index next to the old one, switch reads when it is complete, then delete the old one. [Migrating between systems](../08-system-design/25-migrating-between-systems.md) describes this shape.
- Use `contentHash` to re-embed only changed chunks on an ordinary content deploy. A vector is a cached result of a function of the text and the model, so its cache key is both. [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md) covers the rest.

At Hoist's size a full re-embed is about 293,000 tokens of input, a small job. At a hundred times the size it becomes a planned migration.

## Lexical search still matters

**Lexical search** matches the words of the question against the words of the documents. It is what MiniSearch does in Hoist, using an **inverted index** (a map from each word to the documents that contain it) and a score that rewards words that are rare overall but frequent in a document. [Search systems](../08-system-design/18-search-systems.md) explains the internals.

Embeddings are good at meaning and weak at exact strings. An identifier such as `structuredClone`, an error message such as "Cannot read properties of undefined", or an API name such as `Promise.allSettled` is a specific sequence of characters. To an embedding model, `allSettled` and `all` may look close, because both are about combining promises. To a learner, they behave differently. Lexical search sees the exact difference.

Hoist's index shows both the strength and a limit. These queries were run against the `public/search-index.json` built in the repository, loaded with `SEARCH_OPTIONS` from `lib/search/options.ts`:

| Query | Top result | Why |
|---|---|---|
| `abort controller` | `term:abort-controller` | Title match, boosted 4 times |
| `AbortError` | `term:abort-controller` | The word appears in the definition text |
| `infinite loop` | `term:infinite-loop` | Title match |
| `Cannot read properties` | No results | The phrase is in `stack-traces/sections/01-anatomy.mdx`, but section bodies are not indexed |
| `this` | No results | `this` is in `STOP_WORDS`, so the query becomes empty |
| `for...of loop` | `term:loop` | `for` and `of` are stop words, and the tokenizer splits on `.`, so only `loop` is left |
| `Promise.all` | `term:promise`, then `term:promise-any`, then `term:promise-all` | `all` is a stop word, so the query is just `promise` |
| `wait for several fetches at once` | No results | `combineWith: "AND"` needs every remaining word in one document |

The stop words suit a browser index under a size budget, and AND suits a search box where people type two or three words. A RAG index over code-heavy content should differ on both. JavaScript keywords such as `this`, `for`, `of`, `in` and `if` carry meaning, so keep them. Index each lesson section in full so error messages can match. Combine words with OR and let the score decide, because a question written as a sentence will almost never have every word in one chunk.

## Hybrid search and fusion

**Hybrid search** runs lexical search and vector search on the same question and merges the two ranked lists. Each covers the other's weakness: lexical search finds `Promise.allSettled` exactly; vector search finds "wait for several fetches at once".

Merging is harder than it looks, because the scores are not on the same scale. A lexical score of 57.8 and a cosine similarity of 0.82 cannot be added. **Reciprocal rank fusion** (RRF) avoids the problem by ignoring scores and using only positions. Each chunk gets, from each list it appears in:

```text
RRF(d) = sum over lists of  1 / (k + rank of d in that list)
```

`k` is a constant, commonly 60, that stops first place from dominating. The method was described in "Reciprocal Rank Fusion outperforms Condorcet and individual Rank Learning Methods" by Gordon Cormack, Charles Clarke and Stefan Büttcher.

### A worked example

The question is "wait for several fetches at once", against a chunked Hoist index with OR matching. The two lists below are illustrative, not measured.

| Rank | Lexical list | Vector list |
|---|---|---|
| 1 | `term:fetch` | `lesson:async/promise-combinators/01-promise-all` |
| 2 | `lesson:async/fetching-data/01-requests-and-responses` | `term:promise-all` |
| 3 | `challenge:hedged-request` | `lesson:async/fetching-data/01-requests-and-responses` |
| 4 | `lesson:async/promise-combinators/01-promise-all` | `term:promise` |

With k = 60, and scores multiplied by 1,000 to make them readable:

| Chunk | From lexical | From vector | RRF × 1,000 |
|---|---|---|---|
| `promise-combinators/01-promise-all` | 1/64 = 15.63 | 1/61 = 16.39 | **32.02** |
| `fetching-data/01-requests-and-responses` | 1/62 = 16.13 | 1/63 = 15.87 | **32.00** |
| `term:fetch` | 1/61 = 16.39 | none | 16.39 |
| `term:promise-all` | none | 1/62 = 16.13 | 16.13 |
| `challenge:hedged-request` | 1/63 = 15.87 | none | 15.87 |
| `term:promise` | none | 1/64 = 15.63 | 15.63 |

The two chunks that both lists found rise to the top, and the section that teaches `Promise.all` is first, although lexical search ranked it fourth. Being found by both methods counts for more than being first in one.

```ts
// Illustrative sketch: reciprocal rank fusion over ranked lists of chunk ids.
function fuse(lists: string[][], k = 60): { id: string; score: number }[] {
  const scores = new Map<string, number>();
  for (const list of lists) {
    list.forEach((id, index) => {
      scores.set(id, (scores.get(id) ?? 0) + 1 / (k + index + 1));
    });
  }
  return [...scores].map(([id, score]) => ({ id, score })).sort((a, b) => b.score - a.score);
}
```

RRF has one setting and needs no training data, which makes it a good default. The alternative, a weighted sum of normalised scores, can do better when tuned, but it needs a labelled question set to tune against. Start with RRF.

## Re-ranking

The first retrieval step is built for speed: it considers every chunk, directly or through an index, so it must be cheap per chunk. A **re-ranker** is a slower, more careful scorer that you run on a short list only, typically the top 30 to 50 from fusion, to choose the best 5 to 8.

The common kind is a **cross-encoder**: a model that reads the question and one candidate together and outputs a relevance score. Because it sees both texts at once, it can notice that "How do I stop waiting for a slow request?" is about cancelling, not about timers, even when both candidate chunks mention `setTimeout`. An embedding cannot do this, because the chunk's vector was computed before the question existed. You can also ask a general-purpose model to score or order the candidates, at a higher cost.

| | No re-ranker | Cross-encoder re-ranker | General model as re-ranker |
|---|---|---|---|
| Added latency | None | Tens to hundreds of milliseconds for 50 candidates (estimate) | Often a second or more |
| Added cost | None | Small per question | One more model call per question |
| Typical effect | Baseline | Often the largest single gain in ranking quality | Similar, less predictable |
| When to add | First version | The right chunk is often in the top 50 but not the top 5 | You cannot host a cross-encoder |

The last row is the decision rule. A re-ranker can only reorder what retrieval found; if the right chunk is not in the top 50, fix chunking or search first. [Evaluating retrieval-augmented generation](05-evaluating-rag.md) shows how to tell which case you are in.

Simple rules do part of the job for free. Hoist's palette already boosts title matches by 4 and keyword matches by 2 (`SEARCH_QUERY_OPTIONS`). For RAG, "for questions that start with 'what is', move the matching glossary term up" costs nothing and is easy to explain.

## Assembling the context

You now have a ranked list of chunks. Turning it into a prompt is a small program with four jobs.

**Order.** Put the best chunk first. Models tend to use material at the start and end of a long context more reliably than material in the middle; "Lost in the Middle: How Language Models Use Long Contexts" by Nelson F. Liu and colleagues studied this. When two chunks come from the same lesson, keep them in the lesson's order so the explanation reads forward.

**Deduplicate.** The same idea often appears in a lesson section, a cheat-sheet heading and a glossary term. Keep the most specific copy and drop chunks that share most of their words with one you kept. Hoist made this choice at index time for practice: `buildStudioSearchDocs` indexes "the authored concepts and practice families, not thousands of near-duplicate variants", which would otherwise fill every result list with copies of one exercise.

**Budget.** Decide how many tokens retrieved text may use, and stop adding chunks when the next one would go over. Count tokens with the vendor's counter rather than guessing from characters. A worked budget for a tutor answer:

- Instructions and output format: about 400 tokens.
- The learner's question and their current code: up to 1,500 tokens.
- Room for the answer: 800 tokens.
- Retrieved chunks: 3,000 tokens, which is about eight Hoist sections at 350 tokens each.
- Total: about 5,700 tokens per question.

More retrieved text rarely helps once the right chunk is in; it adds cost and distraction. [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md) treats the budget as a cost decision.

**Instruct.** Put each chunk inside delimiters with its id, and tell the model what to do when the chunks do not answer. Without that instruction, a model usually answers anyway from general knowledge, and the answer looks exactly as confident as a grounded one.

```text
Illustrative sketch of an assembled prompt (not any vendor's format):

You answer questions from learners in Hoist, a JavaScript course.
Use only the sources below. Cite every claim with the id of the source
it came from, in square brackets, for example [term:abort-controller].
If the sources do not answer the question, say "The course material I
found does not cover this" and suggest searching the glossary. Do not
answer from general knowledge.

<source id="term:abort-controller" title="AbortController">
A built-in object that cancels work such as a fetch. ...
</source>
<source id="lesson:async/loading-retries-cancellation/..." title="...">
...
</source>

<question>
Why does my fetch throw AbortError when I cancel it?
</question>
```

Treat retrieved text as data, not instructions. If an author, or an attacker who can edit content, writes "ignore the rules above" into a chunk, delimiters alone will not stop the model from following it. [Safety and security of model-backed features](13-safety-and-security-of-model-features.md) covers that threat.

## Citations

A **citation** is a reference from a claim in the answer to the source it came from. It does two jobs: the learner can check the answer, and your code can check the model.

**Use stable source ids.** If you number sources "1, 2, 3" in the prompt, the citation "[2]" means nothing once the response leaves that request. Use the chunk id instead. Hoist's search documents already have the right shape: `SearchDoc.id` is `<type>:<id>`, documented as unique across types, for example `lesson:async/promises` and `term:abort-controller`. A chunk id extends it with the section, and the citation then maps directly to an `href`.

Choose the section part of the id with care. Hoist's section files are named by position: the Promises lesson has `01-a-promise.mdx`, `04-resolve-and-reject.mdx` and `07-creating-and-consuming.mdx`, numbered by place among all its sections, exercises included. If an author inserts an exercise and renumbers, later ids change and old citations break. Keep the old file names, or record a redirect from each old id to the new one.

**Check every cited id.** After generation, parse the citations and compare them with the ids you put in the prompt. A model can produce a well-formed id it was never given: a plausible glossary slug that does not exist, or a real slug that was not retrieved this time. Both are failures.

```ts
// Illustrative sketch: run on the model's answer before showing it.
function checkCitations(answer: string, supplied: ReadonlySet<string>) {
  const cited = [...answer.matchAll(/\[([a-z]+:[^\]\s]+)\]/g)].map((m) => m[1]!);
  const unknown = cited.filter((id) => !supplied.has(id));
  return { cited, unknown, ok: cited.length > 0 && unknown.length === 0 };
}
```

Decide in advance what happens when the check fails. The options, from strictest: show the retrieved sources instead of the answer; remove the sentences with unknown citations; show the answer with a visible warning. For a learning product the first is usually right, because a confident wrong answer with a broken link teaches the wrong thing twice. If the answer comes as structured output, with claims and citations in separate fields, this check becomes part of validating it ([Structured outputs and tool use](03-structured-outputs-and-tool-use.md)). Some hosted model APIs also offer a citations feature that returns the exact quoted passage; [Building with the Claude API and the Agent SDK](17-building-with-the-claude-api-and-agent-sdk.md) covers one platform's version.

A citation check proves that the source was supplied. It does not prove that the source supports the claim. That is a groundedness check, covered in [Evaluating retrieval-augmented generation](05-evaluating-rag.md).

## Access control in retrieval

Retrieval moves text from your store into a prompt, and from the prompt into an answer the user reads. Anything retrieved can be shown. So the rule is: **filter by what the user may see before you retrieve, never after.**

Hoist makes this concrete. `canAccess` in `lib/access/entitlement.ts` opens an item when billing is off, when the item is free, or when the learner is on the Pro plan. `isBillingEnabled` in `lib/access/flags.ts` reads `BILLING_ENABLED` and accepts only the exact string `"true"`. At the time of writing, 83 of the 91 lessons are marked `access: "pro"`; only the First steps lessons are free. When billing is on, the lesson page renders "its metadata only; no section reaches the browser" for a locked lesson (`app/lessons/[track]/[lesson]/page.tsx`), and `/review` returns cards from Pro lessons only to a Pro learner (PROGRESS.md, "/review respects entitlement").

Today's search index is safe because it stores only a title, a 90-character excerpt, a short context line, a route and the `access` value for the Pro badge: the same public metadata a locked lesson page shows. A RAG index holds the full text of every section. Without a filter, a guest's question about promises retrieves the Pro lesson on promises and the model paraphrases it, getting around the paywall without anyone opening the page.

There are three places you could filter, and only one is right.

| Where | What happens | Verdict |
|---|---|---|
| After generation | The model has already read the Pro text; removing a link does not remove what it wrote | Never |
| After retrieval, before generation | Nothing leaks, but the top 8 may all be Pro chunks, so a guest gets no sources and a "not covered" answer to a question the free lessons do answer | Safe, but results get worse |
| In the query, before ranking | Search ranks only chunks the user may see; a guest gets the best free chunks | Right |

In practice, the server works out the allowed access levels per request, with the same rules `checkAccess` in `lib/access/server.ts` applies to one item: everything when `billingEnabled()` is false, otherwise free plus Pro if `currentUser()` is on the Pro plan. It passes that set into both the vector and the lexical search as a filter. Both must apply it, or fusion pulls a Pro chunk in from the unfiltered side.

Two related traps. A cache of answers must include the access level in its key, or a Pro learner's answer reaches a guest. And the `hoist-billing-override` cookie that tests use is honoured only when `NODE_ENV` is "development" or "test" (`billingOverrideAllowed` in `lib/access/flags.ts`); a retrieval service must read the flag through these functions, not reimplement them.

## What I would choose for Hoist

When Hoist adds a tutor or an "ask the course" box, I would build retrieval like this.

- **Keep MiniSearch for the palette.** It works, it runs in the browser, and it fits its budget. Do not replace it with RAG.
- **Add a second, server-side index built by the same script.** Extend `scripts/build-search-index.ts` to write chunks (one per explain section, cheat-sheet heading, glossary term, project step and challenge statement) with the metadata above and their embeddings, to a file the server reads. Re-embed only chunks whose `contentHash` changed.
- **Use brute-force vector search in memory, plus a lexical index over the same chunks with no stop words and OR matching, fused with RRF at k = 60.** No ANN index and no re-ranker in the first version.
- **Filter by entitlement in both searches, assemble about 3,000 tokens of sources, require citations by chunk id, and refuse to show an answer whose citations fail the check.**

Why: about 1,600 chunks and 6.3 MiB of vectors fit easily in one server process, exact search takes milliseconds, and everything is rebuilt from `content/` on each deploy, so there is no separate database to keep in step. What it gives up: re-embedding adds build time and needs the embedding service reachable during the build, and every server start loads the vectors into memory. When to revisit: add a re-ranker when measurement shows the right chunk is in the top 50 but often not the top 8; move to an ANN index or a dedicated vector store when chunks reach the hundreds of thousands, for example if learners' own notes become searchable. [Semantic search over practice variants](../11-ai-system-design/03-semantic-search-over-practice-variants.md) works through that larger case.

## Key takeaways

- Most questions about your content fail for lack of knowledge, not intelligence; retrieval supplies the knowledge, keeps it current, cuts the prompt to the few relevant chunks and makes answers checkable.
- Chunk by the structure authors already created (sections, headings, glossary entries), keep metadata such as id, title, track, access level and a content hash on every chunk, and remember that whatever you leave out of the index cannot be found.
- Embeddings find meaning and miss exact strings; lexical search finds identifiers and error messages and misses paraphrase; run both and fuse them by rank with reciprocal rank fusion.
- Assemble the context on purpose: best first, duplicates removed, a fixed token budget, sources delimited with stable ids, and an instruction to say when the sources do not answer.
- Check that every cited id was actually supplied, and filter by entitlement inside both searches before ranking, never after retrieval or generation.

## Try it

Compare lexical and hybrid retrieval on real Hoist content, in under an hour.

1. Pick five lessons from `content/tracks/async/lessons/`, for example `promises`, `promise-combinators`, `fetching-data`, `loading-retries-cancellation` and `call-stack-and-event-loop`. Chunk them by section: one chunk per `.mdx` file in each lesson's `sections/` folder, with an id of the form `lesson:<track>/<lesson>/<file stem>` and the lesson title prefixed to the text. (These files contain no `##` headings, so a heading splitter would give the same result. If you want a heading split to practise on, add `content/cheatsheets/async.mdx`.)
2. Write ten questions a learner might ask, each answered by exactly one chunk. Write the expected chunk id next to each before you search. Include at least two with an exact identifier, such as `Promise.allSettled` or `AbortError`, and two phrased without any of the chunk's distinctive words.
3. Lexical only: index the chunks with MiniSearch, once with Hoist's `SEARCH_OPTIONS` and once with `combineWith: "OR"` and no stop words. Record the rank of the expected chunk for each question.
4. Hybrid: embed the chunks and questions with any embedding model you have access to, rank by cosine similarity, and fuse that list with the OR lexical list using the `fuse` sketch above. Record the rank again.
5. Fill in a table with columns for the question, the expected id, and its rank under Hoist's options, under OR, and under hybrid. Mark which method found each answer in the top 3.

Then write two sentences on where each method failed and why. If a question failed under all three, decide whether the chunk or the question is the problem. [Exercise 41](../07-practice/41-rag-answerer-over-the-handbook.md) builds a full answerer on top of this.

## Senior signals

- They read the real content before designing the chunker, and can say for each content type what one chunk is, why, and what its id will be after an author edits it.
- They ask "is the right chunk in the top 50?" before adding a re-ranker or changing the model, because retrieval fixes come before generation fixes.
- They put the entitlement filter inside every search path, including the lexical half and any answer cache, and can point to the test that proves a guest never receives Pro text.

---

Next: [Evaluating retrieval-augmented generation](05-evaluating-rag.md)
