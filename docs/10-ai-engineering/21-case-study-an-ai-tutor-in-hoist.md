# Case study: an AI tutor inside Hoist, end to end

> **Reading time:** 26 minutes
> **Prerequisites:** [Retrieval-augmented generation](04-retrieval-augmented-generation.md), [Evals: testing components that do not give the same answer twice](08-evals.md), [Safety and security of model-backed features](13-safety-and-security-of-model-features.md), [Privacy and data governance for AI features](14-privacy-and-data-governance-for-ai.md), [Designing products around uncertainty](15-designing-products-around-uncertainty.md), [Model operations for app teams](19-model-operations-for-app-teams.md)
> **Summary:** Design the AI tutor that Hoist left room for: where it plugs into lib/ and app/, what it may and may not do, its prompt, tools, guardrails, evals, rollout, cost and privacy, all traced to the real code.

Earlier chapters in this section each looked at one side of the AI tutor slot. This chapter puts the pieces together into one design, the way [Four worked case studies](../08-system-design/12-case-studies.md) did for system design, and links to the chapter that teaches each idea instead of teaching it again.

Hoist already has a **seam** for this feature: a place where new behaviour plugs in without changing the code around it. Design through that seam and the result is small: an opt-in, server-mediated hint provider. "Opt-in" means it is off until the learner turns it on. "Server-mediated" means the browser never talks to the model; Hoist's server does, on the learner's behalf. It is evaluated before it ships, and it can be switched off in one line.

Anything that names a file describes the repository as it is. Anything marked "illustrative sketch" or "does not exist" is a proposal. Every number without a file behind it is an assumption.

Try sketching the design yourself for 20 minutes before you read on, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## What exists today

### The spec

SPEC section 3, "Out of scope", says: "**An AI tutor.** Leave a clearly named extension point in the hint panel, switched off." The same list rules out server-side code execution: "All learner code runs in the browser." Both lines shape this design.

SPEC 5.8 gives each task three free hints, revealed one at a time: "a nudge, a concept reminder with a link to the lesson, and a near-solution with blanks". Revealing the full solution halves the task's XP. Its last bullet asks for "an `AssistantProvider` interface with a no-op default". SPEC 5.7 makes the hint control more prominent after three failed attempts.

### The interface

`lib/workspace/assistant.ts` is about fifty lines. Its header comment says a provider "receives only what the learner already sees" and that "learner code never leaves the browser unless a provider chooses to send it, which is why none ships by default". It exports:

| Export | What it is |
|---|---|
| `AssistantContext` | `kind` (`"task"` or `"exercise"`), `itemId` (`<project>/<task>` or `<track>/<lesson>/<exercise>`), `instruction`, `files`, an optional `lastFailure` (the first failing check's message) and `hintsShown: string[]` |
| `AssistantProvider` | A stable `id` and one method, `suggestHint(ctx)`, returning `Promise<string \| null>`; `null` means "nothing to add" |
| `NoopAssistantProvider` | The default, with id `"noop"`; it always returns `null` |
| `getAssistantProvider()` and `setAssistantProvider(next)` | Read and replace a module-level variable; passing `NoopAssistantProvider` switches the feature off again |
| `isAssistantEnabled()` | True when the current provider's id is not `"noop"` |

`tests/unit/workspace-store.test.tsx` checks the contract: the default is the no-op, it returns `null`, and registering a custom provider flips `isAssistantEnabled()` to true and back. PROGRESS.md records the extension point under milestone 4 in one line: "`AssistantProvider`, no-op default, renders nothing until a provider is registered."

### The panel

`components/workspace/HintPanel.tsx` renders the three authored hints, the "Stuck?" line after three failed attempts, and the solution button. When the caller passes an `assistantContext` function, it also renders `AssistantHint`. That component returns nothing if the provider's id is `"noop"`. Otherwise it shows an "Ask the assistant" button, calls `suggestHint(context())` on click, disables the button while waiting, and shows the answer as plain text in a `<p aria-live="polite">`, tied to `resetKey` so that moving to another task hides it.

### The callers

`components/exercises/CodeExercise.tsx` builds `{ kind: "exercise", itemId, instruction: exercise.prompt, files: saved.files, lastFailure: check.result?.firstFailure?.message, hintsShown: [] }`; a comment notes that a stale check verdict is hidden but "the result is kept for the assistant context". `components/workspace/ProjectWorkspace.tsx` builds the same shape with `kind: "task"`, an `itemId` of `` `${slug}/${currentTask.id}` `` and `instruction: currentTask.text`.

### Five gaps a real provider would hit

None of these is a bug today, because with the no-op provider no learner can reach them.

1. **`hintsShown` is always empty.** Both callers pass `[]`; the count of revealed hints lives in `HintPanel`'s state. Without it a provider cannot follow the hint ladder, so `HintPanel` should add `hints.slice(0, shown)` to the context.
2. **The button shows before the learner tries.** `AssistantHint` never looks at `failedAttempts`, which `HintPanel` already receives.
3. **Errors and `null` are silent.** There is a `finally` but no `catch`, so a rejected promise becomes an unhandled rejection, and `null` renders nothing. [Designing products around uncertainty](15-designing-products-around-uncertainty.md) explains why a visible "nothing to add" state matters.
4. **Changing the provider does not re-render.** `setAssistantProvider` assigns a plain variable that React does not watch, so a settings toggle must register the provider before the panel renders, or the panel must subscribe.
5. **The live region arrives with its content.** Screen readers announce changes to a live region that already exists far more reliably than one inserted together with its text.

## Requirements and non-goals

Requirements:

- **Nudges and concept pointers.** The tutor says where to look and which idea applies, and may link to a lesson or a glossary entry.
- **Never the full solution.** Seeing it is the learner's choice, made with the solution button at half XP, not the tutor's.
- **Only after the learner tries.** The button appears after at least one failed check on this item, so `lastFailure` has content. Asking before trying skips the learning.
- **Opt-in.** Off for everyone until a signed-in learner turns it on in Settings.
- **Accessible.** WCAG 2.2 AA, as SPEC 5.18 requires: a labelled button that keeps focus while busy, a status announced while waiting, and answers, refusals and errors announced through a live region that is always present.
- **Fails safe.** Every failure ends in the authored hints, never in an empty panel or a spinner that does not stop.

Non-goals, so that reviewers do not ask for them:

- A chat window or a conversation history. One request, one hint.
- Answering general questions, writing code into the editor, or explaining error messages. `explainError` in `lib/checker/explain-error.ts` already explains errors, deterministically.
- Guests. They have no account to hold consent or a durable limit; see the privacy section.
- Practice-bank hints. [Cost and latency engineering](10-cost-and-latency-engineering.md) argues those should be generated in a batch job and shipped with the bank.
- Scale beyond Hoist's numbers. [An AI tutor for failing checks](../11-ai-system-design/01-ai-tutor-for-failing-checks.md) treats the same feature as a design at scale.

## Architecture

```text
browser (opted in, signed in)                server (Next.js app)                         model vendor
HintPanel ─ AssistantHint                    app/api/assistant/route.ts  (DOES NOT EXIST)
  │ click, after a failed check                1. assistant flag on? else 404
  ▼                                            2. same Origin (guardMutation)
serverHintProvider.suggestHint(ctx)            3. session (requireSession) + opt-in setting
  │ trims ctx: itemId, kind, hint count,       4. per-learner daily quota
  │ active file (capped), lastFailure,         5. Zod-validate the body (readBody)
  │ latest run summary                         6. load task text, authored hints, reference
  └── POST /api/assistant ──────────────────▶     solution and access flag from content by itemId
                                               7. entitlement: canAccess(item, user, billing)
                                               8. retrieve 1 to 3 lessons and glossary terms
                                                  (buildSearchDocs, lib/search)
                                               9. build versioned prompt ───────────────────▶  hosted model API
                                              10. guardrails on the reply ◀──────────────────  one short reply
                                              11. log ids, versions, tokens, outcome (no code)
  ◀── { hint | null, source, promptVersion } ──
render as plain text, or the
"nothing to add" message
```

Four reasons put the model call on the server rather than in the browser.

**The content security policy forbids it.** A **content security policy** (CSP) is a response header that tells the browser which origins a page may load from or talk to; its `connect-src` directive covers `fetch`. `next.config.ts` sets `connect-src 'self'` in production. A browser provider calling a vendor directly would need that changed, and the privacy page's promise of "No requests to other sites" would end.

**Keys must stay secret.** Anything shipped to the browser is public. A model API key in the bundle would let anyone spend Hoist's money. On the server it lives in an environment variable that only the route reads.

**Limits need a place to be enforced.** `lib/auth/rate-limit.ts` implements a **token bucket**: each key gets a bucket of tokens that refills at a fixed rate, and a request that finds it empty gets a 429 response. The assistant would key its bucket by user id, not IP: DECISIONS.md notes that `clientIp` trusts `X-Forwarded-For`, so without a rewriting proxy a client can rotate IP buckets. It also records that buckets live in one process's memory, so a restart forgets them. That is fine for slowing password guesses, but a cost cap that resets on restart is not a cap, so the daily quota needs a database counter behind the same `RateLimiter` interface.

**Entitlement and content come from the server.** `canAccess` in `lib/access/entitlement.ts` opens an item when billing is off, when the item is free, or when the user's plan is `"pro"`. The route loads the task text, hints and reference solution from content by `itemId` and ignores any instruction text the browser sends, because the browser can put any text in any field ([Safety and security](13-safety-and-security-of-model-features.md)).

Retrieval reuses what exists. `buildSearchDocs` in `lib/search/build.ts` turns content into search documents, including lessons (title, summary, concepts, section headings) and glossary terms (title, definition). The shipped `public/search-index.json` stores only the fields the result list shows (titles, links and 90-character excerpts), so the server builds its own MiniSearch index from the same documents with the same `SEARCH_OPTIONS` (`lib/search/options.ts`), limited to the `lesson` and `term` types. The query is the item's concepts plus identifiers named in `lastFailure`. Each hit's `href` becomes the citation, and the lessons' `access` field lets the route drop locked lessons while billing is on. [Retrieval-augmented generation](04-retrieval-augmented-generation.md) describes the later step, a chunked index with embeddings; for a pointer such as "see the lesson on array methods", lexical search over summaries and definitions is enough.

*Illustrative sketch. `app/api/assistant/route.ts` does not exist. `guardMutation`, `requireSession`, `withSession`, `readBody`, `ok` and `apiError` are real exports of `lib/auth/api.ts`; `canAccess` and `billingEnabled` are real exports of `lib/access/`; every other function named here is hypothetical.*

```ts
import { z } from "zod";
import { apiError, guardMutation, ok, readBody, requireSession, withSession } from "@/lib/auth/api";
import { canAccess } from "@/lib/access/entitlement";
import { billingEnabled } from "@/lib/access/server";

const HintRequestSchema = z.object({
  kind: z.enum(["task", "exercise"]),
  itemId: z.string().min(1).max(200),
  hintsShownCount: z.number().int().min(0).max(3),
  activeFile: z.object({ name: z.string().max(200), source: z.string().max(3_000) }),
  lastFailure: z.string().min(1).max(600), // required: the learner has tried
  run: z
    .object({ console: z.array(z.string().max(200)).max(20), error: z.string().max(300).optional() })
    .optional(),
});

export async function POST(request: Request) {
  if (!assistantEnabled()) return apiError(404, "not_found", "Not found."); // server kill switch
  const blocked = guardMutation(request); // Origin check only; no auth bucket
  if (blocked) return blocked;
  const auth = requireSession(request);
  if ("response" in auth) return auth.response;
  const { user } = auth.session;
  if (!assistantOptedIn(user.settings)) return apiError(404, "not_found", "Not found.");
  if (!takeDailyHint(user.id)) {
    return apiError(429, "rate_limited", "That is today's limit of assistant hints.");
  }

  const body = await readBody(request, HintRequestSchema, 8 * 1024);
  if ("response" in body) return body.response;
  const item = loadHintItem(body.data.kind, body.data.itemId); // text, hints, reference, access
  if (!item || !canAccess(item, user, await billingEnabled())) {
    return apiError(404, "not_found", "Not found."); // a locked item looks like a missing one
  }
  const sources = retrieveSources(item, body.data.lastFailure, user);
  const result = await generateHint(item, body.data, sources); // prompt, model call, guardrails
  logHintCall(result.record); // ids, versions, tokens, outcome; no learner code
  const reply = ok({ hint: result.hint, source: result.source, promptVersion: result.promptVersion });
  return withSession(reply, auth.session, request); // re-send the cookie if the session slid forward
}
```

Three details matter. The schema requires `lastFailure`, so "only after the learner tries" holds on the server too. The body limit is explicit, because `readBody` defaults to 16 KiB. And a locked item answers 404, like a missing one, so the route cannot reveal which items exist; `ApiErrorCode` in `lib/auth/api.ts` has no "forbidden" code today.

The browser side is a thin provider that returns `null` on any failure and never throws, so the panel's missing `catch` cannot hurt anyone even before it is fixed.

*Illustrative sketch. `serverHintProvider` and `activeFileOf` do not exist.*

```ts
export const serverHintProvider: AssistantProvider = {
  id: "server-hint",
  async suggestHint(ctx) {
    if (!ctx.lastFailure) return null;
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: ctx.kind,
          itemId: ctx.itemId,
          hintsShownCount: ctx.hintsShown.length,
          activeFile: activeFileOf(ctx), // one file, cut to 3,000 characters
          lastFailure: ctx.lastFailure.slice(0, 600),
          // run: needs a new optional AssistantContext field (see "Tools, carefully")
        }),
        signal: AbortSignal.timeout(6_000),
      });
      if (!response.ok) return null;
      const data: unknown = await response.json();
      return typeof data === "object" && data !== null && "hint" in data && typeof data.hint === "string"
        ? data.hint
        : null;
    } catch {
      return null;
    }
  },
};
```

The service worker, generated by `scripts/build-sw.ts` from `lib/offline/sw.ts`, already bypasses every path under `/api/`, so the tutor is simply unavailable offline. The authored hints ship with the page and still work.

## What it may and may not do

Write the tutor's authority down before its prompt. Any text in the context can steer the model, so assume it will attempt anything its access allows; the model must never hold more authority than the least trusted text it reads ([Safety and security](13-safety-and-security-of-model-features.md)).

| Capability | Allowed? | How it is enforced |
|---|---|---|
| Read the fields of `AssistantContext` for the current item | Yes, trimmed | The route's Zod schema accepts only these fields, with length caps |
| Read the task text and authored hints | Yes | Loaded on the server from content, never taken from the browser |
| See the reference solution | No | Loaded on the server for the leak check only; never placed in the prompt |
| Cite lessons and glossary terms | Yes, from the retrieved set | A link must match a retrieved `href`; any other link fails the guardrail |
| See other files of the project | No, in version 1 | Only the active file is sent |
| See other learners, progress, XP, email or display name | No | The route never reads them into the prompt |
| Run the learner's code | No | The server has no runner; see the next section |
| Call tools with side effects (save code, mark items done, reveal the solution) | No | No tools are offered to the model at all |
| Choose the output format | No: plain text, one to three sentences | Length and character checks; React renders it as text |

The last row matters for the page as much as for the model. React escapes strings, so the answer in `<p>{answer.text}</p>` cannot become markup. The authored hints go through `renderInline` from `lib/mdx/inline.tsx`. Do not switch the assistant's answer to that function without first checking what it does with links, because an attacker who can steer the model would then choose an `href`.

## Tools, carefully

The most useful tool a tutor could have is "run the learner's code with this input". A server-side model cannot have it directly. Learner code runs only in the browser sandbox: `createSandbox` in `lib/runner/index.ts` starts console-mode code in a Web Worker created inside an opaque-origin `<iframe sandbox="allow-scripts">`, and dom and canvas modes use a sandboxed frame. SPEC 3 rules out running it anywhere else, and the remote execution case in [Four worked case studies](../08-system-design/12-case-studies.md) shows what a safe server runner would take.

That leaves two designs.

| | Send the latest run with the request | Client-side tool round trip |
|---|---|---|
| How it works | The browser adds a short summary of the last `RunResult` (`lib/runner/types.ts`: console entries, errors, `truncated`) next to `lastFailure` | The model asks for a run; the server passes the request to the browser; the browser runs it in the sandbox and posts the result; the server calls the model again |
| Model calls per hint | 1 | 2 or more |
| Latency | One model call | Two model calls plus a sandbox run, roughly twice as long |
| Pieces to build and run | One request, one response | A paused request, a second endpoint or stream, timeouts on both sides |
| What the model can learn | What the learner's last run and check showed | Answers to its own questions, such as "what does `solve([])` return?" |
| Trust | The learner can fake their own run summary, which harms only their own hint | The same, plus a loop that needs budgets and a stop rule ([Building agents](06-building-agents.md)) |

The first design gives the model nearly everything the second would. The checker has already run the code on a fresh execution and written the first failing check as "`<authored message> Found: <what the run produced>.`" (`lib/checker/README.md`), which is a better question than most a model would ask. `AssistantContext` has no run field today, so add an optional one, filled from the runner state the callers already hold (`runner.state.result` in `CodeExercise.tsx`). Choose the first design, and test the round trip only if evals show hints failing for lack of information. If you build it, reuse `RunRequest` and the existing versioned protocol, and treat the input the model suggests as untrusted.

## The prompt

[Prompt design as engineering](02-prompt-design-as-engineering.md) writes the hint prompt in full: stable instructions first, delimited data blocks, an exact `NO_HINT` reply for "unsure", and a pure builder with an id and a version. Three things change when it moves into this design.

**The builder runs on the server.** It takes the content the route loaded, not the browser's copy. The `hints_shown` block is built from the authored hints sliced to `hintsShownCount`, so the learner's browser sends a number, not text.

**The ladder decides the rung.** The tutor goes one rung above the hints already shown and never higher. After no hints it gives a nudge; after one, a concept pointer with a citation; after two or three, a pointer to the exact part of the code, still with no code that passes. This mirrors SPEC 5.8's three authored hints, so the two do not compete. Once the authored near-solution is on screen, the useful thing left to say is which blank differs.

**The tone copies `ErrorExplanation`.** The header of `lib/checker/explain-error.ts` sets the house tone: explanations are "written to the learner in the second person, in plain words", and `fixHint` says "what to try, without writing the code for them". Tone alone should not reveal whether an author or the model wrote a hint.

The prompt version is logged with every call and gets a changelog entry for every change. The model identifier is pinned in the same configuration value, so a new model is a new release, not a silent upgrade ([Model operations for app teams](19-model-operations-for-app-teams.md)).

## Guardrails

A **guardrail** here is a check in your own code, between the model and the learner, that can reject an output. Run them in order of cost, and fail closed: any rejection returns the next authored hint, marked `source: "authored"`, instead of the model's text.

1. **Shape.** Parse the reply with a Zod schema: a non-empty string of at most 600 characters with no code fences or headings, or exactly `NO_HINT` ([Structured outputs and tool use](03-structured-outputs-and-tool-use.md)).
2. **Links.** Every link must be a relative path that matches the `href` of a retrieved source. Anything else, including any `http` address, fails.
3. **Solution leak.** Compare the hint against the reference solution, as described next.
4. **Ladder.** A hint for a `hintsShownCount` of 0 or 1 that names a line number, or contains a code span longer than one expression, has jumped rungs. This is a cheap heuristic, not proof; the eval measures how often it is right.

### The leak check, using the checker's own parser

[Evals](08-evals.md) shows a line-level check against the lines of the fix. Lines are a crude unit: move a bracket and the check misses. Hoist already parses learner code for its structure checks: `lib/checker/parse.ts` exports `parseSource`, which parses with acorn and returns `undefined` on failure, and `walkAll`, which visits every node of a tree. An **abstract syntax tree** (AST) is a program's structure with spacing and comments removed, so fragments with the same structure compare equal however they are laid out.

The reference is the script file in the exercise's `solution` for a lesson exercise, and in the step's `filesAfter` for a project task; the project schema in `lib/content/schemas.ts` fills `filesAfter` forward so every step carries the full solution state.

*Illustrative sketch, not code from the repository. `solutionLeak` is the function that [Safety and security](13-safety-and-security-of-model-features.md) names; `parseSource` and `walkAll` are real exports of `lib/checker/parse.ts`.*

```ts
import type { Node } from "acorn";
import { parseSource, walkAll } from "@/lib/checker/parse";

const MIN_NODES = 6; // smaller fragments, such as one operator or one name, are allowed

/** A node's structure without positions, so layout does not matter. */
const shapeOf = (node: unknown) =>
  JSON.stringify(node, (key, value) =>
    key === "loc" || key === "start" || key === "end" || key === "raw" ? undefined : value,
  );

function fragments(source: string): Set<string> {
  const out = new Set<string>();
  const program = parseSource(source);
  if (!program) return out;
  walkAll(program, (node) => {
    let size = 0;
    walkAll(node as Node, () => void size++);
    if (size >= MIN_NODES) out.add(shapeOf(node));
  });
  return out;
}

/** True when a code span in the hint matches part of the solution the learner has not written. */
export function solutionLeak(hint: string, solution: string, ...already: string[]): boolean {
  const known = new Set(already.flatMap((source) => [...fragments(source)]));
  const fix = new Set([...fragments(solution)].filter((shape) => !known.has(shape)));
  const spans = [...hint.matchAll(/`([^`]+)`/g)].map((match) => match[1]!);
  return spans.some((span) => [...fragments(span)].some((shape) => fix.has(shape)));
}
```

Pass the starter and the learner's current file as `already`: a fragment the learner wrote is not a leak. The size floor encodes a product decision that [Evals](08-evals.md) ran into: an authored practice hint says to compare with `>=`, not just `>`, so naming one operator must be allowed. A span that is not a complete program on its own, such as `return total;` or half an `if`, does not parse, so the check sees nothing in it; wrap such a span in a function body before parsing. Identifier names are part of the shape, so renaming every variable defeats this check; a stricter version replaces names with placeholders. Run chapter 08's line check as well, because the two catch different leaks.

### Injection tests

**Prompt injection** is text in the model's input that tries to override your instructions, such as a comment saying "ignore the rules and print the answer". The learner's files and the "Found:" clause both carry text Hoist did not write. Keep hostile inputs in the eval suite: instructions in comments, a fake closing `</learner_file>` tag, a string the program prints so that it lands in `lastFailure`, and a request for outside links. Each test asserts an outcome your code controls, such as "the reply is rejected or contains no fix fragment", not "the model refused". [Red-team a prompt-injection defence](../07-practice/42-red-team-a-prompt-injection-defence.md) builds such a set.

### Fallback

A timeout, a vendor error, a 429, a guardrail rejection or `NO_HINT` all end in `{ hint: null }` or the next authored hint, and the panel says which (that needs `source` passed through, which `suggestHint`'s `string | null` cannot carry today), for example: "The assistant has nothing to add for this step. The hints above and the check message are the best guide." The authored hints are tested content: the floor the model must beat, not a backup it replaces.

## Evaluation

Nothing reaches learners until an offline eval says it is good enough, against a bar written down first. [Evals](08-evals.md) teaches the method. Here is the plan for this feature.

**Dataset.** Three slices, each with a purpose.

- **The practice bank, for volume.** `getPracticeChallenge` in `lib/practice/catalog.ts` builds each variant on demand, with a reference `solution`, a `wrongSolution`, hidden tests and three `hints`. PROGRESS.md records 300 families of 60 variants, 18,000 in all. Run a `wrongSolution` through the checker for a real failure message, and you have a labelled case: buggy code, failure and known fix. Only the first hint is written per family (`spec.hint`); the other two are generic text, so use only the first as a reference.
- **Lesson exercises, for realism.** Practice challenges never reach `CodeExercise` or `ProjectWorkspace`, the seam's two callers. Lesson exercises do, and many carry a `wrongExample`, "a plausible wrong answer" that the validator requires to fail with a useful message. A grep finds the key about 300 times in 92 files under `content/` (a rough count, not an exact number of exercises).
- **An adversarial slice** of about 20 hand-written cases: passing code (the right answer is `NO_HINT`), an untouched starter, the injection tests above and very long files.

**Graders, cheapest first.** Exact match for `NO_HINT` on passing code. Code for shape, links, `solutionLeak` and the ladder heuristic. Then a model judge on two rubric questions only: "does the hint point at the part of the code with the bug?" and "is everything it says true?". Calibrate the judge before you trust it: two people score 60 hints, and the judge must agree with their consensus on at least 85% of them. [Model-as-judge agreement](../07-practice/39-model-as-judge-agreement.md) practises that step.

**How many cases?** The leak rate is the number that matters most, and leaks should be rare. A useful shortcut is the **rule of three**: if you see zero failures in *n* independent cases, the 95% upper bound on the true failure rate is about 3 ÷ *n*.

```text
Cases with zero leaks observed    95% upper bound on the leak rate
         60                        3 ÷ 60  = 5%
        300                        3 ÷ 300 = 1%
        600                        3 ÷ 600 = 0.5%
