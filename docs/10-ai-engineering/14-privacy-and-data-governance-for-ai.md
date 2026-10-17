# Privacy and data governance for AI features

> **Reading time:** 20 minutes
> **Prerequisites:** [Observability and tracing for model-backed features](09-observability-for-model-features.md), [Safety and security of model-backed features](13-safety-and-security-of-model-features.md), [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md)
> **Summary:** Map where data goes when a feature calls a model, send the minimum, get consent, read the vendor's retention and training terms, and plan for logs, deletion, regions and younger users.

When your code calls a hosted model, it sends text to a server that another company runs. That company stores it for some time, may let its staff or suppliers see it, and processes it in a country you may not have chosen. Sending email through a mail provider works the same way. What is new is the size and kind of data: a model call wants context, and the most useful context is usually the user's own work.

So treat an AI feature as a privacy change first and a feature second. Before anyone argues about models or prompts, someone has to answer four questions: what leaves our system, who receives it, how long it lives, and how we remove it. The work behind those answers is a data-flow map, minimisation, consent, retention and deletion, and a privacy notice that matches the code.

Hoist already took the first step. `lib/workspace/assistant.ts` defines the `AssistantProvider` slot that the hint panel calls (`components/workspace/HintPanel.tsx`), and its header comment states the rule: a provider "receives only what the learner already sees", and "learner code never leaves the browser unless a provider chooses to send it, which is why none ships by default". The default provider, `NoopAssistantProvider`, returns `null`, and the panel renders nothing for it. This chapter assumes someone now wants to register a provider backed by a hosted model, and asks what has to be true before that ships.

Attacks on the feature, such as prompt injection, belong to [Safety and security of model-backed features](13-safety-and-security-of-model-features.md), and whether to build it at all to [The economics and ethics of AI features](20-economics-and-ethics-of-ai-features.md). General retention and deletion machinery is in [Privacy, compliance and the data lifecycle by design](../08-system-design/26-privacy-compliance-and-data-lifecycle.md); this chapter covers what a model adds.

## Draw the data flow

A **data-flow map** is a diagram of every place a piece of data travels to or is stored in, with who controls each place and how long the data stays there. Draw it before you write code. It is the cheapest privacy tool there is, and it often changes the design.

Here is the map for a hosted hint provider in Hoist. The browser cannot call the vendor directly, because that would put the vendor's API key in page scripts where anyone can read it. So the provider in the browser calls a Hoist route, and the route calls the vendor.

```text
 Learner's browser                 Hoist server                     Model vendor
 -----------------                 ------------                     ------------
 HintPanel                         POST /api/assistant/hint         Hosted model API
   "Ask the assistant"   --(1)-->    check session, rate limit --(3)-->  inference
 AssistantContext                    build minimised prompt            vendor's own logs (4)
   task text, files,               <------------------------------    sub-processors (5)
   last failure, hints   <--(2)--    validate, return hint
                                     |
                                     +--> request log (6): IP, path, status
                                     +--> call records (7): ids, counts, timings
                                     +--> transcripts and eval set (8): only if consented
```

*Illustrative sketch. `/api/assistant/hint` does not exist in the repository; the numbers match the table below.*

Now turn the picture into a table. Every row is a copy of the learner's data, and every copy needs an owner, a lifetime and a way to delete it.

| # | Hop or store | What arrives | Who controls it | How long it lives | How it is deleted |
|---|---|---|---|---|---|
| 1 | Browser to Hoist | The full `AssistantContext` and the session cookie | Hoist | The request | Nothing kept |
| 2 | Hoist to browser | The hint text | Hoist | Shown in the panel; gone when the task changes | Nothing kept |
| 3 | Hoist to vendor | The minimised prompt | Hoist sends, vendor receives | The request, plus whatever the vendor keeps | Vendor's terms |
| 4 | Vendor logs | Prompt and output | Vendor | Set by the contract | Vendor's terms; you cannot reach in |
| 5 | Vendor's sub-processors | Possibly prompt and output | Vendor's suppliers | Set by the vendor's contracts with them | Vendor's terms |
| 6 | Hoist request log | IP address, path, status, timing | Hoist's host | "A short time", as the privacy page says | Log rotation |
| 7 | Call records | Ids, counts, sizes, timings, no content | Hoist | Months | Retention job |
| 8 | Transcripts, eval set | Prompt and output text | Hoist | Days for transcripts; open-ended for evals unless you decide | Must be designed |

