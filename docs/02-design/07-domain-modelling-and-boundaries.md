# Domain modelling and boundaries

> **Reading time:** 20 minutes
> **Prerequisites:** [Designing for change](01-designing-for-change.md), [Data modelling and schema design](02-data-modelling-and-schema-design.md)
> **Summary:** Find the real concepts of a product, name them precisely, group them into bounded contexts with clear owners, and notice when a boundary is leaking.

## A vocabulary problem in disguise

When code becomes hard to change, people usually blame the structure: the wrong folders, a class that is too big, an import that points the wrong way. Those are real problems. But if you trace them back, many of them start earlier, with words.

Here is how it happens. Two parts of a product use one word for two different things. Or they use two words for one thing. Nobody writes this down, so each part builds its own idea of what the word means. Then one part needs something from the other, reaches across, and takes more than it needed, because it could not say precisely what it wanted. That reach is where a boundary starts to leak.

The domain is the part of the world your product is about. For Hoist it is learning JavaScript by reading, writing and checking code. A domain model is the set of concepts in that domain, their names, the rules they follow and how they relate. It is not a database schema and it is not a folder layout. It comes before both. [Data modelling and schema design](02-data-modelling-and-schema-design.md) covers how to turn concepts into tables, keys and migrations. [Designing for change](01-designing-for-change.md) covers how to hide decisions inside modules and which way dependencies should point. This chapter covers the step before either: deciding what the concepts are and where each one lives.

## Words first: a shared language

Start by listing the nouns the product uses and writing one sentence for each. People who practise domain-driven design call the result a ubiquitous language: one set of terms that product people, engineers and the code all use with the same meaning. You do not need the name. You need the list.

Hoist has good sources for it. `SPEC.md` section 7 defines the content types, and `lib/content/schemas.ts` turns them into Zod schemas. The progress side is described in `lib/progress/types.ts` and in the tables in `lib/db/schema.ts`. Reading those four files gives you this glossary.

| Term | Meaning in Hoist | Where it is defined |
|---|---|---|
| Track | An ordered list of lessons and projects on one theme | `TrackSchema` in `lib/content/schemas.ts` |
| Lesson | One teaching unit: sections, then a quiz. Id `<track>/<lesson>` | `LessonSchema` |
| Section | One part of a lesson, either `explain` (prose and an optional example) or `exercise` | `SectionSchema` |
| Exercise | A checked activity inside a lesson. Six types: code, predict, fix, order, choice, blanks | `ExerciseSchema` |
| Project | A build made of steps, `guided` or `capstone`, with starting and solution files | `ProjectSchema` |
| Step | One stage of a project: intro, concept, practice or recap. Holds `filesAfter` | `StepSchema` |
| Task | A checked instruction inside a project step. Id `<project>/<task>` | `TaskSchema` |
| Challenge | A standalone function problem with visible and hidden tests | `ChallengeSchema` |
| Practice family | An authored problem template. There are 300 | `PracticeFamily` in `lib/practice/metadata.ts` |
| Practice variant | One of 60 generated versions of a family. Id `practice-<family>-<NNN>` | `lib/practice/selection.ts` |
| Review card | A quiz question or predict exercise in the learner's spaced review deck | `ReviewCard` in `lib/progress/types.ts` |
| Completion | The fact that a learner finished one item, with the XP it earned | `Completion` |
| Reveal | "Show solution" used before the item was completed. It halves the XP later | `Reveal` |
| Saved code | The learner's current files for a project, exercise, challenge or snippet | `SavedCode` |

A table like this takes perhaps twenty minutes to build. It is worth the time, because writing one sentence per word shows you where the words overlap.

### Near-synonyms that confuse newcomers

These are the pairs a new engineer on Hoist mixes up. Each one is a place where a bug or a leak could start.