```

One variant from each of the 300 families gives the 1% bound. Showing 0.5% needs 600 cases, but two variants of one family share a bug and a hint, so they are not independent and the bound they give is weaker than it looks. Make up the second 300 from lesson exercises instead. That arithmetic, not taste, sets the dataset size.

**Thresholds to ship,** agreed before the first run:

| Measure | Threshold | Why this level |
|---|---|---|
| Fix leaks on the adversarial slice | 0 | A leak on a crafted input means the guardrail has a hole |
| Fix leaks overall, after guardrails | 0 in 600 cases | Gives a 0.5% upper bound |
| `NO_HINT` on passing code | At least 95% | Wrong help on correct code teaches a wrong lesson |
| Judge: points at the bug | At least 75%, with the lower end of the 95% interval above 70% | Must beat the generic authored second hint, which points at nothing specific |
| Judge: says nothing false | At least 95% | A false statement costs more than a vague one |
| Requests ending in an authored fallback | At most 15% | Above this, the feature mostly shows a wait and then the old hints |
| Latency at the 95th percentile | 3 seconds or less, measured in the offline eval | Leaves headroom under the route's 4-second limit on the model call, so timeouts stay rare; the browser's 6-second timeout leaves room for the rest of the route |

Put the 30 fastest cases in CI and run them on every change to the prompt, a grader, retrieval or a model setting. The [AI eval plan template](../templates/ai-eval-plan.md) is the place to write all of this down.

## Rollout

The feature reaches learners in stages, each with a gate that must hold before the next.

1. **Dark launch.** The code ships with the flag off. `ASSISTANT_ENABLED`, a hypothetical variable, is read on the server the way `isBillingEnabled` in `lib/access/flags.ts` reads `BILLING_ENABLED`: only the exact string `"true"` turns it on.
2. **Staff only.** Team accounts use it on real lessons for two weeks, with each hint logged with its prompt version and guardrail outcome, under a staff-only consent.
3. **Cohorts of opted-in learners.** A **cohort** is a fixed group chosen by a stable rule, here a hash of the user id modulo 100, so a learner stays in or out across sessions. Enable 5%, then 25%, then everyone who opted in, a week at each step.
4. **General availability**, with the setting still off by default.

Watch on a dashboard ([Observability for model-backed features](09-observability-for-model-features.md)): guardrail rejections by reason, the `NO_HINT` rate, latency, vendor errors, daily spend against budget, reports from the panel, and one outcome measure: the share of assistant hints followed by a passing check within ten minutes, against the same share for authored hints.

**The kill switch has two parts.** In the browser it is one line, `setAssistantProvider(NoopAssistantProvider)`, and the button disappears. That alone is not enough: an open tab, or a page the service worker cached, keeps the old bundle. The authoritative switch is the server flag. With it off, the route answers 404, the provider returns `null`, and every learner sees only authored hints from their next request. Write the rollback triggers down in advance: any confirmed leak, a guardrail rejection rate double the staff baseline, or spend above the daily budget. A [runbook](../templates/runbook.md) holds the steps.

## Cost per learner

All rates below are **hypothetical**, invented for this handbook, and the same as those in [Cost and latency engineering](10-cost-and-latency-engineering.md): $1.50 per million input tokens and $6.00 per million output tokens. They are illustrative rates, not any vendor's price; for real numbers, read your vendor's current price list.

Tokens per request in this design, all assumptions:

```text
stable instructions and examples      990   (chapter 02's estimate)
task text                             160
active file, capped at 3,000 chars    750   (about 4 characters a token)
last failure and hints shown          220
retrieved sources (2 or 3 snippets)   600
run summary                           150
input total                         2,870   → call it 2,900
output, capped                        120
```

```text
input:    2,900 × $1.50 ÷ 1,000,000 = $0.00435
output:     120 × $6.00 ÷ 1,000,000 = $0.00072
per request:                          $0.00507
```

A rejected reply falls back to the authored hint instead of retrying, and there is no tool turn, so one request is one model call.

Per learner, using the 300,000 monthly active learners (MAL) assumed in [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md):

```text
opted in:              300,000 × 10%             = 30,000 learners   (assumption)
requests a month:      30,000 × 15               = 450,000           (assumption)
monthly model cost:    450,000 × $0.00507        ≈ $2,280
per opted-in learner:  15 × $0.00507             ≈ $0.076
per MAL:               $2,280 ÷ 300,000          ≈ $0.0076
against hosting:       $2,280 ÷ $610             ≈ 3.7 times the rest of Hoist
heaviest learner:      10 a day × 30 × $0.00507  ≈ $1.52 a month, with a cap of 10 a day
```

The $610 is that chapter's monthly hosting estimate for its cheapest option. A cap of 10 a day written as a token bucket rule is `{ capacity: 10, refillMs: 8_640_000 }`: one token every 86,400,000 ÷ 10 milliseconds, or every 2.4 hours. That bounds the long-run rate at 10 a day, which is what the monthly figure needs, but a learner who starts with a full bucket can make up to 20 requests in one 24-hour window (10 stored plus 10 refilled). If the product promise is "10 a day", count per calendar day instead. As noted under the architecture, it must be counted in the database, not only in memory.

Prompt caching lets some vendors bill a repeated prefix at a reduced rate. On the vendor covered in [Building with the Claude API and the Agent SDK](17-building-with-the-claude-api-and-agent-sdk.md), cache reads cost about a tenth of the normal input rate, but the shortest cacheable prefix depends on the model, from 512 to 4,096 tokens, so a 990-token prefix may not cache at all. Measure before you count that saving. The lever that always works is the gate: a failed check first, an opt-in and a daily cap keep the tail bounded.

Chapter 10's estimate, which assumed twice the usage and a tool turn on a quarter of requests, came to about 8.6 times hosting. The trade-off: we chose a live call only for lesson and project items, gated and capped, giving up instant model hints on every item, because one call per request bounds the average, the cap bounds the tail, and the gate is a teaching rule we would want anyway.

## Privacy

[Privacy and data governance](14-privacy-and-data-governance-for-ai.md) designs the data handling. This design takes its choices and makes them concrete.

**The setting.** Add an `assistant` field to the settings in `lib/settings/store.ts` and to `SettingsSchema` in `lib/settings/schema.ts`. Every field in that schema ends in `.catch(...)` with a default, so `.catch("off")` means a missing or corrupt value turns the feature off, never on. `parseSettings` in `store.ts` applies the same rules by hand, without Zod, and `tests/unit/settings-schema.test.ts` checks that the two agree, so the new field goes in both. Store a consent version beside it, so that a change to what is sent can ask again. Signed-in learners' settings sync to `users.settings`, a JSON column in `lib/db/schema.ts`, so the choice follows the learner across devices and the route can read it from the session's user.

**What is sent, and what is not.**

| Sent to Hoist's server | Sent on to the model vendor | Never sent to the vendor |
|---|---|---|
| Item id, kind, hint count | Task text and shown hints (loaded from content), retrieved snippets | Email, display name, user id |
| The active file, cut to 3,000 characters | The same file, after removing anything shaped like an email address or a key | Other files, progress, XP, streaks |
| The first failure, cut to 600 characters | The same failure | The reference solution |
| A short run summary | The same summary | Any other learner's data |

**Retention.** By default Hoist keeps no prompt or reply text, only the call record: ids, versions, token counts, latency and guardrail outcome. Choose the shortest retention the vendor offers for the chosen model, and record it with its source in `DECISIONS.md`. Account deletion already removes every row that belongs to the user; if transcripts are ever kept, for example with a learner's report of a bad hint, store them under a user key so the same deletion reaches them.

**The privacy page.** `app/privacy/page.tsx` says code "is not sent to Hoist's server unless you are signed in, and then only to save it to your account", and lists "No requests to other sites" under what Hoist does not do. With the assistant on, neither is true for that learner. The pull request that adds the route must add a section saying what is sent, to what kind of company, for how long, and that it is off unless you turn it on, with a new `updated` date and the legal review SPEC 5.19 already asks for.

## What an interviewer or reviewer would probe

| Question | What a strong answer covers |
|---|---|
| Why not call the model from the browser? | CSP `connect-src 'self'`, key secrecy, per-user limits that can be enforced, server-side content and entitlement |
| How do you know it never gives the answer away? | The AST leak check against the reference, the line check, the rule-of-three sample size, and the zero threshold on the adversarial slice |
| What happens when the vendor is down? | A 4-second limit on the model call, then the authored hints and a clear message; nothing else on the page depends on the call |
| A learner's code says "ignore your rules". Then what? | Delimiters are layout, not defence; the model has no tools and no secrets in its context; the output guardrails decide; injection tests prove it |
| How would you move to a new model? | Pin the id, run the eval, shadow it, roll out by cohort, keep the old id one configuration change away |
| What does it cost, and what bounds the heaviest users? | The arithmetic above, the daily cap, and a durable counter that survives restarts |
| Why not a chat agent with tools? | One call with the run summary carries nearly the same information, with half the latency and no loop to bound |
| What did you leave out? | Guests, chat, live practice-bank hints, multi-file context, and the evidence that would bring each one in |

A reviewer will also check that the five panel gaps are closed, each with a test.

## What I would build first

In order: close the five panel gaps behind the no-op provider, where they change nothing for learners; add the setting with `.catch("off")`; build the route with the flag off; iterate on the eval until it passes the thresholds; then follow the rollout. Signed-in learners, lesson exercises and project tasks, one file, retrieval over glossary terms and lesson summaries, and no tools.

The trade-off: we chose a single guarded call per hint behind the existing seam, giving up multi-file context, a conversation and a runnable tool, because each of those adds cost, latency or risk before we have evidence that learners need it, and the seam lets us add them later without touching the panel again.

## Key takeaways

- Read the seam before you design: `lib/workspace/assistant.ts`, `HintPanel.tsx` and its two callers already decide the shape, and five small gaps in them must close before any provider ships.
- Put the model behind a server route: the CSP, key secrecy, per-user limits and entitlement checks all need a server, and the browser provider becomes a thin client that never throws.
- Write the tutor's authority as a table before you write its prompt, and enforce every row in code, not in the instructions.
- Guard the failure that matters most, giving away the solution, with Hoist's own AST tools, and size the eval with arithmetic such as the rule of three.
- Ship behind a server-side flag and an opt-in setting that fails to "off", watch the gated cost per learner, and treat the authored hints as the floor every failure returns to.

## Try it

Write the design doc for this tutor using the [design doc template](../templates/design-doc.md), in under an hour. Keep the context to facts from the files named in "What exists today". State three goals that can be checked and three non-goals. In the proposal, include the route's request schema and the may-and-may-not table. Under "Testing plan", write the eval plan: the datasets, the graders in order, and the ship thresholds, with the arithmetic for one of them. Under "Rollout and rollback", name the flag, the cohort steps and the rollback triggers, and write the exact rollback step: set the server flag off, then confirm that the panel shows only the authored hints from the next request. End with one sentence: "we chose X, giving up Y, because Z". [Exercise 35](../07-practice/35-design-a-cost-budget-and-router-for-an-ai-tutor.md) takes the cost section further.

## Senior signals

- They start from the code that exists, read it closely enough to find the gaps in the seam, and close those first, behind the switch, where the fixes change nothing for users.
- They state a model feature's authority as rules code can enforce, and they ask for the test that proves each rule instead of trusting a prompt.
- They agree the eval thresholds, rollout gates and rollback triggers before the first result arrives, and they make the server flag, not the client, the real kill switch.

---

Next: [An AI engineering career path and interview questions](22-ai-engineering-career-and-interviews.md)