Three things show up only when you draw it.

First, row 1 carries all the learner's files, because that is what `AssistantContext` holds. Minimisation happens on the server at step 3, so the route sees more than the vendor does. That is acceptable if the route keeps nothing, and it is a reason to write the minimising code once, on the server, where you can test it.

Second, rows 4 and 5 are outside your control. You cannot query a vendor's logs or cascade a delete into them. Your only levers are what you send and which contract terms you accept.

Third, row 8 has no natural lifetime. Transcripts get a retention job because chapter 09 says so. Eval sets tend to live forever because nobody thinks of them as user data. They are.

## Send the minimum

**Data minimisation** means sending, storing and keeping only the data a purpose actually needs. For a model call, the purpose is "produce a good hint for this task", and the question for each field is: does the hint get worse without it?

Go through the real fields of `AssistantContext`:

| Field | What it holds | Personal? | Send to the vendor? |
|---|---|---|---|
| `kind`, `itemId` | Content type and qualified id, such as `<project>/<task>` | No; Hoist's own content | Not needed by the model; send the task text instead |
| `instruction` | Authored task or exercise text | No | Yes; the model needs the task |
| `files` | Every file of the learner's work | Yes: comments, names, anything typed | Only the file the learner is working on, truncated |
| `lastFailure` | First failing check's message, possibly with a "Found: …" clause | Can be: `withFound` in `lib/checker/feedback.ts` echoes what the run produced, up to `MAX_FOUND_LENGTH` (220) characters | Yes, after the redaction filter |
| `hintsShown` | Authored hint text already revealed | No | Yes, so the model does not repeat them |

Notice what is missing from the interface: there is no user id, email, display name, plan or session. That was a deliberate choice in `lib/workspace/assistant.ts`, and the server route should keep it that way.

### Why user ids should not go to the vendor

It is tempting to send your user id with each call, "for debugging" or because a vendor's API offers a field for an end-user identifier. But then every prompt the vendor keeps is linked to a stable key, and across thousands of calls its logs hold a profile of one person's work. If those logs ever leak, the id joins everything together.

You also gain little. To find a call in your own system, you use your own `callId` and the vendor's request id, as chapter 09 recommends. If a vendor asks for an end-user identifier for abuse detection, send a **pseudonymous id** instead: a value that identifies the same person consistently but cannot be traced back without a secret you hold. A keyed hash of the user id, with a key that only your server knows and that you rotate every month, lets the vendor spot one abusive account without giving it a key that lasts forever. Guests have no account, so give them a random value per browser session.

### Truncation and redaction

Learner files can be long, and the model needs the part near the problem, not the whole file. Cap what you send. A cap protects privacy, cost and latency at the same time, which makes it easy to agree on.

**Redaction** means removing patterns you do not want to send, such as anything shaped like an email address, a long random token or a key. Chapter 09 makes the same point about transcripts: redaction is a filter, so it removes only the patterns you thought of. Use it as a second defence after choosing fewer fields, never as the reason it is safe to send everything.

*Illustrative sketch. `lib/assistant/minimise.ts` does not exist, and `AssistantContext` has no `activeFile` field today; the workspace knows which tab is open and would have to pass it.*