| Words | What a newcomer assumes | What is true in the code |
|---|---|---|
| Challenge and practice variant | Two separate features with separate records | A practice variant is built as a `Challenge` (`PracticeChallenge extends Challenge` in `lib/practice/types.ts`; `lib/practice/catalog.ts` builds each one with `track: "practice"`). Its reveal and completion use item type `"challenge"`. Only the shape of the id tells them apart (`isPracticeId` in `lib/progress/practice-ids.ts`) |
| Exercise and task | The same thing in two places | Both are checked work, but an exercise lives in a lesson section and a task lives in a project step. They have different ids, different completion types and different checker entry points (`runExercise` and `runTask`, exported from `lib/checker/index.ts`) |
| Section (content) and section (completion) | The completion means the learner finished any section | A `"section"` completion means an explain section was read. It earns 0 XP and its id is `<track>/<lesson>#<index>`. Exercise sections are recorded as `"exercise"` completions instead |
| Review card and review completion | One record | The card holds the schedule. Each answer also writes a `"review"` completion with id `<cardId>@<day>`, worth 2 XP, so the day counts toward the streak (`lib/progress/review.ts`) |
| Quiz, predict, order | Each has one meaning | "Predict" is an exercise type, a review card kind and a Studio mode. "Quiz" is part of a lesson, a completion type, a review card kind and a Studio mode. "Order" is an exercise type and a Studio mode (`StudioModeId` in `lib/studio/types.ts`) |
| Concept | One thing | A lesson's `concepts` field is a list of tags. A Studio concept is one of 600 authored teaching packs under `content/studio` |

None of these overlaps is a mistake. Reusing the `Challenge` shape for practice let the challenge solver, the checker and the progress store serve 18,000 variants (300 families × 60) with no new storage. But each overlap is a decision someone made, and the next engineer needs to know it was made on purpose.

### Drift shows up as repeated lists

Vocabulary drift is easy to find once you look for repeated lists. Hoist lists completion item types in three places:

- `COMPLETION_ITEM_TYPES` in `lib/db/schema.ts` has nine values, including `"step"`.
- `ITEM_TYPES` in `lib/progress/sync-schema.ts` has eight. It has no `"step"`.
- The `ItemType` union in `lib/progress/types.ts` also has eight, with no `"step"`.

Nothing breaks today, because the sync schema rejects `"step"` before it reaches the database. But the database allows a word the rest of the system does not use. A newcomer reading only the schema would believe steps can be completed. When you find a list like this, decide which copy is the source and derive the others from it, or at least write a test that compares them.

## Entities, values and invariants

Once you have the words, sort them. Three ideas help.

An entity is something with an identity that lasts while its attributes change. A learner's saved code for one project is the same saved code after they edit `main.js`. You find it again by its identity, not by its contents.

A value is defined entirely by its attributes. Two values with the same attributes are interchangeable, and you replace a value rather than change it. A local day such as `2026-10-16` is a value. So is a `Files` map from path to source, a `Case` with `args` and `expected`, and a single check such as `{ type: "output", ... }`.

An invariant is a rule that must always be true. Invariants are the reason the model exists. If nothing had rules, you could store everything as loose JSON.

Here is how Hoist's progress concepts sort out.

| Concept | Kind | Identity | Invariants |
|---|---|---|---|
| Completion | Entity | (user, item type, item id) | At most one per identity. A merge keeps the highest XP and the earliest `completedAt`, and `solutionRevealed` never goes from true back to false (`lib/progress/merge.ts`) |
| Saved code | Entity | (user, scope, scope id) | Every file has its own change time in `fileUpdatedAt`, and `updatedAt` is the newest change. A merge picks the newer copy of each file, not of the whole row |
| Review card | Entity | (user, card id) | `box` is 1 to 5. `dueOn` is a local day, set from the answer day plus 1, 3, 7, 14 or 30 days for the card's box (`BOX_INTERVALS` in `lib/progress/review.ts`) |
| Activity day | Entity | (user, day) | Totals are the sum over devices, and minutes never exceed 1,440 |
| Local day, files map, box number, check | Value | None | Each must be well formed, which the Zod schemas check |

Two points are worth noticing.

First, the same thing can be an entity in one place and a value in another. A lesson is an entity inside the content system: it has a slug, it gets edited, it has a history in git. Inside the progress system it is just an id and a title, carried around as a value. Progress never edits a lesson. Recognising this is the first hint that content and progress are different contexts.

