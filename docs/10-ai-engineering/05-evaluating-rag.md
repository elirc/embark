# Evaluating retrieval-augmented generation

> **Reading time:** 22 minutes
> **Prerequisites:** [Retrieval-augmented generation](04-retrieval-augmented-generation.md), [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md)
> **Summary:** Measure retrieval and generation separately, with a labelled question set, recall and ranking metrics you can compute by hand, groundedness and citation checks, and a failure taxonomy.

A learner asks a retrieval-augmented tutor what `ReferenceError: total is not defined` means, and the answer is wrong. There are at least four different reasons that could happen. The search step never found the lesson that explains the error. The search step found it, but ranked it ninth, and only eight sources went into the prompt. The lesson reached the prompt, but the model answered from its general knowledge instead. Or the model read the lesson and then said something that contradicts it.

Each has a different fix: the index or the query, the ranking or the number of sources, or the prompt, the model and the context layout. If you only score the final answer, you see "wrong" and nothing else, and you end up changing the prompt for a problem that lives in the index.

So evaluate each stage on its own, with a labelled question set, retrieval metrics you can compute by hand, answer metrics, cheap programmatic checks, and a failure taxonomy precise enough that two engineers sort the same failure the same way.

Hoist has no retrieval-augmented feature today; `SPEC.md` asks only for an off-by-default extension point, `AssistantProvider` in `lib/workspace/assistant.ts`. But it has a real lexical search index built from all of its content, and a content validator that checks references. The retrieval numbers below were measured against the repository's `public/search-index.json` when this chapter was written. They will drift as content changes, which is part of the point.

## Two systems in one

A retrieval-augmented generation (RAG) feature is two systems connected in series. A **retriever** takes a question and returns a ranked list of source ids. A **generator**, the model plus its prompt, takes the question and the top few sources and writes an answer. The previous chapter, [Retrieval-augmented generation](04-retrieval-augmented-generation.md), builds that pipeline. This chapter measures it.

The two halves have different inputs, different failure modes and very different costs to test.

| | Retrieval quality | Answer quality |
|---|---|---|
| Question it answers | Did the right sources reach the prompt, near the top? | Given those sources, is the answer correct, supported and cited? |
| What you need to label | The relevant source ids for each question | What a good answer must say, and what it must not say |
| Deterministic? | Yes, for a lexical index; nearly, for a vector index with a fixed model | No; the same prompt can give different answers |
| Cost per run | No model calls for lexical search; one embedding per question for vector search | At least one model call per question, often two if a model grades it |
| Speed | 340 Hoist queries in under a second on a laptop | Minutes, rate-limited by the model API |
| Typical fixes | Chunking, indexed fields, stop words, fusion, re-ranking, k | Instructions, context order, refusal wording, model choice |

The two are linked by a hard limit. If the right source never reaches the prompt, the best generator can only refuse, guess, or answer from what it already knows. So measure retrieval first: it is cheaper, it is repeatable, and it sets the ceiling. It also stops you tuning the prompt to hide a retrieval problem, or adding a re-ranker when the model was given the right source and ignored it.

## A labelled question set

Every number in this chapter comes from one artifact: a list of questions, each with the source ids that should answer it. This is the RAG version of the **judgment list** that [Search systems](../08-system-design/18-search-systems.md) describes. It is slow to build and it is the most valuable thing your evaluation owns.

### Where the questions come from

Each source of questions has a bias. Mix them.

**Generated from the content.** Hoist's glossary is a natural gold set. Each of the 340 term files in `content/glossary/` has a `slug`, a `title` and a `lessons` list naming the lessons that teach it. A question about a term should retrieve `term:<slug>` and ideally those lessons, so a short script gives you 340 labelled questions. The catch is that they are easy. Using each title as the query, recall at 5 was 0.776 and the term came first for 323 of the 340. Learners rarely type the exact title of the page that answers them, so this slice flatters the retriever. Keep it as a cheap regression check, but never report it alone.