```ts
import type { AssistantContext } from "@/lib/workspace/assistant";

const MAX_FILE_CHARS = 3_000;
const PATTERNS: Array<[RegExp, string]> = [
  [/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]"],
  [/\b[A-Za-z0-9_-]{32,}\b/g, "[token]"],
];

function redact(text: string): string {
  return PATTERNS.reduce((t, [re, label]) => t.replace(re, label), text);
}

export interface MinimisedHintInput {
  instruction: string;
  fileName: string;
  fileText: string; // redacted and capped
  truncated: boolean;
  lastFailure?: string;
  hintsShown: string[];
}

export function minimise(ctx: AssistantContext, activeFile: string): MinimisedHintInput {
  const raw = ctx.files[activeFile] ?? "";
  return {
    instruction: ctx.instruction,
    fileName: activeFile,
    fileText: redact(raw.slice(0, MAX_FILE_CHARS)),
    truncated: raw.length > MAX_FILE_CHARS,
    lastFailure: ctx.lastFailure === undefined ? undefined : redact(ctx.lastFailure),
    hintsShown: ctx.hintsShown,
  };
}
```

Make `minimise` the only path from `AssistantContext` to the prompt builder, and give it unit tests that assert what is *not* in the output: no second file, no email address, nothing past the cap. A privacy rule with a test survives refactoring. A privacy rule in a code comment does not.

Keeping the first 3,000 characters is the crudest choice. A better one keeps the lines around the failing check or the error, which [Prompt design as engineering](02-prompt-design-as-engineering.md) and [Cost and latency engineering for model calls](10-cost-and-latency-engineering.md) discuss from the quality and cost side. Whatever you choose, the cap is the privacy guarantee and the selection is the quality decision.

### A worked estimate: what minimisation removes

Hoist has no usage data for a feature that does not exist, so these are assumptions to replace with measurements. They reuse the volume from chapter 09.

- 5,000 hint requests a day.
- A naive request sends every file: assume 6,000 characters of learner code, plus up to 220 characters of "Found" text, so about 6,200 characters of learner-authored content.
- The minimised request sends one file capped at 3,000 characters, plus the redacted failure: at most about 3,200 characters.

Per day, the naive design sends 5,000 × 6,200 = 31,000,000 characters, about 31 MB of learner content. The minimised one sends at most 5,000 × 3,200 = 16,000,000 characters, about 16 MB. That is roughly half.

Now apply a vendor retention period. If the contract lets the vendor keep inputs for 30 days, then at any moment the vendor holds about 31 × 30 = 930 MB of learners' code under the naive design, or 16 × 30 = 480 MB under the minimised one. Under a zero-retention arrangement (explained below), the amount held at rest is close to zero either way, and minimisation mainly protects you against the request being logged somewhere you did not expect.

The same cut also saves tokens. At roughly 4 characters per token for code and English, 3,000 fewer characters is about 750 fewer input tokens per call, or 5,000 × 750 = 3,750,000 a day.

The trade-off: when the bug is in a file the learner is not looking at, the minimised hint will be worse. For Hoist I would start with one file and the cap, and widen it only if the eval set from [Evals](08-evals.md) shows a real loss.

## Consent and defaults

**Consent** here means the learner knowingly agreeing to a specific use of their data, with a real choice to say no. For an AI feature that sends work to another company, four rules follow.

**Off by default.** The feature is opt-in: nothing is sent until the learner turns it on. Hoist's design already assumes this. The header comment of `lib/workspace/assistant.ts` says the feature is "switched off until a provider is registered", for example "from a settings toggle in a later milestone", and SPEC.md (section 3, "Out of scope", and section 5.8) asks for an off-by-default extension point.

**A clear setting.** A toggle on the settings page, with one or two sentences next to it that say what is sent and to whom, in plain words: "When this is on, the hint panel can send the task, the file you are editing and your last check result to a model provider to suggest a hint. Your name and email are not sent." The "Ask the assistant" button in `HintPanel.tsx` is a per-use action, which helps, but it is not consent on its own: a button does not explain where the data goes.

In Hoist, the natural home is the settings shape in `lib/settings/store.ts` and `SettingsSchema` in `lib/settings/schema.ts`. Every field in the schema ends in `.catch(...)` with a default, so an unreadable value falls back field by field. An `assistant` field with `.catch("off")` would mean a corrupt or missing value turns the feature off, never on. That is the direction a privacy default should fail. The hand-written `parseSettings` in `store.ts` must apply the same rule, and `tests/unit/settings-schema.test.ts` already checks that the two agree. Signed-in learners' settings sync to `users.settings`, so the choice follows them to their other devices.