Second, the invariants on saved code came from the domain, not from the database. The spec says the merge keeps "the most recently edited code per file". That sentence is a rule about files, so the model needs a time per file. The `file_updated_at` column exists because someone read the rule carefully (the schema chapter shows why one time per row is not enough). If you model the domain first, the schema change shows up before the bug does.

## Aggregates: what must change together

Some invariants span more than one entity. An aggregate is a group of entities and values that you treat as one unit for changes. You load it whole, change it, check its rules, and save it whole. The boundary of an aggregate is the boundary of a transaction: everything inside changes together or not at all.

In Hoist, one learner's progress is the aggregate. `ProgressData` in `lib/progress/types.ts` holds six lists: completions, saved code, activity, reveals, review cards and achievements. They belong together because their rules reach across each other:

- An achievement is a predicate over completions, activity and reveals (`lib/progress/achievements.ts`). If a completion is saved but the achievement it unlocked is not, the learner sees a state that never existed.
- A reveal changes how much a later completion is worth, even when the two happen on different devices.
- An activity day's XP must agree with the completions earned that day.

`applySync` in `lib/progress/server.ts` follows the aggregate pattern closely. It loads the learner's rows with `loadProgress`, merges the incoming events and snapshot, computes new achievements against the merged result, and then calls `saveProgressDiff`. That function writes every changed row for that one learner inside a single `db.transaction`. Here is the shape of it.

*Illustrative sketch, simplified from `lib/progress/server.ts`. The helper names are invented; the real function writes each table's upsert inline.*

```ts
export function saveProgressDiff(db: Db, userId: string, before: ProgressData, after: ProgressData) {
  db.transaction((tx) => {
    for (const c of changed(before.completions, after.completions, completionKey)) upsertCompletion(tx, userId, c);
    for (const c of changed(before.savedCode, after.savedCode, codeKey)) writeCode(tx, userId, c);
    for (const a of changed(before.activity, after.activity, (r) => r.day)) upsertActivity(tx, userId, a);
    // ...reveals, review cards and achievements, all in the same transaction
  });
}
```

Notice what the transaction does not include: any other learner. There is no rule in Hoist that links one learner's completions to another's. So no transaction ever needs to span two learners. That is a strong property. It means progress could one day be split by user across several databases without breaking a single invariant.

Notice also what sits just outside. `applySync` deletes code rows and records the matching tombstones in `code_deletions` before it calls `saveProgressDiff`, and it merges settings with `mergeSettings`. Those writes are not in the same transaction. Is that a problem? A reviewer should ask. The answer here is that each of them is idempotent: if the server stops halfway, the device never receives the `applied` ids, so it sends the batch again, and the replay reaches the same end state. That is an acceptable design, but it is a choice, and it deserves a comment next to the code.

### How big is the aggregate?

Loading the whole learner on every sync is simple and makes the merge rules easy to get right. It also costs something. Here is an estimate for a learner who has done everything. The content counts come from loading the current curriculum; the per-row sizes and usage numbers are assumptions, so treat the result as a rough figure.

Completions, one per item:

- explain sections 225 + exercises 500 + quiz questions 455 + lessons 91 + project tasks 423 + projects 39 + challenges 300 = **2,033**
- review answers, assuming 10 a day for a year: 10 × 365 = **3,650**
- total about **5,700** rows; at about 120 bytes each, 5,700 × 120 ≈ **0.7 MB**

Other rows:

- review cards: 455 quiz + 93 predict = 548 cards × about 150 bytes ≈ **0.08 MB**
- activity days: 365 × about 150 bytes ≈ **0.05 MB**
- saved code: 39 projects + 500 exercises + 300 challenges = 839 rows, at about 1.5 KB of files each ≈ **1.3 MB**

That is about **2.1 MB** per load. `changed()` turns both the before and after rows into JSON strings to compare them, so a sync handles roughly 4 MB of strings. If the server produces JSON at 100 to 400 MB per second, that is about 10 to 40 ms of CPU for this heaviest learner.

