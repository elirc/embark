# Exercise 29: Design a CDN strategy for the sandbox runtime

> **Level:** 4 Design
> **Time:** 6 to 10 hours
> **Draws on:** [Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md), [Build systems and bundling](../04-systems/08-build-systems-and-bundling.md), [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md), [Offline and resilience](../04-systems/05-offline-and-resilience.md), [Networking for application engineers](../01-foundations/07-networking-for-application-engineers.md), [API gateways and the edge](../08-system-design/16-api-gateways-and-the-edge.md)
> **Summary:** Decide how the sandbox runtime bundle reaches every learner fast, never mixes versions with the page that runs it, and keeps working offline, then prove it with a version-skew test.

## Goal

Write a system design doc, from the [system design doc template](../templates/system-design-doc.md), for delivering Hoist's sandbox runtime through a **CDN** (content delivery network: many cache servers, called edges, placed near users, in front of your origin server). Back it with a **version-skew harness**: a test that serves the runtime from one build to a page from another, records what the learner sees today, and shows that your design makes the mix impossible or harmless.

## Background

One small file sits on the critical path of every run. `scripts/build-sandbox.ts` bundles `lib/runner/sandbox/runtime.ts` with esbuild into `public/sandbox/runtime.js`, as one minified IIFE (a self-contained function that runs as soon as it loads). The current build is about 90 KB on disk (90,390 bytes when this exercise was written). `scripts/perf-budgets.ts` caps it at 120 KiB.

The host page cannot hand the frame a URL. The frame is a `srcdoc` iframe with an opaque origin, and its CSP (Content Security Policy, the list of what the document may load) starts with `default-src 'none'` (`lib/runner/srcdoc.ts`, `lib/runner/README.md`), so it may not load anything. Instead, `loadRuntimeSource` in `lib/runner/frame-transport.ts` fetches `DEFAULT_RUNTIME_URL` (`"/sandbox/runtime.js"`) once per URL and keeps the promise in a module-level `Map`. Then `buildSrcdoc` inlines the text into every frame. So delivery is a latency problem, a versioning problem and a security problem at once.

Five facts shape the design:

- **The URL is fixed.** Chunks under `/_next/static/` carry a content hash in their name; the runtime does not. `next.config.ts` sets cache headers only for `/sw.js`. [Build systems and bundling](../04-systems/08-build-systems-and-bundling.md) explains why files in `public/` are revalidated on every request.
- **The service worker serves it stale.** `PRECACHE_ASSETS` in `lib/offline/caching.ts` includes `RUNTIME_URL`, and `strategyFor` gives it the `swr` strategy: answer from the cache, refetch in the background for next time. The cache version is the build time (`scripts/build-sw.ts`), and `activate` in `lib/offline/sw.ts` deletes other versions' caches.
- **The protocol version is the same in every build.** Every message carries `v: PROTOCOL_VERSION`, which is `1` (`lib/runner/types.ts`). The host validates with Zod and drops failures; `lib/runner/sandbox/validate.ts` does the same by hand. Nothing in a message says which build sent it.
- **A second contract sits outside the messages.** `GLOBALS` in `lib/runner/constants.ts` names functions that host-side transforms call and the runtime defines, such as `__hoist$lg` for the loop guard and `__hoist$tr` for the tracer.
- **Dropped messages turn into timeouts.** If `ready` never validates, the host waits `BOOT_TIMEOUT_MS` (10 s, `lib/runner/frame-transport.ts`) and fails with "The sandbox did not start in time." If `done` is dropped, the timer fires after `timeoutMs` plus `HOST_GRACE_MS` (5,000 + 250 ms by default: `DEFAULT_TIMEOUT_MS` in `lib/runner/constants.ts`, `HOST_GRACE_MS` in `lib/runner/host.ts`) and reports a `timeout`: the learner is told their code ran too long.

[Contract testing](../03-quality/10-contract-testing.md) lists the runtime as "up to one fetch behind the page that loads it". This exercise turns that line into a design.

## Constraints

- Keep the frame's opaque origin and its `default-src 'none'` CSP. The runtime stays inlined, unless you adopt the separate sandbox origin recommended in `SECURITY.md` and say what changes.
- Keep `PROTOCOL_VERSION` at 1. Any protocol change must be additive: an old host must still accept the new message.
- Keep the runtime under its 120 KiB budget.
- Keep the offline promise in the header of `lib/offline/sw.ts`: a lesson already opened still runs with the network disconnected.
- No combination of host and runtime builds may produce an error that blames the learner: no `timeout` and no `ReferenceError` inside learner code.
- Correctness must not depend on a CDN purge (asking every edge to drop its copy); a purge may only make things faster ([Caching layers and invalidation](../08-system-design/04-caching-and-invalidation.md) explains why).
- A bad runtime must be replaceable for new page loads within 10 minutes, and the doc must say what happens to tabs already open.
- The harness is deterministic and runs in under 5 minutes.