**Taken from real error messages.** Learners paste error messages. `lib/checker/explain-error.ts` matches about 50 error patterns, each accepting the V8, SpiderMonkey and JavaScriptCore wordings where they differ. That is a ready list of the strings learners see, such as `x is not defined` and `Can't find variable: x`. This is the hardest slice for a lexical index, as the worked example below shows.

**Written by people who teach the material.** Ask someone who did not write the lessons to write questions in a learner's voice, before looking at the content. A question written while reading the answer copies its words and becomes a lexical match by accident.

**Taken from real use, later.** Once a feature is live, the questions learners actually ask are the best source. They also carry personal data and learner code. Decide what you may keep before you collect any; [Privacy and data governance for AI features](14-privacy-and-data-governance-for-ai.md) covers that.

### Labelling the relevant ids

For each question, write down every source id that a good answer could rest on, and grade them. A simple scale is enough: 2 for a source that answers the question directly, 1 for one that helps, and anything unlabelled counts as 0.

Label against stable ids, not chunk positions. Hoist's search documents use `<type>:<id>`, such as `term:closure` and `lesson:functions/closures`, and the previous chapter adds the section file stem for chunks, such as `lesson:functions/closures/03-private-state`. Store labels at the most specific level you can and score at the level the retriever returns: if a label names a whole lesson, any section of it is a hit. Label against chunk numbers ("chunk 412") and every change to the chunker silently breaks the gold set.

Label the "nothing" case too: a question the content does not answer gets an empty relevant set and an expected behaviour of "refuse".

### Slices

A **slice** is a named subset of the question set that shares a property. Report every metric per slice as well as overall, because an overall average hides the slice that is broken. For Hoist, four slices cover most of the risk:

| Slice | Example | Why it is separate |
|---|---|---|
| Error messages | `TypeError: Cannot read properties of undefined` | Exact strings, mixed with code; lexical search must match them and embeddings often blur them |
| Concept questions | "Why does my counter keep its value between calls?" | Paraphrase; the learner does not know the term "closure" |
| Glossary titles | "Closure" | Easy; a fast regression check |
| Not in the content | "How do I open a WebSocket connection?" | Tests refusal, not retrieval |

Here are example questions with expected source ids taken from real content paths. The section ids follow the previous chapter's convention of track, lesson and section file stem.

| Slice | Question | Expected source ids (grade) | Where the content lives |
|---|---|---|---|
| Error message | "What does `ReferenceError: total is not defined` mean?" | `term:reference-error` (2), `lesson:first-steps/reading-errors/02-three-common-errors` (2), `lesson:modern-javascript/error-types` (1) | `content/glossary/reference-error.ts`, `content/tracks/first-steps/lessons/reading-errors/sections/02-three-common-errors.mdx` |
| Error message | "`TypeError: Cannot read properties of undefined (reading 'city')`" | `lesson:modern-javascript/optional-chaining-and-nullish/01-optional-chaining` (2), `lesson:debugging-and-testing/stack-traces/01-anatomy` (1) | `content/tracks/modern-javascript/lessons/optional-chaining-and-nullish/sections/01-optional-chaining.mdx` |
| Error message | "Maximum call stack size exceeded" | `term:stack-overflow` (2), `lesson:functions/recursion/03-the-call-stack` (1) | `content/glossary/stack-overflow.ts`, `content/tracks/functions/lessons/recursion/sections/03-the-call-stack.mdx` |
| Concept | "Why does my counter keep its value between calls?" | `term:closure` (2), `lesson:functions/closures/03-private-state` (2) | `content/glossary/closure.ts`, `content/tracks/functions/lessons/closures/sections/03-private-state.mdx` |
| Concept | "What is the difference between `Promise.all` and `Promise.allSettled`?" | `lesson:async/promise-combinators/02-allsettled-race-any` (2), `term:promise-all` (1), `term:promise-all-settled` (1) | `content/tracks/async/lessons/promise-combinators/sections/02-allsettled-race-any.mdx` |
| Concept | "Why does an error inside my `.then` chain disappear?" | `lesson:async/chaining-and-errors/07-finally-and-unhandled` (2), `term:unhandled-rejection` (2) | `content/tracks/async/lessons/chaining-and-errors/sections/07-finally-and-unhandled.mdx` |
| Concept | "How do I cancel a fetch that is no longer needed?" | `term:abort-controller` (2), `lesson:async/loading-retries-cancellation/03-stale-requests` (2) | `content/glossary/abort-controller.ts`, `content/tracks/async/lessons/loading-retries-cancellation/sections/03-stale-requests.mdx` |
| Not in content | "How do I open a WebSocket connection?" | none; expected: refuse | No content file mentions WebSockets |
| Not in content (near miss) | "How do I write a generic function in TypeScript?" | none; expected: refuse | TypeScript appears only in one Studio file (`content/studio/testing-refactoring.ts`), about validating data at runtime; generics are never taught |