Now multiply. Say 1,000 learners are active at once and each syncs every 30 seconds. That is 1,000 ÷ 30 ≈ 33 syncs per second. If every one of them were the heaviest learner, 33 × 30 ms ≈ 1 second of CPU per second: one core fully busy. A typical learner is far smaller, perhaps a tenth of that, which brings the load to about 10% of a core.

The trade-off for Hoist: keep the whole learner as one aggregate and load it on every sync. Correct merges matter more than CPU, and the numbers are comfortable for a single server at today's scale. If the largest learners become a problem, do not split the aggregate first. Look for the part that the cross-entity rules do not need. Saved code is the obvious candidate: it is the largest part and, as far as `achievements.ts` shows, no achievement reads it. Saved code could be loaded only when a batch contains code. That keeps every invariant and removes most of the bytes.

## Bounded contexts in Hoist

A bounded context is a part of the system inside which every term has exactly one meaning and one owner. Across a boundary, the same word may mean something different, and the two sides must translate. A context map is a picture or table of the contexts and how they relate.

You can build Hoist's context map from the `lib/` folders and their imports. This table comes from reading the code, including a search for every `@/lib/<folder>` import that crosses from one folder to another.

| Context | Code | Owns | Talks to others by |
|---|---|---|---|
| Content | `lib/content`, `content/` | Tracks, lessons, projects, challenges, glossary terms, cheat sheets. The Zod schemas | Publishes its schemas and types. Its validator (`execution.ts`, `host.ts`) calls the checker at build time |
| Execution and checking | `lib/runner`, `lib/checker` | Nothing stored. Run requests, run results, check results | Reads check and exercise types from `lib/content/schemas.ts`. The checker reads the runner's result types and its `format` and `serialize` helpers |
| Learning progress | `lib/progress` | Completions, saved code, activity, reveals, review cards, achievements, certificates (IndexedDB on the device, SQLite on the server) | Reads a `ContentIndex` built on the server. `sync.ts` uses `lib/auth/client` for the session |
| Identity | `lib/auth` | Users, sessions, password resets | A session cookie. Imports only `lib/db` |
| Entitlement | `lib/access` | No table of its own | `canAccess(item, user)` is a pure function over an item's `access` and the user's `plan`. `server.ts` reads the session cookie |
| Studio | `lib/studio` | Its own device store, `hoist:studio:v1` in localStorage: bookmarks, notes, attempts, drafts | Imports nothing from other `lib` contexts. Search reads its mode list |
| Practice | `lib/practice` | 300 families and the builders for their variants | Shapes each variant as a content `Challenge`. Uses `seededHash` from `lib/challenges/daily` |
| Search | `lib/search` | A build-time index, `public/search-index.json` | Reads content, challenge filters and Studio modes when the index is built. The app only reads the file |

The relationships fall into three kinds.

**A shared kernel.** Content, runner and checker share a small set of types: `Check`, `Exercise`, `Files` and the run result. Changing them means changing all three together. That is fine for a small, stable set of types, and it is why `lib/content/schemas.ts` deserves careful review.

**A published language.** Progress never imports the content model into the browser. Its client code reads a `ContentIndex`, a deliberately small description of the curriculum built on the server by `buildContentIndex` in `lib/progress/content-index.ts`. The file's own comment states the intent: the client never loads content modules for it.

**A snapshot.** Search does not call anything at run time. A script reads the other contexts once and writes a file. This is the loosest relationship possible, and it suits data that only changes when the site is built.

One relationship stands out when you draw the map. `lib/content` imports `lib/checker`, and `lib/checker` imports `lib/content`. At run time this is harmless, because the validator only runs at build time. But it tells you that `lib/content` is really two things: the content model, which everyone depends on, and the content validator, which depends on the checker. The section on splitting comes back to this.

## Translating at the edges

When one context needs something from another, it has two options. It can import the other context's model directly, or it can define its own small model and convert at the edge. The code that converts is called an anti-corruption layer. The name says what it protects against: the other side's concepts spreading into your code, so that their changes become your changes.

Hoist's dashboard needs three facts about a practice variant: its family's title, its difficulty, and which variant comes next. The practice context knows all of this and much more: descriptions, concept tags, and the builders that generate tests and solutions.

