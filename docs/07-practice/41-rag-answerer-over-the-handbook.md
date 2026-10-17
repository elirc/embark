# Exercise 41: Build and evaluate a RAG answerer over this handbook

> **Level:** 5 AI
> **Time:** 10 to 15 hours
> **Draws on:** [Exercise 16: Design search and recommendations over 18,000 practice variants](16-design-search-and-recommendations.md), [Exercise 37: Validate structured model output, with retries](37-validate-structured-model-output.md), [Exercise 38: Write an eval suite for error explanations](38-eval-suite-for-error-explanations.md), [Data at scale](../08-system-design/03-data-at-scale.md), [Retrieval-augmented generation](../10-ai-engineering/04-retrieval-augmented-generation.md), [Evaluating retrieval-augmented generation](../10-ai-engineering/05-evaluating-rag.md)
> **Summary:** Answer engineers' questions from this handbook with retrieval plus generation, cite the chapter and section for every claim, refuse when the handbook is silent, and measure retrieval and answer quality separately.

## Goal

Build a small question-answering tool over the Markdown files in `docs/`. It finds the sections that bear on a question and asks a model to answer from those sections alone. Every claim cites a file path and a `##` heading that exist. When the handbook does not answer the question, the tool says so. At the end you have an eval set of at least 50 questions written before you built anything, retrieval scores for several retrievers, graded answers, and a failure analysis that names the next fix.

The argument you are testing: **retrieval-augmented generation** (RAG) is two systems in a row. A retriever finds relevant passages; a generator, the model, answers using only those passages. Most bad answers start in the first system, because the model cannot cite a section it was never shown. So you measure retrieval on its own, with numbers, before you judge a single answer.

## Background

### The corpus

Every chapter has the same shape: a title, a header blockquote, `##` sections, then "Key takeaways", "Try it" and "Senior signals". Authors put one idea in each `##` section, which makes those sections natural **chunks**: the units of text you index, retrieve and cite.

A count taken on 16 October 2026, while this expansion was still being written, splitting each file at `##` lines outside code blocks:

| Measure | Value |
|---|---|
| Markdown files under `docs/` | 190 |
| Chapters (files with "## Key takeaways") | 140 |
| Size | about 4.8 MB, about 778,500 words |
| Chunks at `##` (190 file preambles + 2,182 sections) | 2,372 |
| Words per chunk | mean 328, median 242, 90th percentile 679, largest 2,329 |
| Sections over 800 words | 133, mostly "## Steps" in exercises |
| `##` lines inside code blocks (not headings) | 25 |

The handbook keeps growing, so count again and copy `docs/` into your scratch project as a dated snapshot. Every metric refers to that snapshot; otherwise two runs measure two different corpora.

### The retriever Hoist already has

Hoist's search palette (`SPEC.md`, section 5.14) is **lexical**: it matches query words against document words. It uses MiniSearch 7.2.0 with the options in `lib/search/options.ts`, explained in `DECISIONS.md` under "Search". Three fields are indexed, with `title` boosted 4 times and `keywords` 2 times. Prefix matching is on. Fuzzy matching, which forgives a typo, applies only to terms longer than four characters, allowing an edit distance of up to 0.2 times the term's length, so "let" does not match "net". `combineWith: "AND"` makes every query word required. `processSearchTerm` lower-cases terms and drops one-character tokens and the words in `STOP_WORDS`, which include "how", "when", "not" and "what".

That configuration was tuned for short palette queries, which makes it a strong first retriever and a fair baseline to beat. But a twelve-word question rarely has every word in one section, so `AND` may return nothing, and dropping "not" turns "when not to cache" into "cache". Measure these settings rather than argue about them.

[AI case 5](../11-ai-system-design/05-handbook-support-assistant.md) designs a production assistant over this handbook; this exercise builds the smallest version and puts a number on each choice.

## Constraints