The near-miss row matters. A question that shares words with the content but is not answered by it is where a model is most tempted to answer from general knowledge while citing a real source.

### Keep a held-out part

Once you start tuning k, the stop words or the prompt, you tune toward the questions you can see, and their numbers start to overstate how the system does on new ones. This is **overfitting** to the evaluation set.

Split before you tune anything: about 70% in a **development set** you look at freely, and 30% in a **held-out set** you run only before a release decision, split within each slice. If you check the held-out set after every change, it has become a development set; write a fresh one and fold the old one in.

## Retrieval metrics

Each metric below turns a ranked list and your labels into a number. [Search systems](../08-system-design/18-search-systems.md) works through them on palette queries. For RAG, set the cut-off **k** to the number of sources you actually put into the prompt: a relevant source at rank k + 1 might as well not exist.

### Recall at k and precision at k

**Recall at k** is the share of a question's relevant sources that appear in the top k results. It answers "did the material reach the model?" For RAG it is the most important retrieval number, because the model can ignore a weak source but cannot use a missing one.

**Precision at k** is the share of the top k results that are relevant. It answers "how much noise came along?" Low precision costs tokens and gives the model more material to be distracted by.

Here are five real queries run against Hoist's index with its own `SEARCH_OPTIONS`, labelled the glossary way: the term is relevant, and so is each lesson in the term's `lessons` list. The column shows where each relevant id landed.

| Query | Relevant ids | Ranks of relevant ids | Recall@5 | Precision@5 | Reciprocal rank |
|---|---|---|---|---|---|
| `what is a closure` | `term:closure`, `lesson:functions/closures` | 1, 3 | 2/2 = 1.0 | 2/5 = 0.4 | 1/1 = 1.0 |
| `function calls itself` | `term:recursion`, `lesson:functions/recursion` | 6, 2 | 1/2 = 0.5 | 1/5 = 0.2 | 1/2 = 0.5 |
| `promise all` | `term:promise-all`, `lesson:async/promise-combinators` | 3, 8 | 1/2 = 0.5 | 1/5 = 0.2 | 1/3 ≈ 0.333 |
| `stack trace` | `term:stack-trace`, `lesson:debugging-and-testing/stack-traces` | 1, 4 | 2/2 = 1.0 | 2/5 = 0.4 | 1/1 = 1.0 |
| `x is not defined` | `term:reference-error`, `lesson:first-steps/reading-errors`, `lesson:modern-javascript/error-types` | none in the top 5 | 0/3 = 0 | 0/5 = 0 | 0 |

Mean recall at 5 is (1.0 + 0.5 + 0.5 + 1.0 + 0) / 5 = 3.0 / 5 = 0.6. Mean precision at 5 is (0.4 + 0.2 + 0.2 + 0.4 + 0) / 5 = 1.2 / 5 = 0.24.