The translation has two halves.

On the server, `practiceFamilyIndex()` in `lib/progress/practice-index.ts` reads the practice metadata and keeps only what progress needs:

```ts
export function practiceFamilyIndex(): Record<string, IndexedPracticeFamily> {
  return Object.fromEntries(
    PRACTICE_FAMILIES.map((f) => [f.id, { title: f.title, difficulty: f.difficulty }]),
  );
}
```

`lib/progress/server-index.ts` attaches that table to the content index as `practiceFamilies`, and `app/dashboard/page.tsx` passes the index to the client as a prop.

On the client, `lib/progress/practice-ids.ts` reads practice ids without importing anything from `lib/practice`. It parses the id with its own regular expression, keeps its own `PRACTICE_VARIANTS = 60`, and looks up the family in the table. Progress now has its own small model of practice, in its own words.

This costs something. The id pattern and the number 60 now exist in two places. If the practice context changed either one, progress would quietly disagree. Hoist pays for that duplication with a test: `tests/unit/practice-ids.test.ts` checks, for every family at variants 1, 2, 30 and 60, that the progress helpers return the same family, variant and next id as `lib/practice/selection.ts`. A translation layer without a test like this is a second source of truth that will drift.

How much smaller is the translated model? Measured on the current 300 families:

| Shape | JSON size | Gzipped |
|---|---|---|
| Full `PRACTICE_FAMILIES` list | 64,097 bytes | 11,551 bytes (about 11.3 KiB) |
| Compact `practiceFamilies` table | 23,345 bytes | 5,008 bytes (about 4.9 KiB) |

The compact table keeps only two fields per family, which more than halves it after compression. `DECISIONS.md` records the same figure: about 5 KiB gzipped in the page data.

## A leaking boundary, found

The translation above was not designed up front. It was a fix, and the story of how the leak was found teaches more than the fix does.

In October 2026 an app review went through Hoist's core learner flows. `PROGRESS.md`, in the section "App review — core learner flows", records 26 bugs fixed. One of them was not a bug a learner could see. `lib/progress/achievements.ts` and `lib/progress/dashboard.ts` imported `lib/practice/selection`. They used it for small things: to tell whether an id was a practice variant, to find its family's difficulty, and to compute the next variant.

But `selection.ts` imports `lib/practice/metadata.ts`, which holds all 300 families. The dashboard runs in the browser, so the bundler followed the imports and put the entire family list into the dashboard's first-load JavaScript. Progress had reached into practice for three facts and pulled in the whole context with it.

The fix was the translation described in the previous section. The result, recorded in the same table: `/dashboard` first-load JavaScript went from 202.5 to 190.5 KiB gzipped. That is 12.0 KiB less, which agrees closely with the 11.3 KiB gzipped size of the full family list measured above. The 4.9 KiB table now travels in the page data instead. That is not free, but it is data rather than code. The browser does not have to parse and compile it as JavaScript, and it contains only the fields the dashboard uses.

The same leak appeared again in the Studio and practice review the same day. `/studio` used the practice metadata for two counts, and `/practice/[id]` used it to find the next and previous variant. Both now receive values computed on the server. `/studio` went from 211.6 to 200.8 KiB and `/practice/[id]` from 213.6 to 201.7 KiB.

There is a subtle lesson in where the leak did not happen. `components/studio/StudioIntro.tsx` imports `PRACTICE_FAMILIES` directly, to show how many variations exist, and it is rendered on the dashboard page. That import is fine. `StudioIntro` is a server component, so the list is read on the server and only a number reaches the browser. The same import line is harmless in one file and a leak in another. Where code runs is part of the boundary.

How could the leak have been caught before a review? Hoist's ESLint configuration has no rule about imports between contexts today. A rule like the one below would make the boundary visible in every pull request.

*Illustrative sketch, not code from the repository.*

```js
// eslint.config.mjs: progress may only see practice through the translation file.
{
  files: ["lib/progress/**/*.ts"],
  ignores: ["lib/progress/practice-index.ts"],
  rules: {
    "no-restricted-imports": ["error", {
      patterns: [{ group: ["@/lib/practice/*"], message: "Use lib/progress/practice-ids.ts." }],
    }],
  },
}
```