**Record what they agreed to.** A boolean says "on". It does not say what text the learner saw. If you later start sending a second file, or switch vendors, the old "on" was given for a different arrangement. Store a consent version alongside the setting, such as `assistantConsent: 2`, and when the notice changes in a way that matters, ask again rather than carrying the old answer forward.

**The product works with it off.** This is the test of whether consent is real: if declining makes the hint panel useless, the learner is being pushed, not asked. Hoist passes easily: three authored hints per task, the error explanations in `lib/checker/explain-error.ts` and the solution walkthrough all work with no provider. Never move an authored hint behind the model.

Guests need a decision too. Hoist's privacy page tells guests their data stays in the browser: "None of it is sent to Hoist." A guest who turns on hints would make that false. Either offer the feature to signed-in learners only, or change the page. The first is simpler, and it gives you somewhere to store the consent version.

| Choice | Default | Works when off | Consent record | Fits |
|---|---|---|---|---|
| Opt-in setting with versioned consent | Off | Yes | Setting plus version | Sending user work to a third party |
| Opt-out setting | On | Yes | Setting only | Low-risk processing users would expect |
| Per-use confirmation only | Off until clicked | Yes | None | One-off actions on content the user picks |
| No choice | On | Not applicable | None | Processing the product cannot work without |

For a feature that sends learners' code to a model vendor, only the first row is defensible.

## Vendor terms

Once data reaches the vendor, the contract decides what happens to it. You will not change most of it, but you must read the version that applies to your account and model. Marketing pages summarise; the contract and data processing terms bind.

A few terms first. A **processor** is a company that handles data on your behalf, under your instructions. A **sub-processor** is a supplier the processor itself uses, such as the cloud provider that hosts its servers. **Zero data retention** is an arrangement, offered by some vendors under some conditions, where the vendor does not store inputs and outputs after the response is returned, apart from narrow exceptions the contract lists.

| Question | Why it matters | Where to find the answer |
|---|---|---|
| How long are inputs and outputs kept? | Sets the size of row 4 in your map | Data retention terms; account settings |
| Is a zero-retention option offered, to whom, and for which models? | Can shrink row 4 to almost nothing | Contract, sales terms, model documentation |
| Is your data used to train or improve models? | Training turns a temporary copy into a lasting influence | Commercial terms, which often differ from consumer terms |
| Who are the sub-processors, and how are you told about changes? | Row 5 of your map | Published sub-processor list |
| Where is the data processed and stored? | Residency promises you have made | Regional processing options |
| Who at the vendor can read your data, and when? | Abuse review and support access | Security and trust documentation |
| What happens to your data when the contract ends? | Your exit plan | Contract |
| Are there age limits on end users? | Younger learners | Usage policy |

Do not assume the answers are the same across one vendor's products: retention can differ between models, and between the vendor's own API and a cloud platform that resells it. For example, the Claude API documentation states that some of Anthropic's most capable models require 30-day data retention and are not available to an organisation set to zero data retention unless Anthropic expressly authorises it, and that on the cloud platforms that resell the models, retention requirements are set by each platform. So the choice of model can change your retention terms. That fact belongs in the design doc next to the model choice, checked against current documentation, not memory.

Two more features change what the vendor holds. **Prompt caching** keeps a processed prompt prefix on the vendor's side so that a repeated prefix is cheaper and faster; on the Claude API, a cached prefix lives for 5 minutes by default, with a one-hour option. **Batch processing** holds your requests and their results until you collect them. Both are good engineering, but both are storage, so put them on the map. The simplest rule is to keep personal data out of the stable, cached part of the prompt: for a hint, the authored task text and instructions are cacheable, and the learner's file comes after them.

Write down what you found, with the date and document version, in `DECISIONS.md` or your design doc. "We checked the terms in October 2026" can be revisited. "The vendor keeps nothing", with no source, cannot.

## Your own logs and eval sets