Precision at 5 can never reach 1.0 here, because no question has more than three relevant ids. Track it for change over time, not as a grade.

### Mean reciprocal rank

**Reciprocal rank** is 1 divided by the position of the first relevant result, or 0 when there is none in the list you consider. **Mean reciprocal rank (MRR)** is its average over questions. It answers "how far down is the first useful source?", which matters because models tend to use material near the start of the context more reliably than material in the middle.

From the table: (1.0 + 0.5 + 0.333 + 1.0 + 0) / 5 = 2.833 / 5 ≈ 0.567.

The numbers already point at causes. `promise all` ranks `term:promise` first because `all` is in `STOP_WORDS` in `lib/search/options.ts`, so the query is just "promise" and the promise terms score within a few points of each other. `x is not defined` fails because `x` is one character, and `is` and `not` are stop words, so the only word searched is "defined", with prefix and typo matching. The top five results are Studio items that happen to contain that word or a near spelling of it. Both are retrieval failures that no prompt change could fix.

### nDCG

Recall and MRR treat every relevant source as equally good. **Normalised discounted cumulative gain (nDCG)** uses the grades. Each result in the top k contributes its grade divided by log₂(rank + 1), so rank 1 counts in full, rank 2 counts 0.631, rank 3 counts 0.5, rank 4 counts 0.431 and rank 5 counts 0.387. The sum is the **discounted cumulative gain (DCG)**. Divide it by the DCG of the best possible order, the **ideal DCG**, and you get a number from 0 to 1.

Grade the term 2 and its lessons 1, and take `stack trace` at k = 5:

- Actual: the term at rank 1 gives 2 × 1 = 2. The lesson at rank 4 gives 1 × 0.431 = 0.431. DCG = 2.431.
- Ideal: the term at rank 1 gives 2, the lesson at rank 2 gives 1 × 0.631 = 0.631. Ideal DCG = 2.631.
- nDCG@5 = 2.431 / 2.631 ≈ 0.924.

Now `function calls itself`:

- Actual: the lesson at rank 2 gives 1 × 0.631 = 0.631. The term is at rank 6, outside k, so it adds nothing. DCG = 0.631.
- Ideal DCG is the same 2.631 as before.
- nDCG@5 = 0.631 / 2.631 ≈ 0.240.

Both have recall at 5 of at least 0.5, but nDCG separates them sharply, because one is missing its more useful source. Some libraries use 2^grade − 1 as the gain instead. Either is fine; write down which one next to the baseline.

### Which metric to watch

| Metric | Use it to ask | Watch out for |
|---|---|---|
| Recall@k | Did the needed sources reach the model? | Rewards stuffing more sources in; read with precision |
| Precision@k | How much noise did we add? | Capped low when labels are sparse |
| MRR | Is the first good source near the top? | Ignores everything after the first hit |
| nDCG@k | Is the best material ranked above the merely useful? | Needs graded labels; the gain formula must be fixed |

For a tutor, recall at k is the headline and MRR the second number; nDCG earns its place once you are tuning ranking with graded labels.

## Answer metrics

Answer metrics compare the answer with the question, the sources the model was given, and the expected behaviour you labelled. Score twenty answers by hand first; that is how you learn what the failures look like. Automating the scoring, with programmatic graders or a model acting as a judge, is the subject of [Evals](08-evals.md); the definitions here are what those graders must implement.

### Groundedness

**Groundedness**, also called **faithfulness**, is the share of claims in the answer that are supported by the sources the model was given. It is not the same as correctness. An answer can be correct and ungrounded, if the model knew the fact already, and grounded but wrong, if the source itself is wrong or out of date.

To score it, split the answer into **claims**: single statements that could each be true or false. Mark each one as supported by a supplied source, not supported by any, or contradicted by one. Suppose a tutor answers the `.then` chain question with four claims:

