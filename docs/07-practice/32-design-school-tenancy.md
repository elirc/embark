# Exercise 32: Design a tenancy model for schools

> **Level:** 4 Design
> **Time:** 10 to 15 hours
> **Draws on:** [Security and multi-tenancy at scale](../08-system-design/11-security-and-multi-tenancy.md), [Domain modelling and boundaries](../02-design/07-domain-modelling-and-boundaries.md), [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md), [Data at scale](../08-system-design/03-data-at-scale.md), [Exercise 15: Design a rate limiter](15-design-a-rate-limiter.md), [Multi-tenant SaaS architecture](../08-system-design/23-multi-tenant-saas-architecture.md)
> **Summary:** Let schools run classes on Hoist: teachers see their learners' progress, schools pay once for many seats, and no school can ever read another's data, without breaking personal accounts or the guest merge.

## Goal

Write a system design doc, from the [system design doc template](../templates/system-design-doc.md), that adds schools to Hoist as **tenants**: organisations whose data must be kept apart from every other organisation's. Back it with a prototype: a pure authorisation function `can(actor, action, resource)`, tenant-scoped queries over an in-memory SQLite database, and tests that try every cross-tenant read and write and expect each to fail.

The argument: adding tenants to a single-tenant product is mostly about the edges. A teacher looking at a class is easy. The hard cases are an account that belongs to a person and a school at once, a learner who leaves, a teacher who should see progress but never change it, and the one query that forgets a tenant filter. Your doc is graded on those edges.

## Background

Hoist has no tenants today, only learners. Every row in `completions`, `saved_code`, `code_deletions`, `review_cards`, `activity_days`, `reveals`, `achievements`, `certificates`, `sessions` and `password_resets` belongs to one user through a `user_id` column that references `users.id` with `onDelete: "cascade"` (`lib/db/schema.ts`). So "delete account with all data" is one `DELETE` on `users`, which `app/api/account/route.ts` relies on. Route handlers take the user id from `auth.session.user.id`, never from the request.

Four more facts shape the design:

- **Entitlement is a field on the user.** `canAccess(item, user, billing)` in `lib/access/entitlement.ts` is a pure function. It opens an item when billing is off, when the item is free, or when `user.plan` is `"pro"`. There is no idea of a seat.
- **Guests merge into whichever account signs in.** `signInMerge` in `lib/progress/sync.ts` runs after sign-up and log-in. A device with no `meta:owner` (a guest device) sends its whole store, and the server merges it into the account by the rules in `lib/progress/merge.ts`. A device owned by a different account is wiped first. `logOut` pushes the queue on a best-effort basis, then forgets the device copy.
- **Export is built in the browser.** `downloadExport` in `app/settings/SettingsView.tsx` serialises the device's own store. A server-side, per-school export is new work.
- **Social features are out of scope** (`SPEC.md`, section 3). Teacher visibility is therefore a school administration feature: a teacher checks assigned work, as they would mark homework. Learners never see each other; no leaderboards, class feeds or comments.

[Multi-tenant SaaS architecture](../08-system-design/23-multi-tenant-saas-architecture.md) argues for global accounts with memberships, the pool model (shared tables with a tenant column) and a per-class read model. Chapter 11's sections "Making forgetting impossible" and "Tests that try to break in" give you repository helpers, row-level security and attack tests. Apply them; do not re-derive them. The case studies folder has no multi-tenant study, so chapter 23 is your main reference; the rate limiter case study, linked in step 9, is the nearest one.

## Constraints

- Three roles: **school admin** (seats, roster, settings, export, deletion), **teacher** (sees progress of learners in their own classes) and **learner**. One person may hold different roles in different schools.
- A **seat** is the right for one learner membership to count as Pro. Seat checks happen inside the same transaction that creates the membership.
- **Roster import:** an admin uploads a CSV file of learners and classes. Running the same file again must not create duplicates.
- A learner may have a **personal account** and a **school membership** at once; say which history each one sees.
- The progress tables that `saveProgressDiff` in `lib/progress/server.ts` writes keep `user_id` as the first column of their primary keys, so that function and the merge rules stay as they are. If you break this, say why it is worth the cost.
- **No write path for teachers or admins on learner progress.** Progress changes only through the learner's own sync.
- Per-school settings include at least: may teachers see saved code (default no), which tracks are visible, and whether certificates may have a public page.
- The policy is pure: no database, clock or cookies inside. The prototype tests run in under 5 seconds with no network.