[Observability and tracing for model-backed features](09-observability-for-model-features.md) sets the rules for call records and transcripts: records without content by default, transcripts only with consent, sampled, redacted, kept for a short fixed time such as 30 days, and readable by fewer people than can read records. This section adds the governance view. Transcripts are **personal data**, meaning any information about a person who can be identified. That is true even with names removed, because a learner's code, comments and mistakes, together with timing and an account key, identify them.

The copy that gets forgotten is the eval set. An **eval set** is a collection of inputs, often with expected outputs, used to test the feature on every change. The best cases come from real learners' code. An engineer copies a transcript into a fixture file and commits it. Git history is the worst place for personal data: every clone has a copy, and removing it means rewriting history everywhere.

Four rules keep eval sets under control.

1. **Never commit raw learner data to the repository.** Hoist's existing test data, such as the practice families checked by `tests/unit/practice-catalog.test.ts`, is authored content. Keep it that way. Real learner cases go in a separate store with access control.
2. **Keep the source.** Every case drawn from a real learner carries a pseudonymous key for that learner and the date it was taken, so a deletion request can find it.
3. **Prefer rewriting to copying.** Often the useful part of a real case is the shape of the bug, not the learner's exact code. An engineer can write a new case with the same bug in authored code, and then the original can be deleted. The rewritten case can live in the repository.
4. **Give the store a lifetime.** Real cases older than, say, a year are reviewed: rewritten as authored cases, or deleted.

Access deserves its own rule. Fewer people should read transcripts and eval cases than read call records, every read should be logged, and the access list should be reviewed on a schedule. A model-backed feature makes it easy to put user text in front of many engineers, graders and contractors. Decide who, on purpose.

## Deletion and export

When a learner deletes their account, the deletion must reach every copy on the map that you control, and your privacy notice must be honest about the ones you do not.

Today, the `DELETE` handler in `app/api/account/route.ts` checks the session and the password with `verifyPassword`, then calls `deleteUser` (`lib/auth/accounts.ts`), which deletes the `users` row. Every table that references `users` in `lib/db/schema.ts` does so with `onDelete: "cascade"`, so sessions, completions, saved code, review cards, achievements and certificates go with it. The settings page then clears the device copy. That is a good design for the main database.

An AI feature adds copies the cascade cannot reach:

| Copy | Reached by the cascade? | What deletion needs |
|---|---|---|
| Consent setting in `users.settings` | Yes; it is a column on `users` | Nothing extra |
| Call records | No, if stored outside SQLite as chapter 09 recommends | Records carry no content; if they carry a pseudonymous learner key, delete or re-key them |
| Transcripts | No | A delete by learner key, called from the account deletion path |
| Eval cases from this learner | No | A delete by learner key, or confirmation that they were rewritten as authored cases |
| Vendor logs | No | Nothing you can call; covered by the vendor's retention period, which the notice must state |
| Vendor cache and batch results | No | Short lifetimes; collect and discard batch results promptly |

Write the extra deletes as one function, called from the same place as `deleteUser`, and test it: create a learner, generate a transcript and an eval case for them, delete the account, and assert that nothing with their key remains. [Privacy, compliance and the data lifecycle by design](../08-system-design/26-privacy-compliance-and-data-lifecycle.md) covers backups, logs and the rest of the general list, and [Exercise 33](../07-practice/33-design-a-data-deletion-pipeline.md) asks you to design the pipeline.

Be precise about the vendor row. You cannot delete what the vendor holds, but you can know how long it lasts. "Our model provider deletes this text within 30 days" is honest if your contract says 30 days. "Deleting your account deletes everything" is not.

**Export** is the other half. A learner who asks what you hold about them should get all of it. Hoist's export in `app/settings/SettingsView.tsx` (`downloadExport`) builds a JSON file from the device's own copy, through `exportSnapshot` in `lib/progress/local.ts`, plus the account details and settings. Transcripts kept on the server are not on the device, so they would not be in that file. If you keep transcripts, either add them to the export through a server route, or make sure a manual request can return them, and say on the privacy page which one applies.

## Regions and residency

**Data residency** is a commitment about the country or region where data is stored or processed. It matters when your users, your contracts or the law in some places expect data to stay in a region, and when you have already promised it.