1. A rejected promise with no `.catch` becomes an unhandled rejection. Supported by `term:unhandled-rejection`.
2. Adding `.catch` at the end of the chain handles errors from every earlier step. Supported by `lesson:async/chaining-and-errors/04-when-things-fail`.
3. `.finally` runs whether the promise was fulfilled or rejected. Supported by `lesson:async/chaining-and-errors/07-finally-and-unhandled`.
4. Browsers always print unhandled rejections in red at the top of the console. Not in any source.

Groundedness is 3/4 = 0.75. Claim 4 may or may not be true in a given browser; the problem is that nothing supplied backs it, and the learner cannot tell which sentences are backed.

### Answer relevance

**Answer relevance** asks whether the answer addresses the question asked. A grounded answer about `Promise.race` is useless to a learner who asked about `Promise.allSettled`. Score 2 if it answers the question, 1 for part of it, 0 if it misses.

### Citation correctness

A citation can fail in two directions, so measure both.

- **Citation precision**: of the citations in the answer, how many point at a source that supports the claim they are attached to.
- **Citation recall**: of the claims that need a citation, how many have a supporting one.

If claims 1 to 3 above cite the right ids and claim 4 cites `term:unhandled-rejection`, citation precision is 3/4. The fourth citation is real and was supplied, but does not say what the claim says. That is the most misleading error, because the learner who clicks through sees a real page on the right topic.

### Correct refusal

On the "not in the content" slice the right answer is a refusal, in the wording the prompt specifies. On the other slices a refusal is a failure. You need both rates, because either one alone can be gamed by a system that always refuses or never does.

| | Sources answer the question | Sources do not answer it |
|---|---|---|
| System answers | Correct if grounded | **False answer**: the worst case for a learning product |
| System refuses | **False refusal**: annoying, safe | Correct refusal |

Report the false answer rate on the not-in-content slice, and the false refusal rate on the answerable slices. A change that lowers one usually raises the other, and the right balance is a product decision. For Hoist, a false answer teaches something wrong under the course's name, so I would accept more false refusals to get fewer false answers. [Designing products around uncertainty](15-designing-products-around-uncertainty.md) covers what the interface should show when the system refuses.

## Programmatic checks first

Before any person or model judges an answer, run the checks a program can do exactly. They are free and they never disagree with themselves.

Hoist already does this for authored content. Step 3 of `scripts/validate-content.ts` calls `checkReferences` in `lib/content/references.ts`, which fails the build when a slug, a prerequisite, a glossary term or an internal link does not resolve. `internalRouteResolver` in the same file decides whether a link such as `/reference/variable` points at a page that exists. A citation is a link written by a model instead of an author, so the same idea applies, with extra rules.

1. **Every cited id exists.** Look it up in the index, or map it to a route and ask a resolver like `internalRouteResolver`. An id that does not exist is a **fabricated citation**.
2. **Every cited id was supplied.** The previous chapter's `checkCitations` sketch compares cited ids with the ids put into the prompt. A real id that was not supplied this time means the model took it from somewhere other than the sources supplied for this answer, such as an earlier turn or a guess at the id pattern.
3. **Every quotation appears in its source.** If the answer quotes text and attributes it to a source, the quoted text, after normalising whitespace and quote marks, must be a substring of that source.
4. **A refusal uses the agreed wording.** If the prompt specifies a refusal sentence, detecting a refusal becomes a string match rather than a judgment.

Keep the checks separate rather than folding them into one "valid" flag, because each failing check maps to a different failure type in the taxonomy below.

*Illustrative sketch, not code from the repository. `hrefOf` maps an id such as `term:closure` to `/reference/closure`; `routeExists` is what `internalRouteResolver(content)` returns.*