## Steps

1. **Requirements and estimates.** Fill in the template's requirements and estimates with the arithmetic shown. A starting point to redo with your own assumptions:

   | Quantity | Arithmetic (all inputs are assumptions) | Result |
   |---|---|---|
   | Schools in year one | Assumption | 500 |
   | Learners | 500 × 400 per school | 200,000 |
   | Teachers | 500 × 20 per school | 10,000 |
   | Dashboard views in a school day | 10,000 teachers × 10 views | 100,000 |
   | Average rate over a 6-hour school day | 100,000 ÷ 21,600 s | about 4.6 a second |
   | Peak, when lessons start on the hour (factor 3) | 4.6 × 3 | about 14 a second |
   | Completion rows in total | 200,000 learners × 300 rows each | 60,000,000 |

   The view rate is small. The danger is the size of the table each view could touch, which step 5 deals with.

2. **Compare tenancy models for Hoist.** Chapter 23 has the general table. Build one with Hoist's own questions as rows, then choose. A start:

   | Question | Shared tables, tenant column | Schema per tenant | Database per tenant |
   |---|---|---|---|
   | Isolation | Logical: one missing filter leaks, unless row-level security backs it | Each query names one schema | Separate storage |
   | Cost for 500 schools | A few rows per school | 500 × 11 tables = 5,500 tables | 500 database floors, mostly for small schools |
   | Migrations | Each new file in `drizzle/` runs once | Each runs 500 times, once per schema | Each runs 500 times, and you track which failed |
   | Noisy neighbours (one school's load slowing others) | Shared indexes and writer; needs per-tenant limits | Shared server | Each school alone |
   | Where does a learner in two schools keep one history? | In their own `user_id` rows, as today | Nowhere natural: two copies or a "home" schema | Nowhere natural |
   | Can the guest merge stay as it is? | Yes: it targets an account, not a school | Only if the merge knows which schema | Only if the merge knows which database |
   | Per-school export and deletion | A job over `tenant_id` rows and memberships | Dump or drop one schema | Dump or drop one database |

   The history and guest-merge rows are why a schema or database per tenant fits Hoist badly: progress belongs to the person, not the school. Say what would make you give one school its own database anyway (a residency clause, for example), and keep it on the same schema.

3. **Write the policy.** One pure function decides every request.

   *Illustrative sketch, not code from the repository.*

   ```ts
   type Role = "admin" | "teacher" | "learner";
   interface Membership { tenantId: string; role: Role; classIds: string[]; status: "active" | "ended" }
   interface Actor { userId: string; memberships: Membership[] }
   type Action = "progress:read" | "progress:write" | "code:read" | "roster:read" | "roster:write"
     | "seats:write" | "settings:write" | "tenant:export" | "tenant:delete";
   interface Resource { tenantId: string | null; ownerId?: string; classId?: string; assigned?: boolean }
   interface TenantSettings { teachersSeeSavedCode: boolean }

   export function can(actor: Actor, action: Action, resource: Resource,
     settings: TenantSettings | null): boolean {
     // Default deny. Each allow rule names its tenant check explicitly.
     return false;
   }
   ```

   Write the full decision table and make it a table-driven test. Cover every role and action, and four relations between actor and resource: own data, same class, same school but another class, another school. Include ended memberships and personal data. Some rows:

   | Actor | Action | Resource | Decision | Why |
   |---|---|---|---|---|
   | Learner | `progress:read` | Own progress | Allow | Same rule as today: the session's user |
   | Teacher, class 7A | `progress:read` | Learner in 7A, assigned lesson | Allow | Administration of assigned work |
   | Teacher, class 7A | `progress:read` | Learner in 7A, a lesson the school never assigned | Deny | The school sees assigned work only |
   | Teacher, class 7A | `progress:write` | Learner in 7A | Deny | No write path exists for anyone but the owner |
   | Teacher, class 7A | `code:read` | Learner in 7A, `teachersSeeSavedCode` false | Deny | School setting |
   | Teacher, class 7A | `progress:read` | Learner in 7B, same school | Deny | Class scope, not school scope |
   | Admin, school A | `roster:read` | School B | Deny | Tenant boundary |
   | Teacher, membership ended | `progress:read` | Former class | Deny | Status is checked on every call |
   | Teacher | `code:read` | Learner's personal snippets saved before joining | Deny | Personal data never enters the tenant |

   Decide how "assigned" and "joined on" reach the function while it stays pure; for example, the caller looks them up and passes them on the resource.

4. **Answer the identity question.** Choose between one account in many tenants (memberships) and separate accounts per tenant. Work through these cases in writing:

   - **Personal account first, school later.** A learner with a year of personal history accepts an invitation. With memberships, they keep one history and the school sees only assigned work from the joining date. With separate accounts, they start empty at school, and switching accounts on one laptop wipes the device copy each time and downloads the other account's again, because `signInMerge` clears local data when `meta:owner` names another account.
   - **A shared school computer.** A learner works as a guest and walks away. The next learner signs in to their school account, and `signInMerge` merges the first learner's guest work into it. Decide what happens on a school's host name: no guest mode, an "is this work yours?" prompt, or no merge into school-managed accounts.
   - **School-managed accounts.** Younger learners may have no email address of their own, so the roster import creates the account. Who owns that account, and can it become personal later?
   - **Seats and personal Pro.** Does a learner whose own plan is Pro use up a seat? Show how `effectivePlan` from chapter 23 feeds `canAccess` without changing it.

5. **Design the teacher dashboard read path.** `completions` has the primary key `(user_id, item_type, item_id)`. A query that filters by `item_id` and joins the class afterwards can read every learner's rows. At 60,000,000 rows and 14 views a second, that is an outage. Two acceptable shapes:

   - **Start from the roster.** Fetch the class's 30 user ids, then look up `(user_id, item_type, item_id)` for each assigned item. At 40 assigned items, that is 30 × 40 = 1,200 primary-key lookups a view, or about 14 × 1,200 = 16,800 a second at peak. Check the query plan (`EXPLAIN QUERY PLAN` in SQLite) and record that it uses the primary key.
   - **A per-class read model**, as chapter 23 describes, keyed by `(tenant_id, class_id)` and fed from the sync path through an outbox (a table of pending changes written in the same transaction as the sync, which a worker reads). Estimate the extra writes. At 5 completions per learner per school day (an assumption), that is 200,000 × 5 ÷ 21,600 s ≈ 46 a second, about 140 at peak, each written once per class that assigned the item.

   Choose one for year one and say when you would switch. For Hoist I would start from the roster: it adds no pipeline, the numbers fit one database, and there is one source of truth. I would add the read model when a school-wide report, which touches every learner in the school, becomes a requirement.

6. **Settle what happens when a learner leaves.** Decide who owns the progress. With memberships, the learner keeps everything: the membership becomes `ended`, the seat frees up, and the school's access stops. Decide what the school keeps for its records (a frozen list of completed assignments?), for how long, and whether it names the learner. For a school-managed account, choose between converting it to a personal one (with whose consent?) and deleting it after a stated grace period. For a whole school leaving, define the export, the grace period, and the deletion of every `tenant_id` row. [Exercise 33](33-design-a-data-deletion-pipeline.md) designs the deletion pipeline; here you define only what must go and who may ask.

7. **List the privacy questions for younger learners.** Many countries have rules for children's data and school records, such as COPPA and FERPA in the United States, the GDPR's rule on a child's consent (whose age threshold varies by country), and the UK's Age Appropriate Design Code. Which apply, and what they require, needs legal review, so your doc lists questions, not answers. Who gives consent, the school or a parent? May a public certificate page show a child's display name, as `GET /api/certificates/[id]` does today? What is the shortest retention that still serves the school? Mark the section "needs legal review", as `components/legal/LegalPage.tsx` marks every legal page. [Privacy, compliance and the data lifecycle by design](../08-system-design/26-privacy-compliance-and-data-lifecycle.md) has the wider method.

8. **Build the prototype and attack it.** In a scratch project with Vitest and better-sqlite3, create schools A and B, each with an admin, two teachers, two classes and learners. Use overlapping class names, and give one learner a personal account plus memberships in both schools. Then write three kinds of test:

   - **Policy tests.** Every decision-table row, plus every pairing of an actor from A with a resource from B, all expecting deny.
   - **Query tests.** Call every exported repository function with school B's context and school A's ids, and assert empty results and zero changed rows. Wrap the database client to record each SQL statement, and fail the test if a statement touches a tenant table without a `tenant_id` condition. Call this the SQL census.
   - **Mutation check.** Remove one tenant condition on purpose and confirm a test fails. A suite that has never caught a leak has proven nothing.

9. **Write the failure-mode table.** Use the template's columns. Cover at least: a forgotten tenant filter, a cached roster served to the wrong school, a job that runs after a membership ended, two admins taking the last seat at once, a roster import run twice, a teacher in two schools acting in the wrong one, and a guest merge on a shared computer. One row, to show the level of detail:

   | Failure | Detection | Effect on users | Mitigation | Degraded behaviour |
   |---|---|---|---|---|
   | Export job runs after a school's contract ended | Job checks tenant status at start; audit log | Former school receives data it no longer has a right to | Tenant id in every job payload, status checked again when the job runs | Job cancelled and logged; admin sees "export unavailable" |

   For load at term start, link [Exercise 15](15-design-a-rate-limiter.md): its 30 learners behind one school NAT address (many devices sharing one public address) become a whole school here, so per-tenant limits sit above per-account ones. [Case study: a rate limiter as a service](../09-system-design-case-studies/02-rate-limiter-service.md) shows a request that must pass a per-user rule and a per-tenant rule at once.

## Acceptance criteria

- [ ] The design doc follows the template, and its estimates show the arithmetic with every invented input marked as an assumption.
- [ ] A table compares the three tenancy models on isolation, cost, migrations, noisy neighbours and at least one Hoist-specific row, and the choice says what it gives up.
- [ ] The decision table covers every role, action and relation, including ended memberships and personal data, and runs as a passing test.
- [ ] The doc chooses an identity model and works through all four cases in step 4.
- [ ] The teacher dashboard read path has a query plan or an estimate showing it never reads learners outside the class.
- [ ] Leaving is defined for a learner, a school-managed account and a whole school: who owns what, for how long, and who may ask for deletion.
- [ ] The younger-learners section lists concrete questions and is marked as needing legal review.
- [ ] Cross-tenant policy and query tests pass, and the deliberate missing-filter mutation makes at least one fail.
- [ ] No route or function in the design lets anyone but the learner change the learner's progress.

## Stretch goals

- **Row-level security.** Repeat the query tests against Postgres with a tenant policy and a role that cannot bypass it. Show the forgotten filter now returns nothing.
- **Single sign-on.** Let learners log in through the school's own identity system, and say how Hoist learns that someone left.
- **Moving a school.** A school signs a residency clause. Plan its move to its own database while learners keep working, using [Migrating between systems](../08-system-design/25-migrating-between-systems.md).

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Requirements and estimates | No numbers, or numbers without working | Schools, learners and dashboard rate estimated | Arithmetic shown, assumptions marked, and the doc says which number drove the read-path choice |
| Tenancy model | Chosen without comparison | Three models compared in a table | Choice tied to Hoist's person-owned progress and guest merge, with a stated reason to move one school to its own database |
| Policy | Checks scattered through handlers | One pure `can` with a decision table | Default deny, every relation and ended membership covered, and the function still pure |
| Edges | Happy path only | Leaver and dual account addressed | Shared computer, school-managed accounts, personal Pro and per-school settings each worked through |
| Isolation tests | None, or same-tenant only | Cross-tenant policy tests | Policy, query and SQL-census tests, seen failing against a deliberately leaky query |
| Privacy and lifecycle | Not addressed | Export and deletion described | Retention, consent questions and legal-review marking, and ownership for every leaving case |
| Doc clarity | Hard to follow | Readable | A school's privacy officer and an engineer could each challenge it without asking you |

## Reflection questions

1. Which edge case changed your design most, and would you have found it without writing the decision table?
2. A teacher asks you to "fix" a learner's progress for work done on paper while the school network was down. What do you offer instead of a write path, and why?
3. If school-managed accounts belong to the school, what does that cost a learner who later wants to keep their history?
4. Which test would have caught a leak first: the policy test, the query test or the SQL census? Why that one?

Back to the [practice set](README.md) and the [Hoist engineering handbook](../README.md).