A model call can quietly break a residency promise: your database sits in one region while the vendor serves the request wherever it has capacity. So add a column to your data-flow map: for every hop, which region.

Vendors differ here. Some offer regional endpoints, some a per-request setting, some neither. On the Claude API, for example, an `inference_geo` request parameter pins the geography where inference runs, the response's usage data reports where it actually ran, and the option is available on Anthropic's own API but not through every cloud platform that offers the models. Regional processing can also cost more. Check current pricing in the vendor's documentation rather than assuming.

| Option | Privacy benefit | Cost |
|---|---|---|
| Global processing, no pin | None beyond the contract | Lowest price and the most capacity |
| Pin to one region per request | Data processed where you said | Possibly a higher price; fewer models; less capacity during an outage |
| Route by user region | Each learner's data stays in their region | Two configurations, two sets of evals, harder debugging |
| Run a model yourself in your region | Data never leaves your infrastructure | You operate the model; see [Model operations for app teams](19-model-operations-for-app-teams.md) |

Hoist today is one Next.js app with one SQLite file at `./data/hoist.db` (SPEC.md, section 4), and it makes no residency promise. The right first step is not to pin anything, but to record where the vendor processes data and say so on the privacy page. Pin when a promise, a school contract or a law requires it. [Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md) covers the rest of the system's side of this.

## Younger users and education

Learning products have younger users. Hoist teaches JavaScript from zero, and the research notes in SPEC.md (section 2) say the product Hoist is modelled on is aimed at "students, professionals, hobbyists and AI-assisted coders". Expect students, and expect some of them to be children.

This section makes no legal claims, because the rules differ by country and change over time. What you can say as an engineer is that many places set extra rules for children's personal data, and some set further rules for data collected through schools. The terms of many model vendors also set a minimum age for end users, or extra conditions for products used by minors. Hoist's terms page states no minimum age today. Together, those facts mean a model feature in a learning product needs legal review before launch, not after.

Engineering choices that help, whatever the review concludes:

- **Stricter defaults for everyone.** If you cannot know a learner's age, design as if some are young: off by default, no transcripts without separate consent, no free-text chat, short retention.
- **Narrow outputs.** The `AssistantProvider` interface returns one hint string, not a chat. Keep that shape; it carries less risk than open conversation.
- **No profiling.** Do not use transcripts to build learner profiles, rank learners or market to them.
- **School deployments are different.** When a school signs up its students, the school often decides which tools are allowed, and its contract may forbid sending student work to third parties at all. Make the feature switchable per organisation; [Exercise 32](../07-practice/32-design-school-tenancy.md) designs school tenancy.
- **Write the questions down for the reviewer.** Hand the lawyer the data-flow map, the field table, the vendor's terms and specific questions, such as "Can a learner under the vendor's minimum age use this feature at all?"

## Updating the privacy notice

SPEC.md, section 5.19, says the privacy and terms pages must "describe what this app actually stores" and carry a notice that they need legal review before public launch. `components/legal/LegalPage.tsx` renders that notice on both pages, and DECISIONS.md records the choice under milestone 11 ("Legal pages are original and honest, and say they are drafts"). The same standard applies to an AI feature: the page must describe what the feature actually sends, and the change ships in the same pull request as the feature.

Read `app/privacy/page.tsx` against the data-flow map and find each sentence that would become false or incomplete:

| Current text on the page | Why it changes |
|---|---|
| Guest data: "None of it is sent to Hoist." | False for a guest who turns on hints, unless the feature is for accounts only |
| Code "is not sent to Hoist's server unless you are signed in, and then only to save it to your account" | Code is now also sent to generate a hint, and onward to a provider |
| "No requests to other sites" | Still true for the browser if the server makes the vendor call; say so explicitly |
| "No selling or sharing of your data." | Sending to a processor is not selling, but a reader can fairly call it sharing; reword the line and name the provider's role |
| Delete removes "every row that belongs to it" | True for Hoist's rows; add the vendor's retention period |
| "Last updated 2 October 2026" | Changes with the text |