```ts
type CitationProblem =
  | { kind: "fabricated"; id: string }
  | { kind: "not-supplied"; id: string }
  | { kind: "quote-not-found"; id: string; quote: string };

const normalise = (s: string) =>
  s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").toLowerCase();

export function citationProblems(
  citations: { id: string; quote?: string }[],
  supplied: ReadonlyMap<string, string>, // id -> the source text put in the prompt
  routeExists: (href: string) => boolean,
  hrefOf: (id: string) => string | null,
): CitationProblem[] {
  const problems: CitationProblem[] = [];
  for (const { id, quote } of citations) {
    const href = hrefOf(id);
    if (!href || !routeExists(href)) {
      problems.push({ kind: "fabricated", id });
      continue;
    }
    const text = supplied.get(id);
    if (text === undefined) {
      problems.push({ kind: "not-supplied", id });
      continue;
    }
    if (quote && !normalise(text).includes(normalise(quote))) {
      problems.push({ kind: "quote-not-found", id, quote });
    }
  }
  return problems;
}
```

Asking for citations as structured fields makes the parse trivial; [Structured outputs and tool use](03-structured-outputs-and-tool-use.md) shows how. These checks prove a citation is real and was given, not that the source supports the claim. That still needs a person or a judge.

## A failure taxonomy

When an answer fails, sort it into exactly one bin. A **failure taxonomy** is the agreed list of bins, with a rule for telling them apart. It turns "the tutor is bad at async questions" into "most async failures are missed retrievals", which tells you what to work on.

| Failure | What happened | How you tell | Where the fix usually lives |
|---|---|---|---|
| Missed retrieval | No relevant source in the candidate list at all | No gold id in the top 50, and the gold text is in the current index | Query processing, indexed fields, chunking, adding vector search |
| Wrong chunk | A related but wrong source took the slot | Gold id is in the top 50 but below k; something near it ranked higher | Ranking, fusion, re-ranking, k |
| Stale index | The index holds an old version, or lacks a new page | Gold text is missing from the index, or differs from the current content | Rebuild triggers, content hashes, cache rules |
| Context ignored | The answer does not rest on what it was given | Gold id was supplied and claims are unsupported; or, on the not-in-content slice, it answered instead of refusing | Instructions, context order, refusal wording, model |
| Context contradicted | The answer states the opposite of a supplied source | Gold id was supplied; at least one claim is marked "contradicted" | Context layout, conflicting sources, model |
| Fabricated citation | A cited id does not exist, or was not supplied | Programmatic check 1 or 2 fails | Prompt, structured output, show-nothing policy |

Apply the rules in a fixed order, so two people get the same answer:

1. Run the programmatic checks. Any fabricated or not-supplied citation goes in that bin.
2. Was any gold id in the sources supplied to the model? If yes, or if the question has no gold ids, go to step 4.
3. Is any gold id in the retriever's top 50? If yes, it is a wrong chunk. If no, check whether the gold text is in the index at its current version: if not, it is a stale index; if it is, it is a missed retrieval.
4. Score the claims against the supplied sources. Any contradicted claim makes it context contradicted. Otherwise, unsupported claims or an answer where a refusal was expected make it context ignored.

Steps 2 and 3 need a trace of each request: the query, the ranked candidates and the ids supplied. [Observability and tracing for model-backed features](09-observability-for-model-features.md) covers what to record.

Hoist has a concrete stale-index case. `scripts/build-search-index.ts` runs in `predev` and `prebuild` (`package.json`), so if an author edits a glossary term while `next dev` is running, the index keeps the old definition until `npm run dev` is started again (which reruns `predev`) or someone runs `npm run build:search`. In production the service worker serves `/search-index.json` stale-while-revalidate (the `swr` strategy in `lib/offline/caching.ts`), so the first search after a deploy can use the previous index. Store a content hash with each chunk, as the previous chapter suggests, and the stale-index test becomes a hash comparison.

## Ablations

An **ablation** is an experiment that removes or replaces one part of a system to see how much that part contributes. For RAG, three ablations tell you where the ceiling is. Run each on the same questions, with the same answer metrics.

