# Caching layers and invalidation

> **Reading time:** 16 minutes
> **Prerequisites:** [From one box to many](02-from-one-box-to-many.md), [Offline and resilience](../04-systems/05-offline-and-resilience.md), [Performance engineering](../04-systems/01-performance.md)
> **Summary:** Where caches sit between a user and the data, which caching pattern fits which data, how to invalidate safely, and what must never be cached, using Hoist's static content, search index and service worker.

A **cache** is a copy of data kept closer to the reader than the original, so the next read is faster or cheaper. A read the cache can answer is a **hit**. A read it cannot answer, which goes on to the original, is a **miss**. The original is called the **source of truth**, or the **origin** when it is a server.

Adding a cache is easy. The hard parts come later: deciding when the copy is wrong, and making sure a copy meant for one person is never shown to another. This chapter walks through every cache between a Hoist learner and Hoist's data, then covers the patterns, invalidation, overload and measurement. The service worker basics and its strategies are taught in [Offline and resilience](../04-systems/05-offline-and-resilience.md); here the service worker is one layer among several.

## The cache stack

A request from a learner's browser can be answered at five places before it reaches a database row. Each layer is shared by a different group of people, which is the single most important fact about it.

| Layer | Where it runs | Shared by | Good at | Controlled by |
|---|---|---|---|---|
| Browser HTTP cache | Inside the browser | One browser profile | Skipping the network for files that do not change | `Cache-Control` response headers |
| Service worker cache | A script in the browser, with its own storage | One browser profile, one site | Working offline; custom rules per request | Your worker code (`lib/offline/sw.ts`) |
| CDN | Servers in many cities | Everyone near that server | Cutting distance and origin load for public files | `Cache-Control`, `s-maxage`, CDN rules |
| Application cache | Memory or a cache server next to the app | Every user of the app | Saving repeated work: queries, rendering, calls to other services | Your server code |
| Database buffer pool | Inside the database process | Every query | Keeping hot pages of data in memory instead of on disk | Database settings |

A **CDN** (content delivery network) is a set of servers, called **edges**, spread across many locations. Each edge keeps its own copy of what it has served. A learner in Lisbon is answered by a nearby edge instead of a server in another continent.

The **buffer pool** is the database's own memory cache of disk pages. SQLite calls it the page cache. Hoist's `lib/db/client.ts` sets only `journal_mode = WAL` and `foreign_keys = ON`, so SQLite's default cache size applies (about 2 MB per connection). It is why the second run of a slow query is often fast. [Databases for application engineers](../04-systems/07-databases-for-application-engineers.md) goes deeper.

The browser cache and the CDN both obey the `Cache-Control` header. The directives you will meet most:

- `max-age=N`: any cache may reuse the response for N seconds.
- `s-maxage=N`: the same, but only for shared caches such as a CDN; it overrides `max-age` there.
- `no-cache`: you may store it, but you must check with the origin before every reuse.
- `no-store`: do not store it anywhere.
- `private`: only the user's own browser may store it, never a shared cache.
- `immutable`: the content at this URL will never change, so do not even check.
- `stale-while-revalidate=N`: after the response expires, you may serve the old copy for up to N more seconds while fetching a new one in the background.

A check with the origin is called **revalidation**. If the response carried a **validator**, such as an `ETag` (a fingerprint of the content), the browser sends it back and the origin can answer `304 Not Modified` with no body. A revalidation then costs one round trip and a few hundred bytes instead of the whole file.

## Hoist's near-perfect cache: content built at build time

Most of Hoist is a cache that never needs invalidating, because it is built from files at build time.

Lessons, projects, challenges and glossary terms live in `content/` as TypeScript files and MDX sections. The route files call `generateStaticParams`, for example `app/lessons/[track]/[lesson]/page.tsx` returns one entry per lesson from `getContent().lessons`. Next.js renders each one to HTML during `next build`. In the current curriculum that is 91 lessons, 39 projects and their build pages, 300 challenges, 340 glossary terms and 10 cheat sheets: about 820 pages that exist as files before any learner arrives. In a local production build the 91 lesson pages average about 87 KiB of HTML each before compression.

The framework guide in `node_modules/next/dist/docs/01-app/02-guides/cdn-caching.md` says a fully static page is sent with `s-maxage=31536000` (one year at a shared cache). Files under `/_next/static/` are sent with `public, max-age=31536000, immutable`. Those files have a **content hash** in their name: a short string computed from the bytes, so the name changes exactly when the content does. A URL that can never point at different bytes can be cached forever. [Build systems and bundling](../04-systems/08-build-systems-and-bundling.md) explains how the hashes are made.