Then write the new section. Keep it short and specific: what is sent, what is not, to whom, how long they keep it, whether it is used for training, where it is processed, and how to turn it off. Here is an illustrative draft, with placeholders for facts you must take from the contract:

> **Hint assistant (optional).** If you turn on "Hint assistant" in Settings, asking for a hint sends the task text, the file you are editing (up to 3,000 characters), your last check message and the hints you have already seen to [provider], which writes a suggestion. Your name, email address and account id are not sent. [Provider] keeps this text for [period] and [does / does not] use it to train models. It is processed in [region]. Hoist does not keep the text of your requests unless you attach it to a report. The setting is off until you turn it on, and hints, error help and solutions work without it.

Every bracket is a fact someone must verify. If you cannot fill one in, you are not ready to ship.

## What I would choose for Hoist

If Hoist turns on a hosted hint provider, I would ship it with:

- **Accounts only, opt-in,** through an `assistant` setting that falls back to `"off"`, plus a consent version.
- **A server route as the only caller of the vendor,** with `minimise` as the only path into the prompt: the active file capped at 3,000 characters, redacted, no identifiers, and a rotating pseudonymous key only if the vendor requires one.
- **The shortest retention the chosen model allows,** zero retention if it is available for that model on our account, with the answer and its source recorded in `DECISIONS.md`.
- **No transcripts at launch** beyond those attached to reports, as chapter 09 recommends, and **no learner data in the repository's eval fixtures**.
- **One deletion function** that removes transcripts and eval cases by learner key, called alongside `deleteUser`, with a test.
- **The privacy page change in the same pull request,** and legal review before the toggle is visible to anyone.

**Why:** the vendor's copy stays at about half the naive size, or near zero with zero retention, and every copy Hoist controls is deletable. **What it gives up:** guests get no assistant, hints may be weaker when the bug is in another file, and the most capable models may be ruled out if they require retention we choose not to accept. **When I would change it:** widen the file cap when evals show a measured quality loss, and add guests when there is a consent design for browser-only users that the legal review accepts.

## Key takeaways

- Calling a hosted model sends user data to another company, so start with a data-flow map that lists every hop and store with its owner, lifetime and deletion path.
- Send the minimum: choose fields first, cap and redact second, never send user ids, and enforce it in one tested function on the server.
- Make the feature opt-in with a clear setting that fails toward off, record which version of the notice the learner agreed to, and keep the product fully usable without it.
- Read the vendor's actual terms for your model and account (retention, training, sub-processors, regions, age limits) and write down what you found and when.
- Transcripts and eval sets are personal data: keep them out of the repository, tag them for deletion, limit who reads them, and update the privacy notice in the same change as the feature.

## Try it

Take Hoist's hint feature, as it would work with a hosted provider, and spend about 45 minutes on paper.

1. Draw the data-flow map from the learner's browser to the vendor and back, including your server, request logs, call records, transcripts and eval set. For each hop, write the owner, the region if known, and the lifetime.
2. Open `lib/workspace/assistant.ts` and list every field of `AssistantContext`. For each, write one of: sent as is, sent after a transformation (say which), or never sent. Then list every item kept on Hoist's side after the call, and for how long.
3. For every kept item, write how account deletion reaches it. Start from the `DELETE` handler in `app/api/account/route.ts` and mark any copy that the cascade in `lib/db/schema.ts` does not reach.
4. Draft the paragraph `app/privacy/page.tsx` would need, leaving brackets for any vendor fact you have not verified, and list the existing sentences on the page that would become false.

Then swap with a colleague and ask them to find one copy of learner data your map missed.

## Senior signals

- Before discussing models or prompts for a new AI feature, they produce a data-flow map with an owner, lifetime and deletion path for every copy, and they treat a missing deletion path as a blocker.
- They can say exactly which fields leave the system and point to the test that proves nothing else does, including that no user id reaches the vendor.
- They read the vendor's terms for the specific model and account, record the findings with a date in the decision log, and ship the privacy notice change in the same pull request as the feature.

---

Next: [Designing products around uncertainty](15-designing-products-around-uncertainty.md)
