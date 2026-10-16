# Networking for application engineers

> **Reading time:** 18 minutes
> **Prerequisites:** [Mental models of the JavaScript runtime](04-the-javascript-runtime.md), [Performance engineering](../04-systems/01-performance.md)
> **Summary:** What actually happens between `fetch()` and a response: DNS, TCP, TLS, HTTP versions, connections, proxies and timeouts, and how each shows up in a real product.

When a page feels slow, or a request fails one time in fifty, most engineers look at their own code first. But many "slow" and "flaky" web bugs are the network doing what it was designed to do, in a way the engineer never pictured. A request waits for a free connection. A new connection crosses an ocean three times before any data arrives. A proxy rewrites a header.

You do not need to be a network engineer to reason about these. You need a small, accurate model of what happens between `fetch()` and the response, and the habit of measuring before you guess. This chapter builds that model with examples from Hoist.

## The life of a request

Picture a learner in Lisbon opening a Hoist lesson served from a machine in Virginia. Before any HTML arrives, five things happen in order.

1. **DNS lookup.** DNS (the Domain Name System) turns a name like `hoist.example` into an IP address. The browser checks its own cache and the operating system's, then asks a **resolver**, usually run by the learner's internet provider. A cached answer at the resolver costs one trip to the resolver. A miss costs more.
2. **TCP handshake.** TCP (Transmission Control Protocol) gives two machines a reliable, ordered stream of bytes over a network that loses and reorders packets. Opening a connection takes a three-step exchange, so the browser waits one full trip to the server and back before it may send anything.
3. **TLS handshake.** TLS (Transport Layer Security) encrypts the stream and proves the server's identity. TLS 1.3, which current browsers prefer, adds one more trip. TLS 1.2 adds two.
4. **Request.** The browser sends a method, a path, headers and maybe a body.
5. **Response.** The server works out an answer and sends it back. The time from sending the request to receiving the first byte of the reply is **time to first byte** (TTFB): one trip plus the server's working time.

The unit of cost here is the **round trip**: a message going to another machine and the reply coming back. Its duration is the **round-trip time** (RTT). Almost every step costs one round trip, and no step can start before the previous one ends.

Here is a rough estimate for that learner's first request. Light in optical fibre travels about 200,000 km per second, or 5 microseconds per kilometre. Lisbon to Virginia is roughly 6,000 km, so one way takes at least 30 ms and a round trip at least 60 ms. Real routes are longer than a straight line and pass through routers, so assume 100 ms.

| Step | Round trips | Estimated time at 100 ms RTT |
|---|---|---|
| DNS lookup (resolver has it cached) | 1 to the resolver, often nearby | 10 to 30 ms |
| TCP handshake | 1 | 100 ms |
| TLS 1.3 handshake | 1 | 100 ms |
| Request and first byte | 1, plus server time | 100 ms + server time |
| **Total before the first byte** | **3 to the server, plus DNS** | **about 320 ms + server time** |

A third of a second passes before the server does any work, and geography sets it. Code optimisation cannot change it. Only fewer round trips, or shorter ones, can.

### Orders of magnitude worth remembering

These are **orders of magnitude, not measurements**. Use them to tell a microsecond problem from a millisecond problem from a second problem.

| What | Roughly |
|---|---|
| Request to a server on the same machine (`localhost`) | tens of microseconds |
| Round trip inside one data centre | under 1 ms |
| Round trip within one country or small continent | 10 to 50 ms |
| Round trip across an ocean | 70 to 150 ms |
| Extra delay added by a mobile phone network | 20 to 100 ms or more |
| Round trip through a geostationary satellite | about 600 ms |
| DNS lookup the browser already cached | about 0 ms |

Look at the first row. Ten requests in a row feel instant on `localhost` and take over a second on a train, which is why Hoist's performance tests throttle the network.

## Latency, bandwidth and why round trips dominate

**Latency** is how long one message takes to arrive; read it as the round-trip time. **Bandwidth** is how many bytes per second a link carries once data is flowing. "Fast internet" usually means bandwidth. For web pages, latency usually matters more.

A new TCP connection does not start at full speed. The sender may only have a small amount of unacknowledged data in flight, called the **congestion window**. A common starting window is 10 packets, about 14 KB, and it roughly doubles every round trip without loss. This phase is **slow start**. It stops a new connection from flooding a link it knows nothing about.

