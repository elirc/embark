# Exercise 34: Design a multi-region deployment for Hoist

> **Level:** 4 Design
> **Time:** 12 to 18 hours
> **Draws on:** [Exercise 18: Design sync across regions](18-design-sync-across-regions.md), [From one box to many](../08-system-design/02-from-one-box-to-many.md), [Data at scale](../08-system-design/03-data-at-scale.md), [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md), [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md), [Networking for application engineers](../01-foundations/07-networking-for-application-engineers.md), [Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md)
> **Summary:** Take the whole application, not just sync, to three regions: routing, sessions, static and dynamic paths, staggered deploys, data residency and a regional failover you have rehearsed on paper.

## Goal

Produce three things a team could act on: a system design doc, from the [system design doc template](../templates/system-design-doc.md), that runs all of Hoist in Europe, the Americas and Asia-Pacific; a **failover runbook** (numbered steps, each with a check that proves it worked) for losing one region; and a **latency model**, as a spreadsheet or small script, that predicts time to first byte for every route class and learner population.

The argument you are testing: going multi-region is not one decision. It is a decision per route (can any region answer this, does it need the learner's home region, or does it need one writer for the whole world), plus the machinery to deploy and fail over safely.

## Background

[Exercise 18](18-design-sync-across-regions.md) designed the progress data layer across regions. **Take its result as given**, or its suggested default: a **home region** per learner (the one region that holds and writes that learner's rows), a standby elsewhere, and devices that resend recent events after a failover. This exercise covers everything around that layer.

Six facts from the repository shape the design:

- **Most pages are files.** A production build prerenders 910 static pages (`PROGRESS.md`, "Full end-to-end run and performance check"). Lesson prose is read from disk at runtime: `outputFileTracingIncludes` in `next.config.ts` copies `content/**` into the server output. `billingEnabled()` in `lib/access/server.ts` never reads cookies in production, so pages stay static unless billing is on and the item is Pro.
- **Sessions are rows.** The `sessions` table in `lib/db/schema.ts` stores the SHA-256 of a random token, a `user_id` and an expiry, behind an httpOnly SameSite=Lax cookie (`SPEC.md` section 4). Every authenticated API call looks the row up, and `lib/auth/accounts.ts` slides the 30-day expiry forward when less than half is left. So "where is the session row?" is the first cross-region question.
- **Rate limits live in one process.** `lib/auth/rate-limit.ts` keeps token buckets in memory; its header comment says several instances each allow the full rate. [Exercise 15](15-design-a-rate-limiter.md) designed the shared version.
- **Several app versions run at once.** `DECISIONS.md` records "No automatic `skipWaiting`": a new service worker waits until the learner confirms the update notice (`SKIP_WAITING` in `lib/offline/sw.ts`) or closes every tab, so a tab left open for a week runs week-old JavaScript against today's API.
- **The sandbox runtime has a fixed URL.** `/sandbox/runtime.js` carries no content hash, so two builds serve different files at one address. Reuse your answer from [Exercise 29](29-design-a-cdn-strategy-for-the-sandbox-runtime.md).
- **A 401 stops sync.** `stopOn` in `lib/progress/sync.ts` pauses the queue on a 401 and marks the learner signed out. Any other failure backs off from 1 up to 60 seconds and retries. A region that answers 401 by mistake signs learners out; one that answers 503 only delays them.

## Constraints

- Use exactly three serving regions, each named by city.
- **Data residency (an assumption; mark it in your doc).** Assume some learners, for example those enrolled through a European school, must have all personal data stored and processed only in the EU: account, email, display name, sessions, progress, saved code, backups and the failover copy. Say what that means for traffic that only passes through an edge server abroad.
- State a recovery time objective (**RTO**, how long service may be down) and a recovery point objective (**RPO**, how much acknowledged data may be lost) for losing a region, separately for progress and for account data.
- Deploys go region by region and halt automatically, without a person watching.
- No failure in your design may answer 401 to a learner whose session is valid.
- Every estimate shows its arithmetic, with invented inputs, including prices, marked as assumptions.

## Steps

1. **Classify every route.** List every `page.tsx` under `app/` and `route.ts` under `app/api/`, and put each in one of four classes:
   - **Static at the edge:** the same bytes for everyone, served by a **CDN** (content delivery network: caching servers near users).
   - **Any region:** computed per request but needs no learner data, so the nearest region answers.
   - **Home region:** reads or writes one learner's rows.
   - **Global:** enforces "only one" across all learners, so it needs a single writer (or a consensus group) somewhere.

   A worked start. Finish it, and add a column for what changes when billing is on.

   | Route | Class | Evidence |
   |---|---|---|
   | `/lessons/[track]/[lesson]`, `/tracks/[track]`, `/reference/[term]` | Static at the edge | `generateStaticParams` in each page |
   | `/dashboard`, `/settings`, `/review` | Static at the edge | Shells; data comes from IndexedDB or `/api/*` in the browser. Their Server Actions (`lookupChallenges` in `app/dashboard/actions.ts`, `loadReviewCards` in `app/review/actions.ts`) are any-region requests, home region once billing is on and a card is Pro |
   | `/practice/[id]` | Any region | "Generated on demand"; reads the catalog, not the learner |
   | `/studio/session`, `/studio/worksheet` | Any region | Read `searchParams`, so rendered per request |
   | `POST /api/progress/sync`, `GET /api/progress`, `/api/code/[scope]/[id]` | Home region | A session check, then per-learner tables |
   | `POST /api/auth/signup` | Global, then home | Email uniqueness (`EmailTakenError` in `lib/auth/accounts.ts`) |
   | `/certificates/[id]` | Global lookup, home read | `force-dynamic`; joins `certificates` to `users.displayName` in `getPublicCertificate` (`lib/progress/certificates.ts`) |
   | `/dev/*`, `/api/dev/outbox` | None | 404 in production unless `HOIST_DEV_HARNESS=1` |

   Two rows need care. `GET /api/auth/session` answers `{ user: null }` without a cookie, so it is any-region for guests only. The certificate page shows a resident learner's display name, so a global copy of certificates breaks residency: the global part should map an id to a region, which renders the page.

2. **Compare routing.** Extend this table.

   | | GeoDNS | Anycast | Load balancer at the edge |
   |---|---|---|---|
   | Decides by | Location of the learner's DNS resolver | Network distance to the nearest site announcing the address | Anything in the request, including a cookie |
   | Knows the learner's home | No | No | Yes, if the request carries it |
   | Failover speed | The record's TTL, plus resolvers that ignore it | Seconds to minutes as routes update | One configuration change |

   A reasonable default: anycast to the nearest edge, which ends TLS, serves static routes and forwards everything else over warm connections to a region chosen per request. Defend it or replace it.

3. **Find the home region.** Compare three ways for the edge to learn where to send a request:
   - **A region prefix in the session token**, such as `eu.` before the 256 random bits from `lib/auth/tokens.ts`. The server still stores only a hash, but `looksLikeToken` in the same file accepts exactly 43 characters, so the format check changes too. A forged prefix only reaches a region that lacks the row.
   - **A separate region cookie**, set at log-in. Easy, but it can disagree with the session.
   - **A directory lookup** at the edge. Always current, but a global read in front of every call.

   Then cover the **first request before the home is known**. A guest needs no home. Sign-up picks one from the residency answer, or else from the edge's location guess; say how a wrong guess is corrected. Log-in on a new device knows only an email, so it needs an email-to-region directory: decide whether each region keeps a read-only copy and what that copy holds for a resident learner, and make a miss in a stale copy check with the writer before answering "wrong email or password". Cover cookies issued before regions existed.

   A region that cannot find a token must check whether the session moved before it answers 401. The email directory cannot answer that, because the request carries only a token, so keep something keyed by the token hash, such as a forwarding record the old home writes for each session it hands over. Otherwise a learner moved between homes is signed out by `stopOn`.

4. **Choose a session design**, using the revocation trade-off in [Security and multi-tenancy at scale](../08-system-design/11-security-and-multi-tenancy.md):

   | | One global table, read copies everywhere | Sessions in the home region | Signed short-lived tokens |
   |---|---|---|---|
   | Where a check runs | Any region | The home region | Any region, with a public key |
   | Revocation | Delayed by copy lag | Immediate: `deleteUserSessions` in one database | Delayed until expiry, unless you push a deny list |
   | Residency | Breaks it: every region holds every `user_id` | Keeps it | Keeps it if no region stores the claims, though every region that checks a token reads its user id |

   Size the writes first. With 1,000,000 learners on 1.5 devices each (assumption), 1,500,000 sessions renew at most once per 15 days: 1,500,000 ÷ 15 = 100,000 a day, about 1.2 a second. Log-ins and revocations add a few more. Write load does not decide this; residency and revocation do.

5. **Build the latency model.** Pick cities (for example Frankfurt, Virginia and Singapore) and populations: at home, travelling, and resident learners abroad. Every input is an assumption to replace with a measurement.

   ```text
   Learner to edge RTT 20 ms; edge to region on the same continent 20 ms
   Frankfurt to Singapore: 103 ms floor (10,300 km / 200,000 km/s x 2); use 160 ms
   Fresh HTTPS over TCP: 3 round trips to the edge (TCP, TLS 1.3, request); server work 6 ms

   Static, first visit:      3 x 20 + 2 (edge cache)          =  62 ms
   Home region, at home:     3 x 20 + 20 + 6                  =  86 ms
   Home region, EU learner
     in Singapore:           3 x 20 + 160 + 6                 = 226 ms
   Sign-up, Asia-Pacific:    86 + 160 (email claim in Frankfurt) = 246 ms + password hashing
   ```

   Set 95th-percentile targets per route class and population, and mark which ones a learner waits for. Most are not: sync runs in the background a second after the last change (`SYNC_DEBOUNCE_MS` in `lib/progress/sync.ts`).

6. **Design staggered deploys and version skew.** Build once and promote one artifact everywhere; the Next.js self-hosting guide (`node_modules/next/dist/docs/01-app/02-guides/self-hosting.md`) explains why all instances must share a build's Server Functions encryption key. Then decide:
   - **Order and bake time**, for example Asia-Pacific (smallest share), then the Americas, then Europe, 30 minutes each.
   - **The automatic halt**: for example a 5xx rate above twice the other regions' for 5 minutes, sync 400s above 0.5%, or p95 above target stops the pipeline and rolls that region back.
   - **Assets for every live build.** A page from build N+1 asks for hashed chunks a region on build N lacks. Publish every build's `/_next/static` files to one shared store first, and keep them as long as old tabs live. Hoist sets no `deploymentId` in `next.config.ts`; read `deploymentId.md` in the same docs folder and decide whether you want its full reload on a mismatch.
   - **API compatibility.** New pages may call an old region, and week-old tabs call new ones. Keep changes additive ([Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md)) for a window you state in days. Server Actions are the exception: their ids change between builds, so a week-old dashboard's `lookupChallenges` call fails on a new region (the self-hosting guide's "Version Skew" section). Say what the page does then.

7. **Size the cost.** Exercise 18's peaks at 1,000,000 learners are 845 sync requests a second in Europe, and by its 45/35/20 split, 657 and 375 elsewhere. Assume 300 requests a second per app instance (check it with [Exercise 21](21-load-test-the-sync-api.md)), $150 a month per instance, $500 per database server and $0.02 per GB between regions.

   ```text
   App:          (3 + 1 spare) + 3 + 2 primaries, plus 3 warm standbys = 12 x $150 = $1,800
   Databases:    3 primaries + 3 standbys = 6 x $500                            = $3,000
   Directory:    3 small nodes x $100 (assumption)                              =   $300
   Replication:  54 GB a day (Exercise 18) x 30 x $0.02                         ≈    $32
   Total ≈ $5,100 a month
   One region:   (845 + 657 + 375) / 300 ≈ 6.3, so 7 + 1 spare + 2 warm standbys = 10
                 10 x $150 + 2 x $500 = $2,500 for one primary and a standby
   ```

   About twice the cost. Say who it buys speed for, and whether residency alone justifies it.

8. **Write the failover runbook**, from [the runbook template](../templates/runbook.md). A starting order:

   | # | Step | Check |
   |---|---|---|
   | 1 | Confirm the region is down, not one edge site | Checks from three outside locations fail 3 times; the replication lag alarm agrees |
   | 2 | Halt every deploy pipeline | Pipeline shows paused |
   | 3 | **Fence** the old primary so it cannot take writes if it returns: drain the region from every routing pool and revoke its app tier's credentials in the central identity service | Routing shows the region drained; a test client using the revoked identity is refused |
   | 4 | Record the standby's last applied position | In the incident log; it bounds the account-data loss |
   | 5 | Confirm the standby satisfies residency | EU learners' target is inside the EU |
   | 6 | Scale the standby's app tier for peak plus the reconnect wave | Healthy instance count reaches the target |
   | 7 | Promote the standby database | A write succeeds and reads back |
   | 8 | Point the region's prefix at the standby | A test account's sync returns 200, naming the new region in a header |
   | 9 | Trigger Exercise 18's device resend | Snapshot rate rises then falls; zero merge errors |
   | 10 | Post status; leave fail-back for a planned day | Status page updated |

   Then describe **what learners see**, minute by minute. Lessons, code runs and progress keep working: pages come from the CDN or the service worker's cache, code runs in the browser, and completions go to IndexedDB first. The offline queue holds events and retries at most 60 seconds apart, so nothing is lost, provided the region answers 503 or times out, never 401. Sign-in and password changes stop for learners homed in the lost region, and sign-up stops everywhere if the email writer lived there; say what each shows.

9. **Failure modes and the trade-off.** Use the template's failure table. Cover at least: a region down; a region cut off but still serving (two primaries); the directory writer down; a stale directory copy after sign-up; a bad build in the first region; a chunk missing for an old tab; a runtime from another build; log-ins spread across regions to escape per-region limits ([Rate limiter service](../09-system-design-case-studies/02-rate-limiter-service.md) discusses per-region shares); and the reconnect wave. One row, for the level of detail:

   | Failure | Detection | Effect on learners | Mitigation | Degraded behaviour |
   |---|---|---|---|---|
   | Moved learner's request reaches the old home | Session misses per region | Signed out, if it answers 401 | Check for a forwarding record on a miss; forward, or 503 during the move | One slow request, then a cookie with the new prefix |

   End with a trade-off paragraph. A defensible choice for Hoist: home-region sessions with a prefixed token, one global writer for emails and certificate ids with read copies everywhere, and static routes at the edge. It keeps revocation instant and reduces residency to one question: may the directory's key for a resident learner (a keyed hash of the email, not the email) sit in copies abroad? It gives up speed for travellers, makes sign-up pay one ocean round trip, and costs twice a single region for latency most learners never feel, because sync runs in the background. Without the residency requirement, would you still run three regions, or return to the primary and warm standby that [Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md) recommends?

## Acceptance criteria

- [ ] Every page and route handler under `app/` is classified with file evidence, including billing-on changes.
- [ ] Routing options are compared in a table, and the choice says what it gives up.
- [ ] The doc covers the first request, new devices, old cookies, stale directory copies and moved learners, with no 401 for a valid session.
- [ ] Three session designs are compared, with the write estimate and the chosen revocation timing.
- [ ] The latency model covers every route class for learners at home and travelling, in all three regions, with targets.
- [ ] Every copy of a resident learner's data (directory, certificates, backups, failover target, logs) is placed.
- [ ] Deploys have an order, bake time, a numeric halt, an asset retention period and a compatibility window in days.
- [ ] RTO and RPO are numbers, separate for progress and account data.
- [ ] The runbook has a check for every step, includes fencing and describes what learners see.
- [ ] The cost estimate compares three regions with one primary and a standby.

## Stretch goals

- **Rehearse with a partner.** Someone reads the runbook aloud while you play on-call, and injects one surprise, such as expired standby credentials. Record where the runbook was silent.
- **Move a learner's home** from the Americas to Europe after they declare residency, with no moment in which their session or progress is in neither region.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Route classification | Pages and APIs treated as one tier | Every route classified | Evidence per route, billing-on and guest cases split, the certificate page's residency problem found |
| Routing and home lookup | "Use GeoDNS" | Edge routing with a home lookup | First request, old cookies, stale copies and moved learners handled, with no false 401 |
| Sessions | One option described | Three compared | Choice tied to residency and revocation, with the write estimate shown |
| Latency and cost | No numbers | Latency per class and a cost total | Each target tied to whether a learner waits; the cost weighed against who gains |
| Deploys and skew | "Deploy everywhere" | Region by region with a halt | One artifact, shared assets, a stated compatibility window, old service workers covered |
| Failover | "Promote the standby" | Runbook with steps | Every step checked, fencing and residency included, learners' experience described minute by minute |

## Reflection questions

1. Which route surprised you when you classified it, and what in the code told you?
2. Which learners gain anything they would notice from three regions? Is that worth twice the cost?
3. Which runbook step is most likely to be skipped under pressure, and how would you make skipping it impossible?
4. If you had to drop either the residency assumption or the automatic deploy halt, which would you drop, and what would you watch instead?

Back to the [practice set](README.md) and the [Hoist engineering handbook](../README.md).