Why is this near-perfect? Because there is only one way for content to change: a new build. Nobody edits a lesson in a database while learners read it. Every copy of every page is correct until the next deploy, and the deploy is the only event after which any layer needs to refresh. Hashed assets need nothing at all. HTML at a fixed URL, such as `/lessons/first-steps/printing`, still needs a way to be refreshed; the section on invalidation covers it. Treating content as data in files plus a build step turns invalidation from a runtime problem into a release problem, which is much easier to reason about.

Hoist protects this property in one less obvious place. The dashboard is personal, but `app/dashboard/page.tsx` is static: its comment says the curriculum outline is baked in at build time and the learner's progress is read in the browser. The personal part never enters the HTML, so the HTML can be shared.

Two parts are not static. `app/certificates/[id]/page.tsx` sets `dynamic = "force-dynamic"` because "a certificate disappears with its account", and a Pro page with billing on is rendered per request (`lib/access/server.ts`).

## The search index as a cached derived artifact

A **derived artifact** is data computed from other data, which you could throw away and rebuild at any time. A derived artifact is a cache, even when nobody calls it one, and it has the same question: when is it out of date?

`scripts/build-search-index.ts` runs in `prebuild` and `predev` (`package.json`). It builds documents from all content with `buildSearchDocs` in `lib/search/build.ts`, adds Studio and practice documents, and writes a MiniSearch index to `public/search-index.json`. The file is git-ignored, because it can always be rebuilt.

In the browser, `lib/search/client.ts` loads it lazily. The first time a learner presses Ctrl+K (or Cmd+K) on a page, `loadSearchIndex` fetches the file and imports MiniSearch together. It stores the pending promise in a module variable with `loading ??= ...`, so the index is fetched once per page load, and on failure it resets the variable so the next open can try again. The service worker then serves `/search-index.json` stale-while-revalidate (`lib/offline/caching.ts`).

There is no hash in this file's name, so Next serves it, like everything in `public/`, with `Cache-Control: public, max-age=0` (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/public-folder.md`). Every background refresh is a revalidation, cheap only if the validator matches.

### Growth, worked through

The index has grown with the curriculum. The numbers come from `PROGRESS.md` and `DECISIONS.md`; the last row is the file on disk today.

| When | Documents | Size on disk | KiB per document | Budget |
|---|---|---|---|---|
| Milestone 8 | 84 | 56 KiB | 0.67 | none yet |
| Milestone 12, after trimming | 609 | 339.9 KiB | 0.56 | 350 KiB |
| Third Studio and practice expansion | 999 | 513.6 KiB | 0.51 | 550 KiB |
| Curriculum expansion | 1,680 | 874.6 KiB | 0.52 | 950 KiB |

The budget in `scripts/perf-budgets.ts` is `950 * KIB`. The headroom is 950 − 874.6 = 75.4 KiB. At 0.52 KiB per document, that is 75.4 / 0.52 ≈ 145 more documents. The last expansion added 171 documents at once (1,680 − 1,509), so the next one of that size breaks the budget.

Compression changes the transfer, not the parse. Measured on today's file, gzip brings 874.6 KiB down to about 213 KiB on the wire. But the browser still parses 874.6 KiB of JSON and builds MiniSearch's structures from it on the first Ctrl+K. Stored fields (the title, excerpt and link shown in each result) are about 374 KiB of it, about 43%.

So what happens as content grows? You have three levers, in order of cost:

1. **Shrink each document.** `DECISIONS.md` ("Search index size") already names the next step: derive `type` and `href` from the document id instead of storing them, about 31 KiB.
2. **Give the file a content-hashed name**, such as `/search-index.3f9a1c.json`, served with `immutable`. Revalidation then disappears entirely, and a new build simply points pages at a new name.
3. **Split it.** Load titles first and full text only when a query needs it, or search on the server. Each step trades a simpler cache for more pieces to run and keep correct.

## What the service worker decides

`strategyFor` in `lib/offline/caching.ts` maps every request to one of four strategies. It is a pure function, so `tests/unit/offline-caching.test.ts` can test it without a browser.