Take a real Hoist file, `public/search-index.json`, which the search dialog downloads. It is about 875 KiB on disk and about 213 KiB after gzip at the default level. Estimate its arrival on a fresh connection with a 100 ms round trip and a 100 Mbit/s link:

- **Bandwidth alone:** 213 KiB is about 1.75 million bits. At 100 million bits per second, that is about 17 ms.
- **Slow start:** the window sends about 14 KB, then 29 KB, then 58 KB, then 117 KB, about 218 KB in total after four round trips. Four round trips at 100 ms is **about 400 ms**.

The link could carry the file in 17 ms, but round trips make it over twenty times slower. Real congestion control varies, so treat this as an estimate.

Now the opposite case. Hoist's slow test profile is 1.6 Mbit/s down with 150 ms of latency (`tests/perf/editor-tti.spec.ts`). There, 213 KiB takes about 1.0 s on bandwidth alone and the uncompressed 875 KiB about 4.3 s, so compression matters more than anything else. `DECISIONS.md` ("Milestone 12 — performance round 2") makes the same point about the editor: the roughly 380 KiB a React and CodeMirror editor needs takes over 2 s to arrive on that profile (about 1.9 s for the bytes alone), so a 2 s budget asserted there would measure the network, not the app.

Ask which one you are short of before you optimise:

| Symptom | Usually latency-bound | Usually bandwidth-bound |
|---|---|---|
| Many small requests, each one waiting on the last | Yes | |
| One large file on a slow link | | Yes |
| Fast on Wi-Fi, slow on a phone in the same building | Yes | Sometimes |
| Gets better when you shrink the file | | Yes |
| Gets better when you send fewer requests, or send them in parallel | Yes | |

The most common latency trap in application code is a chain: fetch the user, then use the id to fetch progress, then use progress to fetch the next lesson. That is three round trips in a row where one combined response would cost one. Count the round trips a screen needs when you design its API; [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md) covers the shape of those APIs.

## HTTP/1.1, HTTP/2 and HTTP/3

The three HTTP versions in common use differ mainly in how they use connections.

**HTTP/1.1** sends one request on a connection and waits for the whole response before sending the next. The connection can be reused afterwards (**keep-alive**), which saves the handshakes, but while one response downloads nothing else can use it. This is **head-of-line blocking**: the item at the front of the line holds up everything behind it. For parallelism, browsers open several connections per host. Chrome and Firefox allow **six** for HTTP/1.1. A seventh request to that host waits for one to free up.

**HTTP/2** adds **multiplexing**: many requests and responses share one TCP connection, cut into small interleaved frames. A large response no longer blocks a small one, and the handshakes are paid once per host. But TCP delivers bytes strictly in order, so one lost packet stalls every stream on the connection until it is resent. Head-of-line blocking moved down a layer. You rarely notice on a wired network; you can on a lossy mobile one.

**HTTP/3** runs over **QUIC**, a transport built on UDP (a protocol with no ordering or delivery guarantees of its own). QUIC handles reliability per stream, so a lost packet delays only its own stream. It also merges the transport and TLS 1.3 handshakes into one round trip.

| | HTTP/1.1 | HTTP/2 | HTTP/3 |
|---|---|---|---|
| Transport | TCP | TCP | QUIC over UDP |
| Requests in flight per connection | 1 | Many | Many |
| Connections per host the browser opens | Up to 6 | 1 | 1 |
| Head-of-line blocking | Per connection, at the HTTP level | Per connection, at the TCP level when packets are lost | Per stream only |
| Round trips to first byte on a new connection (excluding DNS) | 3 with TLS 1.3 (TCP, TLS, request) | 3 | 2 (QUIC with TLS, request) |
| Needs encryption in browsers | No | Yes, in practice | Yes |

The last row matters for local testing. Browsers speak HTTP/2 and HTTP/3 only over TLS. Hoist's `npm start` runs `next start`, which serves plain HTTP from Node, so every local measurement of Hoist is HTTP/1.1 with the six-connection limit. A production deployment behind a TLS-terminating proxy would usually speak HTTP/2 or HTTP/3 to browsers.

## A true story: six connections

In milestone 12, Hoist's lesson page missed its "editor interactive" budget: over 3 s at 4x CPU slowdown against a 2 s target. `DECISIONS.md` records the second performance round under the heading "Where the time went was measured, not guessed". The team recorded traces that put main-thread tasks, CPU samples and network requests on one timeline. One of the four causes they found was purely about the network:

> right after hydration the service worker's install re-fetched every asset and Next prefetched every header and glossary link, so the editor's chunks queued behind a dozen requests on six HTTP/1.1 connections.

The page has just hydrated (React has attached to the server-rendered HTML), and three groups of requests start almost together:

- **The editor's chunks.** `lib/editor/LazyCodeEditor.tsx` starts importing CodeMirror from an effect, which runs only after hydration, so these requests are created late.
- **Prefetches.** Next's `Link` prefetches every link that enters the viewport. The header's eight links and a lesson's glossary terms are all in view on load. The comment in `components/ui/IntentLink.tsx` describes the result: a dozen or more prefetch requests on every page, plus those routes' scripts.
- **The service worker install**, which downloads every asset so the site works offline.

All three go to one host, which on HTTP/1.1 gets six connections. The prefetches and install downloads were created first and took them, so the editor's chunks waited. In DevTools that shows as a long **Stalled** bar: time spent waiting for a free connection. Every request was correct; the most important one was simply last in line.

### What fixed it

PROGRESS.md (same heading) lists the fix. It stopped the less important requests during start-up rather than making anything faster:

- **Prefetch on intent.** `IntentLink` wraps `next/link` with `prefetch={false}` and calls `router.prefetch(href)` on hover, focus or touch, which still starts well before a click. The header links (`components/layout/NavLinks.tsx`), the wordmark and glossary terms (`lib/mdx/Term.tsx`) use it. Footer links and the landing track list do not prefetch at all.
- **Service worker after the page settles.** `whenSettled` in `components/offline/OfflineUi.tsx` waits for `load`, then until at least 4 s after navigation, then for an idle period, before registering. The first visit is still offline-ready a few seconds later. How the worker itself behaves is in [Offline and resilience](../04-systems/05-offline-and-resilience.md).

These shipped together with editor loading changes, and PROGRESS.md reports their combined effect: the lesson page's Lighthouse score rose to 96 and the editor went from 3.0 s to 1.7 s.

### Would HTTP/2 have hidden it?

Partly. HTTP/2 has no six-connection queue, so the Stalled bars would mostly go. But the editor's chunks would still share bandwidth with a dozen other downloads, and on the slow profile bandwidth is what is short. Doing less unimportant work during start-up fixes the cause on every protocol.

That is the trade-off I would choose for Hoist in production. Put a TLS-terminating proxy in front of the Node process and let it speak HTTP/2, and HTTP/3 where available, to browsers: that removes the connection queue and saves handshakes without changing app code. Keep the app, scripts and fonts on one origin, as Hoist's self-hosted fonts already do, so no page pays for a second DNS lookup and TLS handshake. And keep the start-up discipline, because a better protocol does not make unneeded bytes free. The cost is one more component to configure and watch, and the next sections show where it can surprise you.

## Requests that outlive the page

When a tab closes, the browser may cancel any request that page had in flight. That is a problem for the last save.

Hoist syncs a signed-in learner's progress through a queue in IndexedDB. `lib/progress/sync.ts` sends queued events to `/api/progress/sync` in batches of up to 200 (`SYNC_BATCH_SIZE`), one second after the last change. When the tab becomes hidden it flushes at once, from `startSync`:

```ts
const hidden = () => {
  if (document.visibilityState === "hidden") void flush({ keepalive: true });
};
```

`flush` passes the flag to the `api` helper in `lib/auth/client.ts`, which passes it to `fetch`. A **keepalive request** may finish after its page is gone. (Despite the name, this is unrelated to HTTP keep-alive connections.) The code listens for the switch to hidden rather than `unload`; on phones that switch is often the last event a page reliably gets.

Keepalive has a hard limit. The Fetch standard caps the combined body size of a page's in-flight keepalive requests at **64 KiB**. A request that would exceed it is never sent: `fetch` rejects at once with a `TypeError`. The body must also be complete up front; streaming bodies are not allowed.

Apply that to Hoist. A batch holds up to 200 events, a saved-code event carries whole files, and the server accepts sync bodies up to 8 MiB (DECISIONS, "Request checks"). So a large hidden-tab flush can be refused by the browser before it leaves. Then `api` throws an `ApiError` with status 0, `flush` treats it like being offline and schedules a retry, and the events stay queued, because the client deletes only what the server acknowledged. If the page lives on, the retry is an ordinary request without the 64 KiB cap. If it dies, the next visit sends the queue. Nothing is lost.