| Run | What the model gets | What it tells you |
|---|---|---|
| No retrieval | The question only | What the model already knows; the floor |
| Retrieval as built | The question and the top k retrieved sources | The real system |
| Gold context | The question and the labelled relevant sources | The best this generator can do with perfect retrieval |
| Retrieval only | No model; show the top k sources as links | Whether generation adds anything over search |

Suppose, as a hypothetical example, correct and grounded answers come out at 40% with no retrieval, 66% as built and 86% with gold context. Read the gaps, not the numbers:

- **Gold minus as built = 20 points.** Retrieval headroom: what perfect retrieval would add with no prompt or model change. Work on retrieval first.
- **100 minus gold = 14 points.** The generator's own limit. No retrieval change can fix it.
- **As built minus no retrieval = 26 points.** What retrieval is worth. Near zero would mean the model already knows the material or the retriever returns noise.

The retrieval-only run answers a product question. If the top three sources contain the answer about as often as the tutor answers correctly, the model adds cost and risk for little gain, and better search links might be the right feature. [Choosing between prompting, retrieval and fine-tuning](11-prompting-retrieval-or-fine-tuning.md) goes further. One caution: in the gold-context run your labels are part of the system under test, so read its failures before trusting its ceiling.

## Regression on every index rebuild

In Hoist the index changes whenever content does. A new lesson can push an old one down, a renamed section file can change an id, and a stop-word edit changes every query at once. So run the retrieval evaluation on every rebuild, against a stored baseline. The natural place is next to `scripts/build-search-index.ts`, which already runs before every dev and build run. The check would:

1. **Check the labels still resolve.** An expected id missing from the new index means the content moved: **label rot**, not a retrieval regression. Report it separately, the way step 3 of the validator reports a broken link.
2. **Compute recall at k and MRR per slice**, on the development set.
3. **Compare with the baseline** stored in the repository, and fail when a slice drops by more than its noise allows.
4. **Print the questions that changed rank**, so the person who caused the change sees exactly what they moved.

The build script already sets the policy: its header says content errors do not stop the index, because "a partial index is better than a broken dev server." Follow it: warn in `predev`, fail in CI. `npm run ci` runs lint, type checks, unit tests and `validate:content`, but not the index build, so the CI gate belongs in a unit test that builds the index from content, as [Search systems](../08-system-design/18-search-systems.md) proposes. [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md) covers where gates like this sit.

### How big a drop is real?

A threshold that fails on noise trains people to ignore it, exactly like a flaky test. Size it with arithmetic. Treat each question as a hit or a miss at k, and use the standard error of a proportion, √(p × (1 − p) / n), where p is the hit rate and n the number of questions.

- With 20 questions and p = 0.6: √(0.6 × 0.4 / 20) = √0.012 ≈ 0.110. A 95% interval is about ±1.96 × 0.110 ≈ ±0.21. A change from 0.60 to 0.70 is noise.
- With 200 questions and p = 0.6: √(0.24 / 200) = √0.0012 ≈ 0.035, so about ±0.07.
- With all 340 glossary questions: √(0.24 / 340) ≈ 0.027, so about ±0.05.

This is less bleak than it looks. A lexical index is deterministic, so the noise is in which questions you wrote, not in the run. And when two index versions run on the same questions, look at which questions changed: three worse and none better is a real signal even inside the interval. [Evals](08-evals.md) treats paired comparisons properly.

### What it costs

Retrieval evaluation over a lexical index costs no model calls. The glossary run in this chapter, 340 queries including reading the term files, took about 0.65 seconds on a laptop.

Answer evaluation is different. The previous chapter budgets about 5,700 tokens per tutor question (instructions, question and code, 3,000 tokens of sources, and room for the answer). For a 150-question answer set:

- Generation: 150 × 5,700 = 855,000 tokens per run.
- A model judge that reads the question, the sources and the answer adds roughly the same again: about 1.7 million tokens per full run.
- Five runs a day during active prompt work is about 8.5 million tokens a day.