## Steps

1. **Map every copy of the runtime.** List each place a copy can live between the build and the frame, with its key, its lifetime and what replaces it. Start with this table and extend it.

   | Copy | Key | Lifetime | Replaced when |
   |---|---|---|---|
   | Origin disk | `public/sandbox/runtime.js` | Until the next deploy | Each instance's deploy; during a rolling deploy, instances disagree |
   | CDN edge (planned) | URL | The edge's TTL (time to live: how long it may serve its copy without asking) | TTL expiry or purge, edge by edge |
   | Browser HTTP cache | URL | Revalidated on use | A 200 after revalidation |
   | Service worker assets cache | URL, in `hoist-sw-<version>-assets` | Until a new worker activates | Background refetch on each `swr` hit |
   | `runtimeCache` in `frame-transport.ts` | URL | The tab's JavaScript lifetime | A full reload |
   | `srcdoc` | None | One run | Every run |

   Now trace the most likely mix today. Build N+1 changes the runtime. A learner whose worker is from build N opens a lesson. Navigation is network-first, so the HTML and chunks are N+1, but the runtime request hits `swr` and gets runtime N. Write the opposite case too: a tab opened before the deploy, whose first run comes after another tab refreshed the cache.

2. **Write down the contract.** Read `lib/runner/types.ts`, `lib/runner/sandbox/validate.ts` and `GLOBALS`. Sort runtime changes into three classes: additive (a new optional field, which Zod drops by default because these schemas are not strict), message breaks (a renamed field or message type) and globals breaks (a renamed function). For each class, predict what host N sees with runtime N+1, and the reverse.

3. **Build the skew harness and record today.** Work in your own clone of the repository, never in a shared checkout. Build the runtime four times: unchanged as N, and three variants of N+1, each made by a small edit to `lib/runner/sandbox/runtime.ts` or `lib/runner/constants.ts`.

   | Variant | Edit | Expect today |
   |---|---|---|
   | Additive | Add an optional field to `ready` | Works |
   | Message break | Rename a field inside `done` | `done` dropped; the learner sees a `timeout` after about 5.25 s |
   | Globals break | Rename `GLOBALS.loopGuard` on the runtime side only | `ReferenceError` for `__hoist$lg` inside any learner loop |

   Then write one Playwright spec that loads a lesson from a production build N and uses `page.route` on the runtime URL to serve a variant. Create the browser context with `serviceWorkers: "block"`, because `page.route` does not see requests a service worker answers; reproduce the `swr` path separately by letting the worker cache runtime N before you deploy N+1. For each, record what the learner sees, how long it takes, and whether any log line would reveal it. Add the reverse direction: host built with the edit, runtime N. A harness that never showed today's failure has proven nothing.

4. **Estimate cold-start latency per region.** Measure the gzip and Brotli sizes of your build, then redo this example with your own assumptions.

   Measured with Node's `zlib` on the 90,390-byte build: 31,580 bytes gzipped (default level), 27,911 with Brotli (quality 11). Assume a learner whose round trip to Hoist's single region is 250 ms, and 20 ms to a nearby edge (both assumptions). Assume a cold connection whose first window carries about 14 KB and doubles each round trip (a warm one does better), as in [Networking for application engineers](../01-foundations/07-networking-for-application-engineers.md).

   | Case | Round trips | Arithmetic | Time |
   |---|---|---|---|
   | Origin, uncompressed | 3 (14 + 29 + 58 KB covers 90 KB) | 3 × 250 ms | 750 ms |
   | Origin, gzip | 2 (14 + 29 KB covers 32 KB) | 2 × 250 ms | 500 ms |
   | Edge hit, gzip | 2 | 2 × 20 ms | 40 ms |
   | Edge miss, gzip | 2 near, 1 far | 2 × 20 + 250 ms, assuming the edge's warm connection to the origin brings 32 KB in one trip | about 290 ms |
   | Revalidation at origin (304, unchanged) | 1 | 1 × 250 ms | 250 ms |
   | Immutable copy already cached | 0 | None | 0 ms |

   On Hoist's slow test profile (1.6 Mbit/s, `tests/perf/editor-tti.spec.ts`), add bandwidth time. Gzipped: 31,580 × 8 = 252,640 bits, about 160 ms. Uncompressed: 90,390 × 8 = 723,120 bits, about 450 ms. If the runtime moves to a separate CDN hostname, add a DNS lookup plus TCP and TLS handshakes, about two to three more round trips, because the page's same-origin connection can no longer be reused.

   The steady state matters more than the first visit. Say 100,000 learners a day, each doing two full page loads that run code, 20% of them far from the origin (all assumptions). Revalidating a fixed URL on each load costs far learners up to 200,000 × 0.2 × 250 ms = 10,000 s a day, nearly three hours, and costs the origin 200,000 conditional requests that learn nothing changed. The learners pay that wait only on loads the service worker does not answer, such as first visits and private windows. Where the worker answers, `swr` hides the wait but still sends the background request, and that same path is what serves a stale runtime. With an immutable hashed URL, both fall to almost zero after each release's first fetch.