| Strategy | Requests | Behaviour |
|---|---|---|
| `bypass` | `/api/**`, any non-GET, other origins, `/sw.js` itself, RSC payloads (header `RSC: 1`, `next-router-prefetch`, or `?_rsc=`), other `/_next/` paths | The worker does not answer; the browser fetches normally |
| `page` | Navigations | Network first; the cached copy if the network fails; a redirect to `/offline?from=...` for a page never visited |
| `swr` | `/_next/static/**` in production, `/sandbox/runtime.js`, `/search-index.json`, the manifest, fonts, images and other static files | Stale-while-revalidate |
| `network-first` | `/_next/static/**` in development | Network; the cache only when offline |

Three details are worth copying. First, `/api/**` is never cached, as the README's "Offline" note says, because every API response may carry account state. Second, `isCacheableResponse` stores only complete same-origin `200` responses that were not redirected and do not set a cookie, and pages must be HTML. Third, cache names include a version that `scripts/build-sw.ts` sets to the build time, and the `activate` handler deletes every `hoist-sw-` cache from another version. Each deploy therefore starts every device with empty caches. That is the deploy-as-invalidation idea again, applied on the device.

The caches are bounded: `MAX_PAGES = 60` and `MAX_ASSETS = 1500`, trimmed oldest first in `lib/offline/sw.ts`.

## Caching patterns

When you add a cache on the server, there are four common ways to wire it to the source of truth.

- **Cache-aside.** The application checks the cache. On a miss it reads the database itself, then puts the result in the cache. On a write it updates the database and deletes the cache entry.
- **Read-through.** The application only talks to the cache. On a miss the cache loads from the database by itself, using a loader function you give it.
- **Write-through.** Every write goes to the cache and the database in the same operation, and succeeds only when both do.
- **Write-behind** (also called write-back). Writes go to the cache and return at once. The cache writes to the database later, often in batches.

| Pattern | Who loads on a miss | Write cost | Main risk | Fits |
|---|---|---|---|---|
| Cache-aside | Application | Database write plus a delete | A stale entry if the delete is lost or races a read | Read-heavy data, a few known write paths |
| Read-through | Cache library | Same as cache-aside | Every read now depends on the cache layer being up | Many readers sharing one loader |
| Write-through | Both together | Two writes on every change | Slower writes; caches data nobody reads | Data read soon after it is written |
| Write-behind | Cache, later | Very cheap at write time | Writes lost if the cache fails before flushing | Counters and analytics where losing a little is acceptable |

Take Hoist's certificate page as a worked example. Today it reads the database on every request. If it became hot, cache-aside fits: certificates are written once by `maybeIssueCertificates` and read many times. The one write that matters is deletion, because a certificate disappears with its account. The account-deletion path must delete the cache entry, or a deleted learner's name stays public until the entry expires.

Progress sync is the opposite case. It is write-heavy, every write is personal, and losing one is not acceptable. Write-behind would put a learner's work in a place that can lose it. Hoist already has the right shape: the device's IndexedDB is the fast local copy, and the server is written through the sync queue.

## Invalidation

**Invalidation** is making a cache stop serving a copy that is no longer correct. There are four main ways.

| Method | How it works | Strength | Weakness |
|---|---|---|---|
| TTL | Each entry expires after a fixed **time to live** | Simple; needs no coordination | Data is wrong for up to one TTL; short TTLs cost hit ratio |
| Versioned keys | The key or URL includes a version or content hash | Instant and exact; old copies are never wrong, only unused | Something must hand out the new name |
| Explicit purge | You call the cache and delete entries | Precise when it works | Easy to miss an entry; slow and partial at a CDN |
| Event-driven | A change event triggers the purge or update | Ties freshness to the actual change | Needs reliable delivery of the event |

Event-driven invalidation is only as good as the event. If the database commit succeeds and the event is lost, the cache stays wrong with no expiry to save it. The outbox pattern in [Asynchronous work](05-asynchronous-work.md) is the usual fix: write the event in the same transaction as the change, and deliver it afterwards.

### Why "just purge it" fails at a CDN

Purging one cache server is a single call. A CDN has many edges, each with its own copy. Suppose Hoist used a CDN with 50 edge locations (an assumption) and purged every content page on each deploy:

- 820 pages × 50 edges = 41,000 cached objects to drop.
- If each edge refetched every page once, the origin would send 41,000 × 87 KiB ≈ 3.4 GiB of HTML, uncompressed.

The bytes are not the problem. A purge spreads to edges over seconds, not all at once, so for a while some edges serve the new page and some the old. An edge can refill from an origin replica that has not finished deploying, and then hold the old page for a full TTL. Some purge calls fail or hit rate limits, and you may not notice. And no purge reaches a learner's browser cache or service worker; those keep whatever headers told them to keep.