A size budget per route catches the symptom. A rule like this catches the cause.

## When to split a context, and when not to

Drawing a context map makes you want to split things. Sometimes that is right. Often it is not. These are the signals to weigh.

| Signal | Split? | Hoist example |
|---|---|---|
| One word means two things inside one folder | Yes, or rename | If "challenge" meant both an authored challenge and a practice variant inside `lib/challenges`, it would need splitting. It does not: practice has its own folder |
| Two parts change for different reasons, at different times | Usually yes | The content model changes when the curriculum changes. The validator changes when checking changes. Today both live in `lib/content` |
| One part must run somewhere the other must not | Yes | Practice metadata must stay on the server for the dashboard. The translation layer exists because of this |
| The parts share an invariant that needs one transaction | No | Achievements and completions both live in `lib/progress`. Splitting them would turn one transaction into a coordination problem |
| The folder is just large | No | `lib/practice` is about 9,500 lines, most of it family builders. Size alone is not a boundary |
| The translation would cost more than the coupling | No | Runner and checker share run-result types directly. A translation layer between them would add code and protect nothing |

The candidate in that table is `lib/content`. Moving `schemas.ts` and its base types into a leaf module that imports nothing from other contexts, and keeping the validator separate, would remove the two-way dependency between content and checker at the folder level. It would also make the shared kernel obvious: one small set of files that three contexts agree on. That change is cheap and safe, because it moves files without changing behaviour. A split that would cut through an aggregate, such as moving achievements out of progress, is neither.

When you are unsure, wait. A boundary drawn too early is expensive to move, because every import and test has to follow it. A boundary drawn after you have seen two or three changes cross it is usually in the right place. When a split is large enough to need agreement first, write it up as described in [Writing design docs and ADRs](06-design-docs-and-adrs.md).

## The same idea, one level up

Everything in this chapter applies to code inside one deployed application. The same reasoning applies when the pieces become separate services. A service boundary is a bounded context with a network between its two sides. An aggregate becomes the unit you can keep consistent without a transaction that spans services. A translation layer becomes an API contract. [Service boundaries and contracts](../08-system-design/07-service-boundaries-and-contracts.md) takes that step. If you can draw a clean context map for a single application, you already know most of what decides where services should split.

## Key takeaways

- Model the domain before the schema and the folders: list the concepts, write one sentence for each, and find the words that overlap.
- Sort concepts into entities, which have lasting identity, and values, which are defined by their attributes. Then write down the invariants, because they are why the model exists.
- An aggregate is what one transaction must protect. In Hoist it is one learner's progress, and `saveProgressDiff` writes it inside one transaction.
- A bounded context gives each term one meaning and one owner. Contexts relate through a shared kernel, a published language or a snapshot, and each has a cost.
- A leak is one context reaching into another's internals for a few facts. Fix it with a small translation at the edge, and pin the translation to the source with a test.

## Try it

Draw Hoist's context map from the code, in under an hour. Use the eight contexts in this chapter as a starting point. For each `lib/` folder, list every import that names another context's folder (a search for `from "@/lib/` in each folder is enough). Draw each context as a box and each cross-context import as an arrow. Then mark every arrow as one of three things: **fine** (a shared kernel or a published language, used on purpose), **translation needed** (one side uses a few facts from a large model), or **leak** (the import carries code or data into a place it should not run). For each "translation needed" or "leak", write two sentences: what the importing side really needs, and what a translation would look like. Finish by checking one arrow you marked "fine" against a route's bundle, to see whether it really is.

## Senior signals

- They notice when a word is used two ways in one conversation or one file, and they ask for it to be renamed or defined before code depends on it.
- They can say what one transaction must protect in a system, and they question any write that sits outside it until they know why it is safe.
- When a module reaches into another context, they ask what the caller really needs, replace the import with a small translation, and add a test that keeps the two sides in step.

---

Next: [Registries and plugin contracts](08-registries-and-plugin-contracts.md)