That safety comes from the design: the request is an attempt, and the durable record is local.

## Proxies, load balancers and the client IP

In production the browser rarely talks to your app directly. A **reverse proxy** accepts the browser's connection and opens its own to the app. A **load balancer** is a reverse proxy that spreads requests across several copies of the app. Proxies often **terminate TLS**: encryption ends at the proxy, which talks plain HTTP to the app over a private network.

The connection your app receives now comes from the proxy, so its address is the proxy's. Proxies pass the original details in headers:

- `X-Forwarded-For`: a comma-separated list of addresses, the client's first, then one per proxy that added itself.
- `X-Real-IP`: a single address, set by some proxies.
- `X-Forwarded-Proto`: the scheme the browser used, such as `https`.

Hoist rate-limits login, sign-up and password routes per client IP with a token bucket in `lib/auth/rate-limit.ts`. `clientIp` in `lib/auth/request.ts` takes the first `X-Forwarded-For` entry, then `X-Real-IP`, else `"unknown"`.

A header is only text, and a client can send any header it likes. If the proxy **appends** to a client-supplied `X-Forwarded-For`, the first entry is whatever the client wrote, so an attacker can invent a new address per login attempt and get a fresh bucket each time. `DECISIONS.md` ("Request checks") and the comment on `clientIp` state the rule: the deployment must sit behind a proxy that **overwrites** these headers, or clients choose their own bucket.

This was left as is on purpose. The end-to-end suites send a random `X-Forwarded-For` to give each test its own bucket (`tests/e2e/access-helpers.ts`). `SECURITY.md` recommends, before a public launch, trusting the header only when a `HOIST_TRUST_PROXY` setting says a proxy sets it, plus a per-email login bucket; the README marks that setting as not built yet. A common general approach is to count your own proxies and read the entry that many places from the right, since only those were written by machines you control.

Two more proxy effects:

- **Scheme and host.** Behind a TLS-terminating proxy the app may see `http` where the browser used `https`. That is one reason `expectedOrigin` in `lib/auth/request.ts` prefers the configured `HOIST_PUBLIC_URL`, which the README says to set in production. The security side of that check is in [Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md).
- **State in one process.** Rate-limit buckets live in one process's memory, so two copies behind a load balancer give an attacker twice the rate. The header comment in `lib/auth/rate-limit.ts` names the fix: a shared store behind the same `RateLimiter` interface. Adding a load balancer changes behaviour, not only capacity. [Concurrency and race conditions](06-concurrency-and-race-conditions.md) covers several processes sharing data.

## Timeouts at every layer

Each step of a request can stall, and each has its own timeout, often set by someone else:

| Layer | What it waits for | Who sets the limit |
|---|---|---|
| DNS | The resolver's answer | The operating system and the browser |
| Connect | The TCP handshake to finish | The operating system, and the browser on top |
| TLS | The handshake to finish | The browser |
| First byte | The server to start answering | The browser, the proxy, the server |
| Idle | Silence on an open connection | Each machine on the path, separately |

A plain `fetch` has no timeout of its own. If a server accepts the connection and never answers, the request can wait for minutes, depending on the browser and operating system. The learner sees a spinner that never stops.

So the app needs its own timeouts, chosen from what the user is waiting for. Hoist has several:

- `lib/progress/latest-code.ts` waits at most 4 s (`SERVER_CODE_TIMEOUT_MS`) for the account's copy of the learner's code, using an `AbortController` and a timer, then shows the device's copy.
- `lib/playground/snippets.ts` gives up uploading a saved snippet after 10 s (`SYNC_TIMEOUT_MS`).
- `lib/content/playwright-host.ts` uses `AbortSignal.timeout(timeoutMs)`, the shorter modern form.

The `api` helper used by sync sets none. If a sync request hangs, `flush` keeps returning the same in-flight promise until the browser gives up. No data is at risk, since the queue holds the events, but sync shows "syncing" all that time. Whether that needs a timeout is a judgement call. What matters is that you can say, for every request, how long it may take and what happens next.

**Idle timeouts** cause the strangest failures, because two machines disagree. Node closes an idle keep-alive connection after `server.keepAliveTimeout`, 5,000 ms by default on Node 24, the version Hoist was measured on. A proxy may keep its connections to the app open far longer. When it reuses one that Node just closed, the request fails and the proxy returns an error, often a 502, for a request that did nothing wrong. Rare, seemingly random failures like this are the mark of a timeout mismatch. The fix is to make the server's idle timeout longer than the proxy's, so the proxy always closes first.