Versioned keys avoid all of this. A new build produces new asset names, so there is nothing to purge: old names are simply no longer requested.

### The trade-off for Hoist

For Hoist, the choice is: content-hashed names and `immutable` for every asset that can have one, including the search index, and a short shared-cache TTL with stale-while-revalidate for HTML, for example `s-maxage=300, stale-while-revalidate=86400`. A purge after deploy is then only a speed-up. When it partly fails, an edge serves the old page until its five minutes run out, plus one more stale response while it refreshes. That old page links to the old build's hashed assets, so keep those on the origin for a day after each deploy; the edges usually still hold them anyway. The cost is that a content fix takes about five minutes to reach everyone. For a learning product that is an acceptable cost; for a price change or a security fix it is not, so those go through feature flags or the server ([Feature flags and gating](../05-delivery/04-feature-flags-and-gating.md)).

## Stampedes and hot keys

A **cache stampede** happens when a popular entry expires and many requests miss at the same moment, all go to the origin, and all rebuild the same thing. A **hot key** is a single entry that receives a large share of traffic, such as the landing page or the first lesson.

Here is the arithmetic for a hot lesson page. Assume 20 requests a second reach one edge for it at peak, and a dynamic render at the origin takes 200 ms. When the entry expires, every request in the next 200 ms misses: 20 × 0.2 = 4 origin requests from that edge. Across 50 edges that is 200 renders of one page at once. If renders slow down under load, the window grows and more requests miss. That feedback is what turns a stampede into an outage.

Three defences, often combined:

- **Request coalescing.** Only the first miss fetches; later misses wait for that same result. `lib/search/client.ts` does this inside one page: two quick Ctrl+K presses share one `loading` promise. Many CDNs offer the same for an edge.
- **Soft TTL with stale-while-revalidate.** Keep serving the old copy after its soft expiry while one request refreshes it. Learners never wait, and the origin sees one refresh per edge.
- **Jittered expiry.** Add a random amount to each TTL so entries written together do not expire together. It is the same idea as jitter in retry backoff ([Resilience patterns](09-resilience-patterns.md)).

*Illustrative sketch, not code from the repository:* coalescing in a server-side cache-aside helper.

```ts
const inFlight = new Map<string, Promise<string>>();

export async function getCoalesced(
  key: string,
  cache: { get(k: string): Promise<string | null>; set(k: string, v: string, ttlS: number): Promise<void> },
  load: () => Promise<string>,
): Promise<string> {
  const hit = await cache.get(key);
  if (hit !== null) return hit;
  let pending = inFlight.get(key);
  if (!pending) {
    pending = load()
      .then(async (value) => {
        const ttl = 300 + Math.floor(Math.random() * 60); // jitter: 300 to 359 seconds
        await cache.set(key, value, ttl);
        return value;
      })
      .finally(() => inFlight.delete(key));
    inFlight.set(key, pending);
  }
  return pending;
}
```

This coalesces within one process only. With several app servers each still makes its own request, which is usually fine.

## What must never be cached

Some data must never sit in a shared cache, because the cache would show it to the wrong person:

- **Per-user progress**: completions, XP, saved code, streaks.
- **Entitlement**: whether this learner may open Pro content.
- **Anything decided by a session cookie.**

The README's "Access gating" section states the rule for Pro content: a locked item renders a lock screen and "never sends its content (prose, starter code, solutions, review cards) to the browser". `checkAccess` in `lib/access/server.ts` reads the session only for a Pro item while billing is on, so in that case the same URL returns the full lesson to a Pro learner and a lock screen to everyone else. Next.js marks that page dynamic and sends `private, no-cache, no-store, max-age=0, must-revalidate`.

Now imagine someone sets a CDN rule "cache everything under `/lessons/` for an hour, ignoring origin headers" to raise the hit ratio. The first learner to open `/lessons/algorithms/binary-search` (a Pro lesson) after expiry fills the edge. If that learner had Pro, every free learner served by that edge gets the full lesson for an hour. The server-side gate is still correct; the cache bypassed it.