5. **Choose the naming and caching scheme.** Compare at least these options, then add your own columns.

   | Option | Can a page get the wrong build? | `Cache-Control` | Purge on deploy? | Cost per page load | Rollback |
   |---|---|---|---|---|---|
   | Fixed URL, revalidate | Yes: rolling deploys and `swr` | `no-cache` | No; edges revalidate every request | One round trip to the origin | Redeploy; edges and caches catch up |
   | Fixed URL, short edge TTL | Yes, for up to one TTL | `public, max-age=0, s-maxage=60` | Optional | One round trip to the edge | Up to one TTL late |
   | Hashed URL, hash injected into the host build | No, while every build's file stays on the origin | `public, max-age=31536000, immutable` | Never | None once cached | Redeploy the previous host; its runtime is still there |
   | Hashed URL plus integrity check | No, and a corrupted copy is refused | As above | Never | One SHA-256 digest of about 90 KB | As above |

   A hashed URL means `scripts/build-sandbox.ts` writes a name like `runtime.<hash>.js` and a small generated manifest. The host reads the URL from it, and `scripts/build-sw.ts` passes it to the worker the way it already passes `__SW_VERSION__`. `prebuild` runs `build-sandbox` before `build-sw` and `next build`, so the order works. It is the same split as the changing manifest and immutable segments in [Video streaming service](../09-system-design-case-studies/11-video-streaming-service.md). [From one box to many](../08-system-design/02-from-one-box-to-many.md) lists the three places that change. Keep old runtimes on the origin at least as long as the oldest page that might ask for one.

   Then name the central trade-off. For the hashed design, call it **exact pairing over independent hotfixes**: skew cannot happen, but no runtime fix can ship without a host deploy, and the origin keeps old files for weeks. That is the side I would choose for Hoist. Both already ship from one build, and a broken pair blames the learner for an error that is not theirs. If you choose differently, say what you buy and what it costs.

6. **Add a check before inlining.** A hashed name says which file you asked for. It does not prove what arrived. Decide between the browser's own check and a manual digest, and where the expected value lives.

   *Illustrative sketch, not code from the repository.*

   ```ts
   import { RUNTIME } from "./runtime-manifest"; // generated: { url, integrity, build }

   export async function loadPinnedRuntime(): Promise<string> {
     // The browser rejects the body if its SHA-256 does not match `integrity`.
     const res = await fetch(RUNTIME.url, { integrity: RUNTIME.integrity });
     if (!res.ok) throw new RuntimeUnavailableError(res.status);
     return res.text();
   }
   ```

   Then make skew visible if a wrong copy slips through: add an optional `build` field to `ready` (additive, so old hosts accept it), compare it with `RUNTIME.build`, and on a mismatch show "Hoist was updated. Reload to keep running code" instead of a timeout. Decide what follows, such as one retry with `cache: "reload"`.