A timed-out request may still have reached the server, so retries must be safe to repeat; [Offline and resilience](../04-systems/05-offline-and-resilience.md) covers backoff and idempotency.

## Tools

**The DevTools Network panel.** Reload with the Network tab open, click a request, and open its **Timing** tab:

| Phase | What it means | Usually points to |
|---|---|---|
| Queueing | The browser has not started on it, often because higher-priority work came first | Too many requests at once |
| Stalled | Waiting before sending, including waiting for a free connection | The six-connection limit on HTTP/1.1 |
| DNS Lookup | Resolving the name | A new or uncached host |
| Initial connection | The TCP handshake (QUIC's handshake for HTTP/3) | A new connection |
| SSL | The TLS handshake | A new connection |
| Request sent | Writing the request | Rarely significant, except large uploads |
| Waiting for server response | Time to first byte | The server, or a long round trip |
| Content Download | Receiving the body | Bandwidth and file size |

Right-click the column header to add **Protocol** and **Connection ID**, which show each request's HTTP version and which requests shared a connection. The **Throttling** menu has built-in profiles; add a custom one with 1,600 kbit/s down, 750 kbit/s up and 150 ms latency to match Hoist's.

**`curl -v`** prints each step as it happens, including the headers sent and received, with no browser cache or service worker in the way.

**`curl -w`** prints timing variables after the request. Save this as `timing.txt`:

```text
       dns: %{time_namelookup}s
   connect: %{time_connect}s
       tls: %{time_appconnect}s
     ready: %{time_pretransfer}s
first byte: %{time_starttransfer}s
     total: %{time_total}s
      size: %{size_download} bytes
   version: %{http_version}
```

Run `curl -s -o /dev/null -w "@timing.txt" --compressed http://localhost:3000/privacy`. In PowerShell, type `curl.exe` to avoid the built-in `curl` alias, and use `-o NUL`. Every time is measured **from the start**: subtract `dns` from `connect` for the TCP handshake, and `ready` from `first byte` for the server's working time. `tls` is zero over plain HTTP. `--connect-timeout` and `--max-time` let you test your own timeouts.

As in [The debugging method](02-the-debugging-method.md), write down which phase you expect to be large before you look. If you guessed "slow server" and the time is in Stalled, your model was wrong, and learning that is worth more than the fix.

## Key takeaways

- The round trip is the unit of cost: a fresh HTTPS request pays for DNS, TCP, TLS and the request itself before any server work, and only fewer or shorter round trips reduce it.
- Slow start makes small and medium files latency-bound on fast links, so count round trips first and shrink bytes when the link is slow.
- HTTP/1.1 queues requests behind six connections per host, HTTP/2 shares one TCP connection but still stalls on packet loss, and HTTP/3 over QUIC limits that stall to one stream.
- Hoist's editor waited behind prefetches and a service worker install on six HTTP/1.1 connections; the fix was to stop competing requests during start-up, which helps on every protocol.
- Proxies change what the app sees: client IP headers must be overwritten by a trusted proxy, idle timeouts must be ordered, and every request a user waits on needs an application timeout.

## Try it

Build and start Hoist (`npm run build`, then `npm start`, on port 3000). Take three URLs: a static page (`/privacy`), the search index (`/search-index.json`) and an API call (`/api/auth/session`). Run the `curl -w` command from [Tools](#tools) three times on each and record the median of each phase. Then load each in the browser with the Network panel open and cache disabled, unthrottled and then with Hoist's profile (1,600 kbit/s, 150 ms). For every phase, write one sentence on why it is the size it is: which is near zero because you are on `localhost`, which grows with file size, and which is the server working. Compare `size_download` with and without `--compressed` for the search index against this chapter's estimates. Finally, load a lesson page with throttling on and look for a long Stalled bar; if you find one, name the requests holding the six connections at that moment.

## Senior signals

- When a page is slow, they open the timing breakdown and name the large phase (stalled, connect, first byte or download) before proposing a fix.
- They count the round trips a screen needs during API design and ask what it costs at 150 ms of latency, not on `localhost`.
- They know what sits between the browser and the app in production (proxies, TLS termination, load balancers, their headers and timeouts) and write down which headers the app may trust and why.

---

Next: [Designing for change](../02-design/01-designing-for-change.md)