A **cache key** is what a cache uses to decide whether two requests are the same. By default it is the URL. The `Vary` response header adds request headers to the key: `Vary: Cookie` means "a different cookie is a different entry". That is safe but makes the hit ratio close to zero, since every session cookie is unique. Next already sends `Vary` for its router headers (`rsc`, `next-router-state-tree` and others) and adds an `_rsc` query parameter because many CDNs ignore `Vary`. The better fix is Hoist's existing one: keep personal data out of shared responses. The dashboard reads progress in the browser. The search index is shared by everyone, so it holds only what any visitor may see: for display it stores a title, a short excerpt, a label, the link and the access level, and the words it indexes come from titles, summaries, concept tags, section headings and the first paragraph of a challenge statement (`lib/search/build.ts`), never lesson sections, starter code or solutions.

The device cache needs the same thought. `isCacheableResponse` does not read `Cache-Control`, and signing out (`signOutLocal` in `lib/progress/sync.ts`) clears IndexedDB but not the service worker's page cache. So with billing on, a Pro lesson visited on a shared computer stays in that browser's page cache after sign-out, and the next person could see it offline. Online, the network-first page strategy fetches the lock screen instead. Raise it in review: should the worker skip `no-store` pages, or should sign-out delete the `hoist-sw-` page cache? Either is a few lines. [Security and multi-tenancy at scale](11-security-and-multi-tenancy.md) covers isolation more broadly.

## Measuring a cache

A cache you do not measure may be doing nothing, or doing harm. Track three numbers.

**Hit ratio.** Hits divided by all requests. Measure it by bytes as well as by count: a CDN can hit 95% of requests and still send most bytes from the origin if the misses are the large files. At a CDN, the `Age` response header shows how many seconds a copy has been held, and most CDNs add a header saying hit or miss.

**Staleness.** How old the data was when it was served, compared with the source of truth. For Hoist's HTML under the TTL suggested above, the answer is "about five minutes after a deploy", so measure the time from deploy to the first new page served at each edge. A cache with a high hit ratio and unbounded staleness is a bug.

**Memory and eviction.** How large the cache is, and how often entries are removed to make room. If entries are evicted before they are read again, the cache costs memory and saves nothing. On the device, the bounds are `MAX_PAGES` and `MAX_ASSETS`, and the `/offline` page lists the cached pages (`components/offline/CachedPages.tsx`). In DevTools, the Network panel marks responses served "(ServiceWorker)" or "(disk cache)", and the Application panel shows each `hoist-sw-` cache.

Turn the important numbers into alerts and budgets, as `scripts/perf-budgets.ts` does for the search index size. [Observability](../04-systems/06-observability.md) explains how to collect them and [Capacity, cost and SLOs](10-capacity-cost-and-slos.md) how to set targets.

## Key takeaways

- Every cache layer is shared by a different group: one browser, one site on one device, everyone near an edge, every user of the app, every query. Who shares a layer decides what it may hold.
- Content built at build time is the easiest cache there is: the deploy is the only change, so content-hashed `immutable` assets and versioned service worker caches need no purge.
- The search index is a derived artifact with a budget: 874.6 of 950 KiB, about 0.52 KiB per document, room for roughly 145 more documents before something must change.
- Prefer versioned keys and short TTLs with stale-while-revalidate over purges; a CDN purge is slow, partial and never reaches browsers, so treat it as a speed-up, not as correctness.
- Per-user progress and entitlement never belong in a shared cache; keep personal data out of shared responses, and check that device caches respect `no-store` and sign-out too.

## Try it

Pick five Hoist URLs: a free lesson (`/lessons/first-steps/printing`), a Pro lesson with billing on (`/lessons/algorithms/binary-search`), one hashed chunk under `/_next/static/chunks/`, `/search-index.json`, and `GET /api/progress`. For each, fill one row of a table with five columns: the `Cache-Control` header you would send, the service worker strategy from `lib/offline/caching.ts` that applies today, the CDN rule you would set (cache or bypass, TTL, cache key), the invalidation trigger (deploy, content hash, event, or none), and what would go wrong if you got that row's caching too loose. Then run `npm run build` and `npm start`, open each URL with DevTools open, and compare the headers you see with the ones you wrote. Note any row where they differ and decide which is right.

## Senior signals

- Before adding a cache, they ask who shares it and what personal data could reach it, and they write the cache key and the invalidation trigger in the design, not only the TTL.
- They prefer a URL that changes when the content changes over a purge, and when they must purge, they design for the purge arriving late or partly failing.
- They put the cache's hit ratio, staleness and size on a dashboard or budget, and they remove a cache whose savings do not justify its complexity.

---

Next: [Asynchronous work: queues, workers and the outbox](05-asynchronous-work.md)