7. **Plan offline and first visits.** On a first visit no worker controls the page, so the runtime comes from the network and `install` precaches it; with hashed names, `PRECACHE_ASSETS` must list the name from the manifest. Then find the gap: `activate` deletes old caches, and `loadRuntimeSource` runs on the first run, not on page load. A build N tab that has not run anything, and goes offline after a new worker activates, finds no runtime N (with today's fixed URL it gets runtime N+1 instead: skew, not absence). Choose a fix, such as keeping the previous runtime in the new precache, or fetching the runtime when the lesson loads.

8. **Write the rollback.** Runtime N+1 breaks a common lesson at 14:00. List the steps and minutes to put runtime N back for new page loads: redeploy host N (its runtime is still on the origin), wait out the HTML's edge TTL, purge only to go faster. Tabs already running the bad pair keep it until a reload, so say how they are told; `onUpdateReady` in `lib/offline/register.ts` already drives an update notice.

9. **Write the failure-mode table.** Use the template's columns and cover at least: a rolling deploy where instances disagree, an edge that serves a stale or truncated copy, a missing hashed file (404), an integrity mismatch, an offline tab whose runtime cache was deleted, a CDN outage, and a tampered runtime at the edge. One row, to show the level of detail:

   | Failure | Detection | Effect on learners | Mitigation | Degraded behaviour |
   |---|---|---|---|---|
   | Edge serves a modified runtime | Integrity failure count by edge and region | Runs fail with a clear message, never with wrong results | `fetch` with `integrity`; one retry with `cache: "reload"`; alert on any non-zero count | Learners in that region cannot run code until the edge is fixed or bypassed; nothing tampered executes |

   For the security rows, read [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md) first. A tampered runtime is code execution inside every lesson frame, for every learner. The opaque origin and the CSP still hold, so it cannot read cookies or call the API, but it sees every learner's code and produces every result the checker reads, so it can mark failing work as passed. Through the self-navigation gap that `SECURITY.md` lists as residual risk, it can also send that code to any address before the host disposes of the frame. Say which attacker your integrity check stops. If one CDN serves both the runtime and the host chunks that hold the expected hash, whoever controls that CDN can change both, and the check only guards against corruption and skew.

10. **Run the harness against your design.** Repeat step 3 with your prototype. Each breaking variant must now end in your clear message within a second, or never happen because host N cannot ask for runtime N+1 by name.

## Acceptance criteria

- [ ] The design doc follows the template, and every invented number is marked as an assumption.
- [ ] Every copy of the runtime between build and frame is listed with its key, lifetime and replacement rule.
- [ ] The doc names both host-runtime contracts (messages and `GLOBALS`) and classifies changes against them.
- [ ] The harness reproduces today's failures for a message break and a globals break, with the time each takes to surface.
- [ ] The cold-start estimate shows bytes, round trips and compression for a learner far from the origin, and for an edge.
- [ ] A comparison table covers at least four naming and caching options, with `Cache-Control` values and purge needs.
- [ ] The chosen design makes a learner-blaming error impossible for every variant, and the harness shows it.
- [ ] Offline, first-visit and worker-update behaviour are each worked through, including the deleted-cache gap.
- [ ] The rollback states minutes for new page loads and what open tabs see.
- [ ] The failure-mode table includes a tampered runtime and says which attacker the integrity check does not stop.

## Stretch goals

- **A separate sandbox origin.** `SECURITY.md` recommends serving the frame from its own hostname, with a static `frame.html` that loads the runtime by `<script src>`. Redo your design for that world: the `integrity` attribute on the script tag does the check, but each new session pays for a new connection.
- **Edge cost.** With [API gateways and the edge](../08-system-design/16-api-gateways-and-the-edge.md), estimate the origin requests a month the hashed URL removes.
- **Many regions.** With the staggered deploys of [Exercise 34](34-design-a-multi-region-deployment.md), can a page ask an edge for a runtime only another region has deployed?

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Skew analysis | Assumes one version is live | Names the `swr` mix | Every copy and both contracts mapped, with today's failures predicted and then measured |
| Latency estimate | No numbers | Bytes and one round-trip count | Compression, slow start, revalidation and a new hostname each costed, assumptions marked, and the decision tied to them |
| Caching and invalidation | Headers chosen without reasons | Hashed or fixed chosen with a reason | Purge never needed for correctness, retention window sized, and the cost of each option stated |
| Integrity and security | Not addressed | Integrity check added | Check placed where it helps, the attacker it cannot stop named, and a clear failure path |
| Offline and rollback | Not addressed | Precache updated | Deleted-cache gap found and fixed; rollback in minutes, with open tabs covered |
| Harness | No harness, or one that never failed | Shows the fix working | Seen failing first, both directions tested, times recorded, runs in under 5 minutes |

## Reflection questions

1. Your design pins each host build to one runtime build. Which hotfix did that make harder, and is the trade worth it for Hoist?
2. A broken runtime is served with status 200, so every health check passes ([Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md)). Which signal from your design would page someone first?
3. Before this exercise, which mix of host and runtime did you think was most likely? Which did the harness show?
4. If the integrity check fires for 2% of learners in one region, what do you do in the first ten minutes, and what do you tell those learners?

Back to the [practice set](README.md) and the [Hoist engineering handbook](../README.md).