- **A scratch project**: TypeScript in strict mode, Vitest, `minisearch@7.2.0`, and Zod 4 for parsing replies. Not the Hoist repository.
- **The eval set comes first**: at least 50 questions with gold chapter and section, written before any retrieval code. At least 10 have no answer in the handbook, and at least 10 need two chapters.
- **The generator sits behind your own `ModelClient`**, the interface from [Exercise 37](37-validate-structured-model-output.md). Tests use a scripted fake and never touch the network.
- **Citations are checked by code**: each cited path exists in the snapshot, and each cited heading is a real `##` heading in that file, outside code blocks.
- **"Not covered in the handbook" is a correct answer** when it is true, and it is scored as one.
- **Real model runs** live in a separate script, read the key from an uncommitted environment variable, and stop at a spend cap written at the top of your README.
- Describe embedding models and vector stores by what they do. Look prices up on the day; do not write them into your report.

## Steps

1. **Write the eval set before you build.** Read ten chapters you have not studied closely, then write questions in an engineer's words, not the chapter's. Store them in `eval/questions.jsonl`, one per line:

   ```json
   {"id":"q17","question":"Should an offline queue retry a request that got a 400?","gold":[{"path":"04-systems/05-offline-and-resilience.md","heading":"<exact ## text>"}],"slice":"paraphrase"}
   ```

   Use slices so averages do not hide weak spots: `keyword` (uses the handbook's term), `paraphrase` (describes the idea without it), `two-chapter` (gold in two files), `not-covered` (empty gold) and `hoist-specific` (a path, function or decision in Hoist). Judge relevance by hand, before any system ranks anything, as in [Exercise 16](16-design-search-and-recommendations.md). Ask someone to answer five questions from the docs with `grep`; where their section differs from your gold, decide and write the rule down. Make not-covered questions plausible ("Should Hoist move its styles to a CSS-in-JS library?"), and search to confirm each is absent.

2. **Chunk two ways and measure both.** **Heading chunks**: split at `##` outside code fences, use the id `path#heading`, and prepend the chapter title and heading ("Caching layers and invalidation › Key takeaways"). Without the title, 140 sections called "Key takeaways" look identical. Reuse the fence rule from `markdownHeadings` in `lib/search/build.ts`, which flips an `inFence` flag on every fence line. **Fixed windows**: about 230 words with 40 words of overlap, ignoring headings, each tagged with the heading it starts under so it can still be cited.

   *Illustrative sketch, not code from the repository.*

   ```ts
   export interface Chunk { id: string; path: string; heading: string; text: string }

   export function headingChunks(path: string, markdown: string): Chunk[] {
     const lines = markdown.split(/\r?\n/);
     const title = (lines.find((l) => l.startsWith("# ")) ?? path).replace(/^# /, "");
     const chunks: Chunk[] = [];
     let heading = "(preamble)";
     let body: string[] = [];
     let inFence = false;
     const flush = () => {
       const text = body.join("\n").trim();
       if (text) chunks.push({ id: `${path}#${heading}`, path, heading, text: `${title} › ${heading}\n${text}` });
     };
     for (const line of lines) {
       if (/^\s*```/.test(line)) inFence = !inFence;
       if (!inFence && line.startsWith("## ")) { flush(); heading = line.slice(3).trim(); body = []; }
       else body.push(line);
     }
     flush();
     return chunks;
   }
   ```

   Report, for each scheme, the chunk count, words per chunk (mean, median, 90th percentile, maximum) and how many gold sections are split across chunks. Then estimate what reaches the model:

   ```text
   Heading chunks (measured):   2,372; mean 328 words, 90th percentile 679
   Fixed windows:               778,500 / 230 ≈ 3,385 without overlap; 778,500 / 190 ≈ 4,100 with it
   Tokens per word:             about 1.3 (assumption; count with your vendor's counter)
   Mean heading chunk:          328 × 1.3 ≈ 430 tokens; 90th percentile ≈ 880
   Prompt with k = 5:           5 × 430 + 900 instructions + 50 question ≈ 3,100 input tokens
   Five large chunks:           5 × 880 + 950 ≈ 5,350 input tokens
   One eval run:                50 × 3,100 = 155,000 input; 50 × 400 = 20,000 output
   Three runs for noise:        465,000 input; 60,000 output
   Embedding the corpus once:   778,500 × 1.3 ≈ 1.0 million tokens
   ```

   The 133 sections over 800 words are the weakness of heading chunks: five of them make a prompt of more than 5,000 tokens, most of it off the point. Split any section over 800 words at a blank line outside code blocks and tables, give each part its own document id (`path#heading#2`), because MiniSearch rejects a duplicate id, keep the same `path` and `heading` on every part for citing and scoring, and measure again.

3. **Build retrievers and score them.** First, lexical: MiniSearch with Hoist's options copied unchanged, the title-and-heading line in `title`, the heading in `keywords`, the body in `text`. Second, if you have access to one, an **embedding retriever**. An embedding model turns text into a vector, a list of numbers, so that similar meanings get nearby vectors; rank chunks by cosine similarity to the question's vector. At 2,372 chunks a plain loop is fast enough, so you need no vector store. Third, a **hybrid** that merges both ranked lists by reciprocal rank fusion, as in [Retrieval-augmented generation](../10-ai-engineering/04-retrieval-augmented-generation.md#hybrid-search-and-fusion).

   Score answerable questions with two metrics:

   - **Recall at k**: the share of a question's gold sections found in the top k, averaged over questions. A two-chapter question with one gold section in the top 5 scores 0.5. It asks "did the material reach the model?"
   - **Mean reciprocal rank** (MRR): the average of 1 divided by the rank of the first gold section, or 0 when none is in the top 10. First hits at ranks 1, 4 and "not found" give (1 + 0.25 + 0) / 3 ≈ 0.42. It asks "how near the top is the first useful section?"

   Compute three questions by hand before you trust your script. Score fixed windows and split parts by mapping each one to its heading, and count each section once, at its best rank. Fill a table like this, per slice:

   | Retriever | Chunks | Recall@5 | Recall@10 | MRR | Both found (two-chapter) | Zero results |
   |---|---|---|---|---|---|---|
   | Lexical, Hoist options unchanged | Heading | | | | | |
   | Lexical, `OR` and no stop words | Heading | | | | | |
   | Lexical, Hoist options unchanged | Fixed window | | | | | |
   | Embedding | Heading | | | | | |
   | Hybrid | Heading | | | | | |

   Plot recall at 1, 3, 5, 8 and 10, and choose the smallest k after which recall stops rising.

   A starting position to confirm or overturn: for Hoist, ship heading chunks with long sections split, the lexical retriever and a refusal rule, and add embeddings only if paraphrase recall at 5 trails keyword recall by more than 0.15. Embeddings add a second index to keep fresh, a model dependency at build time and a call per question. A word index over 2,372 chunks answers in milliseconds, and its misses are easy to explain from the query terms.

4. **Generate answers.** Put the top k chunks in the prompt, each labelled with its path and heading. Instruct the model to answer only from them, to cite a path and heading for every claim, and to return status `not_covered` when the chunks do not answer the question. Ask for structured output, a status plus sentences with their citations, parse it with Zod, and reuse Exercise 37's retry policy for malformed replies.

   On the Claude API there is another route: send each chunk as a `document` content block with `citations: {enabled: true}`, on every document block or none. Cited text comes back with a `citations` array whose entries carry `cited_text`, `document_index`, `document_title` and, for plain text, a character location. It cannot be combined with structured output through `output_config.format`; that request returns a 400. If you try it, run it as a separate variant and compare citation validity.

   Write the fake model first. Script a good answer, a citation to a missing file, a citation to a real heading that was not retrieved, a sentence with no citation, a wrong `not_covered`, and a confident answer to a not-covered question.

5. **Grade the answers**, cheapest layer first.

   - **Citation validity, by code.** The path exists, the heading is a `##` heading in that file outside code fences, and the chunk was retrieved for this question. A real heading the model was not shown means it answered from memory. Report the share of valid citations and of sentences with at least one.
   - **Faithfulness, by a person.** A **faithful** answer makes no claim its cited chunks do not support. On at least 20 answered questions, rate each sentence supported, partial or unsupported. If a colleague rates 10 of them too, report how often you agree.
   - **Refusal, by code.** Count correct refusals on not-covered questions and false refusals on answerable ones. Report both: a system that refuses everything scores perfectly on the first.

   If you did [Exercise 39](39-model-as-judge-agreement.md), you may add a model judge for faithfulness, with its measured agreement with your ratings beside its score. Run the eval three times and report the spread, as in [Exercise 38](38-eval-suite-for-error-explanations.md).

6. **Analyse failures.** Take 15 wrong answers, at least 3 of them failed refusals, and give each one cause. Read the retrieval log before the answer. A not-covered question has no gold section, so a failed refusal is a generation error, unless a retrieved chunk does answer it; then the handbook covers it and your gold label needs fixing.

   | Cause | Test | What fixes it |
   |---|---|---|
   | Retrieval miss | No gold section in the top k | Chunking, query terms, retriever, k |
   | Wrong chunk ranked first | Gold in the top k, but the answer leans on a higher, wrong chunk | Ranking, fusion weights, chunk titles |
   | Generation error | Gold retrieved, answer still wrong, unfaithful or wrongly refused | Instructions, output schema, model |

   If retrieval misses dominate, no prompt change can help, and your next week belongs in steps 2 and 3. [Evaluating retrieval-augmented generation](../10-ai-engineering/05-evaluating-rag.md#a-failure-taxonomy) has a finer taxonomy if three bins are not enough.

7. **Write the index update story**, and implement it for one file. When a chapter changes, re-chunk it, hash each chunk's text, and compare with the previous ids and hashes to find added, changed and removed chunks. Update the lexical index in place (MiniSearch 7.2.0 has `discard`, `replace` and `vacuum`), or time a full rebuild and show it is cheap enough to run every time. Embed only new hashes: an edit touching 15 sections is about 15 × 430 ≈ 6,500 tokens, against about a million for the corpus. Then check that every gold path and heading still exists, so a renamed heading fails loudly instead of turning a correct answer into a miss. Say what happens to an old answer whose cited heading is gone.

## Acceptance criteria

- [ ] `eval/questions.jsonl` has at least 50 questions with gold paths and headings, committed before the first retrieval code, including at least 10 not-covered and 10 two-chapter questions.
- [ ] A script checks every gold path and heading against the snapshot.
- [ ] Chunk counts and size distributions are reported for both schemes, with the estimate's arithmetic shown.
- [ ] Recall at 5, recall at 10 and MRR are reported per slice for Hoist's unchanged lexical options and at least two other configurations, with three cases checked by hand.
- [ ] The generator is behind `ModelClient`, and fake-model tests cover every bad reply listed in step 4.
- [ ] Citation validity is computed by code for every answer, and no sentence with an invalid citation is shown as supported.
- [ ] Faithfulness is rated by a person on at least 20 answers, and both correct and false refusals are reported.
- [ ] Fifteen wrong answers are classified, with counts per cause and the next fix named.
- [ ] The update path for one changed chapter runs, and the README explains how gold labels and old citations stay honest.

## Stretch goals

- **Query rewriting.** Ask a model to add the handbook's terms to a question before retrieval. Measure `paraphrase` recall with and without it, and the added latency.
- **A retrieval gate.** Refuse without calling the model when the best score is below a threshold. Tune it on half your not-covered questions and report on the other half.
- **A held-out set.** Have a colleague write 20 questions you see only at the end, and report how far your scores drop.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Eval set quality | Fewer than 50 questions, or written after building | 50 questions with gold sections and the required slices | Engineers' wording, gold checked by a script and a second person, disputed-label rules written down |
| Retrieval measurement | Answers judged, retrieval not measured | Recall at k and MRR for three configurations | Per-slice tables, k chosen from a curve, Hoist's baseline beaten or kept with a measured reason |
| Citation discipline | Citations not checked | Paths and headings validated by code | Citations limited to retrieved chunks, invalid ones never shown, validity tracked across runs |
| Refusal behaviour | Not-covered questions not scored | Correct refusals counted | Correct and false refusals reported, failed refusals analysed, any threshold tuned on held-out questions |
| Failure analysis | "The model got it wrong" | 15 failures in the three causes | Counts lead to a named change, and a re-run shows whether it helped |

## Reflection questions

1. Which slice had the lowest recall, and was the cause vocabulary, chunking or Hoist's stop words?
2. Did the hybrid beat the lexical retriever by more than the spread between your three runs? If not, would you keep embeddings, and why?
3. For a team of 40 engineers asking a few questions a day, does the starting position in step 3 hold? Defend or change its 0.15 threshold with your numbers.
4. Which question would you rewrite now, and what did writing the set before building teach you?

Back to the [practice set](README.md). Next in Level 5: [Exercise 42: Design and red-team a prompt-injection defence for a tool-using agent](42-red-team-a-prompt-injection-defence.md). Back to the [Hoist engineering handbook](../README.md).