Those are estimates; check them against your vendor's token counter before relying on them.

### What I would choose for Hoist

Run the retrieval regression on every index rebuild: the 340 generated glossary questions plus about 120 hand-written ones (60 error messages, 40 concept questions, 20 not-in-content questions), warning in `predev` and failing in CI. Run the answer evaluation only when the prompt, the model, k or the retrieval configuration changes, and once a night on the main branch.

Why: the retrieval check is free, deterministic and fast, and most content changes affect retrieval, not generation. The answer check costs tokens and minutes, and a content edit rarely changes how the model uses the right source. The 120 hand-written questions at about 3 minutes each, labels included, are 120 × 3 = 360 minutes, about six hours, and they pay off longest.

What it gives up: an edit that changes a lesson's meaning without changing what is retrieved waits for the nightly run. When to revisit: once real learner questions exist, replace the glossary slice with a sample of them, under the privacy rules you agreed. The [AI eval plan template](../templates/ai-eval-plan.md) is a place to write this decision down, and [Model operations for app teams](19-model-operations-for-app-teams.md) covers running the answer evaluation when the model itself changes.

## Key takeaways

- A RAG answer can fail in retrieval, in ranking or in generation, and each has a different fix; score each stage on its own, and measure retrieval first because it is cheap, repeatable and caps everything after it.
- Build a labelled question set with stable source ids, graded relevance, slices (error messages, concepts, easy titles, not in the content) and a held-out part you rarely look at.
- Recall at k, with k equal to the number of sources you pass, is the headline retrieval number; MRR and nDCG show whether the best source is near the top, and all of them can be computed by hand.
- Answer quality is groundedness, relevance, citation precision and recall, and the false-answer and false-refusal rates; run exact programmatic checks on citations and quotes before any judge.
- Sort every failure into one bin of an agreed taxonomy with a fixed decision order, use ablations to find where the ceiling is, and rerun retrieval metrics with a noise-aware threshold on every index rebuild.

## Try it

Label twenty questions against Hoist content and compute recall at 5 and MRR for the lexical index, in under an hour.

1. Write twenty questions in a learner's voice, without looking at the content first: eight error messages (take the wording from the patterns in `lib/checker/explain-error.ts`), eight concept questions phrased without the term's name, and four that the content does not answer.
2. For each answerable question, find and write down the relevant ids in the index's format (`term:<slug>`, `lesson:<track>/<lesson>`, `challenge:<id>`), graded 2 or 1. Check each id against `content/glossary/` and `content/tracks/`.
3. Run `npm run build:search` if `public/search-index.json` is missing. In a scratch script outside the repository, load it with `MiniSearch.loadJSON` and the options from `lib/search/options.ts` (copy them if your script cannot import TypeScript), and record the top ten ids for each question.
4. Compute recall at 5, precision at 5 and reciprocal rank for each question, and the means per slice. Do at least three by hand before you let the script do the rest.
5. Run the questions a second time with `combineWith: "OR"` and an empty stop-word list. Stop words were also dropped when the index was built, so this changes only the query side. Record which questions changed and in which direction.

Write three sentences: which slice is weakest, which failure bin most of its misses fall into, and what you would change first. [Exercise 41](../07-practice/41-rag-answerer-over-the-handbook.md) builds an answerer on which you can measure the answer metrics too.

## Senior signals

- When a RAG answer is wrong, they ask "was the right source supplied?" before touching the prompt, and they can show the trace that answers it.
- They keep a labelled question set with slices and a held-out part in the repository, report metrics per slice with the size of the noise, and refuse to celebrate a gain smaller than the interval.
- They run cheap, exact checks (ids exist, ids were supplied, quotes match, labels still resolve) on every change, and save model-graded evaluation for the questions those checks cannot answer.

---

Next: [Building agents](06-building-agents.md)
