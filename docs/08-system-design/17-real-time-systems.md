# Real-time systems

> **Reading time:** 18 minutes
> **Prerequisites:** [Networking for application engineers](../01-foundations/07-networking-for-application-engineers.md), [Asynchronous work: queues, workers and the outbox](05-asynchronous-work.md), [Resilience patterns](09-resilience-patterns.md), [Four worked case studies](12-case-studies.md)
> **Summary:** Long-lived connections at scale: choosing a transport, planning for connections rather than requests, fan-out, presence, per-connection backpressure and resumable delivery.

## What changes when the server talks first

Most of this section plans for requests: a browser asks, a server answers, and capacity is "how many requests a second".

A **real-time feature** is one where the server sends data the moment something happens, without the browser asking first. Examples are a chat message, a live score, a "your teacher is watching" banner, or progress made on a laptop appearing on a phone. To do that, the server must already hold an open path to the browser. That path is a **long-lived connection**: one that stays open for minutes or hours, mostly idle, waiting for something to send.

That one change moves the unit of capacity. You no longer ask "how many requests a second?" You ask "how many connections are open at once, and how many messages a second do they carry?" An idle connection still costs memory, a file handle and a heartbeat. And the failures move too. The happy path, one message to one connected browser, is easy. The hard cases are:

- **Slow consumers:** a browser on a bad mobile network that cannot read as fast as you send.
- **Deploys:** every restart closes every connection on that server, so every deploy forces clients to reconnect.
- **Reconnect storms:** many clients reconnecting in the same few seconds, each paying for a handshake, authentication and a catch-up read.

[Four worked case studies](12-case-studies.md) already designed one real-time feature in full: case 3, a collaborative playground with WebSockets, a CRDT, a room directory with a lease and snapshots. This chapter covers the layer under any real-time feature, of which case 3 is one consumer, as are the [chat](../09-system-design-case-studies/07-chat-system.md) and [notification](../09-system-design-case-studies/08-notification-service.md) case studies.

## Transports compared

A **transport** here is the mechanism a browser and server use to get messages to the browser. There are four in common use.

- **Short polling.** The browser sends an ordinary request every few seconds: "anything new?" Usually the answer is no.
- **Long polling.** The browser sends a request, and the server holds it open until there is something to say or a timeout passes, perhaps 25 seconds. Then the browser sends the next request at once.
- **Server-sent events (SSE).** The browser opens one HTTP request with the `EventSource` API, and the server keeps the response open, writing small text events into it as they happen. The format is `text/event-stream`.
- **WebSockets.** The browser sends an HTTP request asking to **upgrade** the connection. The server answers `101 Switching Protocols`, and from then on the TCP connection carries framed messages in both directions.

| | Short polling | Long polling | SSE | WebSockets |
|---|---|---|---|---|
| Direction | Browser asks; server answers | Browser asks; server answers when ready | Server to browser only; the browser uses ordinary requests to send | Both ways on one connection |
| Delay before a message arrives | Half the interval on average | Close to zero, plus one round trip after each message | Close to zero | Close to zero |
| Through proxies | Works everywhere | Works, but a proxy idle timeout shorter than the hold time cuts requests | Works if no layer buffers the response; you may need to turn buffering off | Each proxy must allow the upgrade and long idle periods |
| On HTTP/2 | Ordinary requests | Ordinary requests, multiplexed | One stream on the shared connection | Needs a separate extension that not every proxy supports; often a separate HTTP/1.1 connection in practice |
| Reconnect and resume | Nothing to resume; the next poll asks again | You build it: send "since X" with each request | Built in: the browser reconnects, and sends the last `id:` it saw in a `Last-Event-ID` header | You build both: detect the drop, reconnect, send your own "last seen" position |
| Browser connection limits | Shares the host's pool | Holds one of the host's six HTTP/1.1 connections per open request | On HTTP/1.1, each open stream holds one of six connections per host, across all tabs | Not counted against the six; a separate, much higher limit |
| Binary data | Yes | Yes | No; UTF-8 text only | Yes |
| Fits when | Updates are rare and a delay of tens of seconds is fine | You cannot use SSE or WebSockets, or as a fallback | The server pushes and the browser rarely sends; notifications, nudges, live counters | Both sides send often with low delay; editing, cursors, games |

Three rows need a closer look.

**The six-connection limit.** [Networking for application engineers](../01-foundations/07-networking-for-application-engineers.md) showed Hoist's editor chunks stalled behind six HTTP/1.1 connections. An SSE stream holds one of those six for as long as the page is open. Open seven tabs of the same site over HTTP/1.1, and the seventh tab's stream, and every request behind it, waits. Over HTTP/2 the stream shares one connection and the problem goes away. Hoist's `npm start` serves plain HTTP/1.1, so test SSE through the TLS proxy you deploy behind.

**Buffering.** SSE and long polling only work if each event leaves the server as soon as it is written. Any layer that collects the response before forwarding it, such as a reverse proxy, a CDN or a compression step, turns a live stream into one late response. The Next.js streaming guide in this repository (`node_modules/next/dist/docs/01-app/02-guides/streaming.md`) lists these layers and the `X-Accel-Buffering: no` header that turns buffering off in Nginx and similar proxies. Check every layer, including the ones in [API gateways and the edge](16-api-gateways-and-the-edge.md).

**Resume.** SSE is the only transport with resume in the browser. Each event may carry an `id:` line. If the stream drops, the browser waits (the server can set the wait with a `retry:` line, in milliseconds), reconnects, and sends the last id it received in the `Last-Event-ID` request header. The server reads that header and sends what the browser missed. With WebSockets you write all of this yourself, which is why case 3's protocol starts every connection with `hello { lastSeenVersion }`.

One constraint is specific to Hoist. Next.js route handlers can return a streaming response (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/route.md`, "Streaming"), so SSE fits inside the app. The same docs warn that on hosts that run route handlers as short-lived functions, long-running handlers may be cut off and WebSockets will not work (`node_modules/next/dist/docs/01-app/02-guides/backend-for-frontend.md`). A WebSocket server for Hoist would be a separate long-running process.

## Capacity for connections

An idle connection costs four things.

| Cost | What it is | Why it matters |
|---|---|---|
| Memory | Kernel send and receive buffers, TLS state, your own per-connection objects and your send queue | Grows with connections, not with traffic |
| File descriptors | The operating system's handle for each open socket | Many Linux systems default to a soft limit of 1,024 per process; you must raise it |
| TLS handshakes | Key exchange when a connection opens; cheap afterwards | Nearly free in steady state, expensive in a reconnect storm |
| Heartbeats | A small message sent on a timer to prove the path is alive | Traffic and CPU even when nothing is happening |

### Memory

Memory per connection varies with the language, TLS library and buffer sizes. Assume 50 KB per connection as a planning number, then measure your own stack with a load test ([Load and chaos testing](../03-quality/11-load-and-chaos-testing.md)).

- 200,000 concurrent connections × 50 KB = 10,000,000 KB, about 10 GB.

That fits on one large machine, but then one crash or deploy disconnects everyone. Spread over 10 servers, each holds 20,000 connections and about 1 GB.

### File descriptors and ports

Every socket is a file descriptor. A process at the default 1,024 limit refuses new connections with an error that looks nothing like "out of memory", so raise the limit before your first load test.

A second limit hides in proxies. When a proxy opens its own connection to a backend server, each connection uses a local port. The Linux default range is 32,768 to 60,999, about 28,000 ports, for each pair of proxy address and backend address. A proxy that forwards 50,000 WebSockets to one backend address runs out of ports. Spread backends over more addresses or ports, or give the proxy more source addresses.

### TLS

The expensive part of TLS is the handshake; once a connection is open, encryption costs little. So TLS is cheap in steady state and expensive exactly when everyone reconnects at once. Session resumption, where the client presents a ticket from an earlier session and skips most of the key exchange, makes a reconnect cheaper. Plan CPU for the reconnect storm, not the quiet hour.

### Heartbeats

A connection can die without either side being told: a phone moves out of coverage, or a network device in the middle forgets the connection. Many proxies and home routers also close connections that are idle for somewhere between tens of seconds and a few minutes. A **heartbeat** is a small message sent on a timer, both to keep the path from looking idle and to detect a dead peer. The interval must be shorter than the shortest idle timeout on the path.

- 200,000 connections ÷ 30 s = about 6,700 heartbeat messages a second, while nothing is happening.

To reduce it, send heartbeats only on connections that were quiet for the whole interval, and let any real message count as one. SSE can use a comment line (a line starting with `:`) as a heartbeat, which the browser ignores. WebSockets have protocol-level ping and pong frames, but browser JavaScript cannot send a ping, so detection from the browser side usually needs an application message.

## Load balancing long-lived connections

[From one box to many](02-from-one-box-to-many.md) told you to avoid sticky sessions. With long-lived connections you cannot. A connection is sticky to one server for its whole life by construction. The rule changes to this: keep nothing on the connection server that a client cannot rebuild by reconnecting somewhere else. Subscriptions, presence and send buffers live there, but must be rebuildable from the client's "hello".

Three consequences follow.

**Choose least-connections, not round-robin.** A round-robin balancer, which sends each new connection to the next server in turn, spreads new connections evenly. But connections do not end evenly, so the load drifts. A balancer that sends each new connection to the server with the fewest open ones corrects the drift.

**Spread is uneven after deploys.** Take 10 servers with 20,000 connections each, restarted one at a time. Server 1's clients reconnect to servers 2 to 10, and server 1 comes back empty. When server 2 restarts, its clients, including some from server 1, move again. At the end the spread is lopsided, and some clients have moved several times. Two fixes: during a deploy, send reconnecting clients to servers that have already restarted; and after it, let busy servers ask a small share of their clients to reconnect, a few hundred a minute, until the spread is even.

**Draining means closing with a retry hint.** **Draining** is taking a server out of service gently. For requests, it means "finish what is in flight" (chapter 2). A long-lived connection is never finished, so draining means closing it on purpose and telling the client what to do. A WebSocket close frame carries a code. 1001 means "going away", and the registered code 1012 means "service restart". An SSE server can send a `retry:` line before it ends the response. Either way, do not close 20,000 connections in one second. Spread the closes over the drain window.

Every deploy is a reconnect wave. Estimate it before it happens:

| Step | Arithmetic | Result |
|---|---|---|
| Connections on one server | 200,000 ÷ 10 | 20,000 |
| All closed in one second, no jitter | 20,000 ÷ 1 s | 20,000 handshakes and catch-up reads a second |
| Closes spread over 30 s, plus up to 10 s of client jitter | 20,000 ÷ 40 s | about 500 a second |
| Whole fleet, rolling | 10 servers × 20,000 | at least 200,000 reconnects per deploy |

The last row is why the cost of one reconnect matters: every client pays it on every deploy. [Resilience patterns](09-resilience-patterns.md) covers backoff and jitter. Here the reconnect is not a failure; it is planned, every time you ship.

## Fan-out

**Fan-out** is turning one event into many deliveries. There are three shapes.

- **Per user:** one event goes to every connection of one person, such as their laptop and phone.
- **Per room:** one event goes to everyone in a group, such as the participants of case 3's playground.
- **Broadcast:** one event goes to everyone connected, such as "maintenance in ten minutes".

And there are two places to do the work.

- **Fan-out on write:** when the event happens, send a copy of the data to every recipient. Readers do nothing.
- **Fan-out on read:** store the event once. Send each recipient, at most, a short "something changed" message, and let them fetch the data when they need it.

| | Fan-out on write | Fan-out on read |
|---|---|---|
| Cost at publish time | One message per recipient, with the full data | One stored copy, plus small notices |
| Cost at read time | None | One fetch per recipient that cares |
| Recipients offline or slow | Their copies wait in buffers or are lost | Nothing waits; they fetch when they return |
| Data differs per recipient | Must be computed per recipient at send time | Each recipient fetches their own view |
| Fits when | Data is small, the same for everyone, and wanted at once | Data is large, personal, or often not read |

### A backplane between connection servers

With several connection servers, the event and the connection are usually on different machines: the phone's stream is on server 3, the laptop's sync request lands on server 7.

A **backplane** is a pub/sub system that connects the connection servers to each other. **Pub/sub** (publish and subscribe) means senders publish to a named topic and every current subscriber of that topic receives a copy ([Event-driven architecture and streaming](08-event-driven-architecture.md) compares it with log-based streaming). Each connection server subscribes to the topics for the users and rooms whose connections it holds, and unsubscribes when the last one closes. A publisher sends one message; the backplane copies it to each subscribed server; each server copies it to its local connections.

Broadcast is the case where this shape matters most. Work through one broadcast to 100,000 connected learners spread over N = 10 servers, with a 500-byte message.

| Step | Arithmetic | Result |
|---|---|---|
| Messages into the backplane | one publish | 1 |
| Messages out of the backplane | one per server with subscribers | 10 |
| Frames each server writes | 100,000 ÷ 10 | 10,000 |
| Bytes each server sends | 10,000 × 500 bytes | 5 MB |
| Time per server at an assumed 100,000 small frames a second | 10,000 ÷ 100,000 | 0.1 s |
| Total frames to learners | | 100,000 |

The backplane carries 11 messages, not 100,000. That only holds if broadcast uses one shared topic. If each learner has a personal topic and the publisher loops over all of them, the backplane carries 100,000 messages for the same result.

Now suppose the broadcast is a notice ("new content is available") and every learner then fetches something. That is fan-out on read, and its cost moves to the fetch: 100,000 requests. Arriving within one second, that is a reconnect storm by another name. Arriving with jitter over 60 seconds, it is about 1,700 a second. If every learner fetches the same thing, make it a cacheable URL so a CDN absorbs it ([Caching layers and invalidation](04-caching-and-invalidation.md)). If the fetch is personal, spread it out and size the origin for it.

For a backplane, start with what you already run. If Hoist moves to Postgres as [From one box to many](02-from-one-box-to-many.md) plans, Postgres `LISTEN` and `NOTIFY` are a small built-in pub/sub. A notification is delivered only when the transaction that sent it commits, so a nudge can never announce a write that rolled back. Its payload must be shorter than 8,000 bytes in a default build, which suits notices, not data. A dedicated broker earns its place when the message rate or the number of topics outgrows that.

## Presence

**Presence** is short-lived information about who is connected now: online or offline, and sometimes where they are, such as which lesson or which line of code.

**Heartbeats with a TTL.** Each connected client's server records "user U is online" with a **TTL** (time to live), an expiry after which the record disappears on its own. Each heartbeat renews it. With heartbeats every 30 s, a TTL of about 75 s survives one lost heartbeat and marks a user offline at most 75 s after their last heartbeat. You never need a reliable "goodbye" message, which is good, because a phone that loses coverage cannot send one.

**Last-seen.** "Last seen 3 minutes ago" needs a time stored somewhere durable. Do not write it on every heartbeat: 200,000 connections at one write per 30 s would be 6,700 database writes a second for a label nobody reads that often. Write it on disconnect, and at most once every few minutes while connected.

**A grace period.** A client that reconnects within 30 to 60 seconds should not appear to leave and return. Without a grace period, every deploy makes every user appear to go offline and come back, and each of those changes fans out.

### Why exact presence lists are expensive

An exact list, "these 2,000 learners are online in this track", sends every change to every viewer. The cost is changes × viewers. Work it through for one popular track, with assumed numbers:

| Step | Arithmetic | Result |
|---|---|---|
| Learners online, all viewing the list | assumption | 2,000 |
| Changes per learner | one join and one leave per 30-minute session | 2 per 1,800 s |
| Changes a second | 2,000 × 2 ÷ 1,800 | about 2.2 |
| Messages a second to keep every list exact | 2.2 × 2,000 viewers | about 4,400 |
| One deploy with no grace period | 2,000 leaves + 2,000 joins, to 2,000 viewers | 8,000,000 messages |

The cost grows with the square of the group size: double the learners and you double both the changes and the viewers. An **aggregate count**, "2,014 learners online in this track", published once every 10 s, costs 2,000 ÷ 10 = 200 messages a second, and coalescing can cut that further. Nobody can tell 2,014 from 2,016. Choose exact presence only for small groups where the names matter, such as a playground room of eight, and counts for everything larger.

## Backpressure per connection

[Asynchronous work: queues, workers and the outbox](05-asynchronous-work.md) covered backpressure on queues: what to do when producers outpace workers. A connection has the same problem on a smaller scale. The server can produce messages faster than one browser can read them, because the network is slow, the tab is in the background, or the phone is asleep. Without a limit, the server keeps every unsent message in memory for that one connection. A thousand slow phones each holding 5 minutes of a 1 KB-a-second stream is 1,000 × 300 KB = 300 MB, for clients that may never come back.

So give each connection a **bounded send buffer**: a fixed maximum, in messages or bytes, of what may wait for it. Then decide what happens when it is full. The answer depends on the message type, so classify every message type before you build anything.

| Kind | Meaning | Examples | When the buffer is full |
|---|---|---|---|
| Latest-value-wins | Only the newest value matters | Cursor position, presence count, "progress changed" notice, a live score | **Coalesce:** keep one message per key, replacing the older one |
| Droppable | Losing some is acceptable if the user is told | Typing indicators, a flood of log lines | **Drop**, count what was dropped, and say so |
| Must-deliver | Each one matters and order matters | An edit operation, a chat message, a grade | **Disconnect** the client, and let it resume from its last position or a snapshot |

Disconnecting sounds harsh, but for must-deliver data it is the honest choice: the buffer cannot grow forever, and dropping one edit corrupts the document. A disconnect turns "slowly falling behind" into "reconnect and catch up", which the resume path below handles.

*Illustrative sketch, not code from the repository.*

```ts
type Kind = "latest" | "droppable" | "mustDeliver";
interface Outgoing { kind: Kind; key: string; payload: string }

/** One per connection. Returns false when the connection must be closed. */
export class SendBuffer {
  private queue: Outgoing[] = [];
  dropped = 0;
  constructor(private readonly max: number) {}

  offer(message: Outgoing): boolean {
    if (message.kind === "latest") {
      const i = this.queue.findIndex((m) => m.kind === "latest" && m.key === message.key);
      if (i >= 0) { this.queue[i] = message; return true; } // coalesce
    }
    if (this.queue.length < this.max) { this.queue.push(message); return true; }
    if (message.kind === "droppable") { this.dropped++; return true; }
    return false; // full, and nothing to coalesce: the caller closes with a "resume" hint
  }
}
```

### Hoist already has these policies

Hoist has no server push today, but two places in the code make exactly these choices.

**The runner host drops, caps and ignores stale messages.** The sandbox streams console entries and helper calls to the page while learner code runs. In `onMessage` in `lib/runner/host.ts`, the host counts what it has received per run and stops forwarding console entries after `MAX_CONSOLE_ENTRIES` (1,000) and helper calls after `MAX_HELPER_CALLS` (10,000), both defined in `lib/runner/constants.ts`. The code comment explains why: the host does not trust the frame to apply the caps, and a misbehaving frame must not grow the page's memory or flood the UI. That is a drop policy on a bounded stream. `capResult` in the same file applies the caps to the final result too, and sets `truncated = true`, so the learner is told that output was cut. That is the "say so" part. The first line of `onMessage` returns early when a message's `runId` is not the current run's id. That is a **staleness guard**: a message from an earlier run, still arriving after the learner pressed Run again, is dropped instead of being shown under the wrong run. Any real-time client needs the same check, keyed by a subscription or connection generation.

**The sync client coalesces.** `lib/progress/sync.ts` waits `SYNC_DEBOUNCE_MS` (1,000 ms) after the last local change before it sends, so a burst of typing becomes one request. Then `compact()` drops any event that a later event in the same batch replaces: a later activity event for the same day and device, a later code event for the same file set, or a later settings event. Those three are latest-value-wins. Completions are never compacted, because each one is must-deliver. And `flush()` keeps one request in flight at a time (`run.flushing`), which is a send buffer of one with a queue behind it. Read the module as a worked example of classifying messages by type.

## Delivery and resume

Connections drop. A design that is only correct while the connection stays up is not correct. Three tools make delivery survive a drop.

**Sequence numbers.** Number the messages on each stream (per user, or per room) with a counter that only goes up. The client remembers the highest number it has applied. If the next message skips a number, the client knows it missed something.

**Resume from an offset.** On reconnect, the client sends its last number: `Last-Event-ID` for SSE, a "hello" message for WebSockets. The server replays everything after it from a short retained buffer, such as the last 5 minutes or the last 1,000 messages per stream. If the client is further behind than the buffer, the server says so, and the client reloads from a snapshot instead. That reload path must exist and must be tested, because every long disconnect uses it.

**At-least-once to the client, idempotent apply.** Between a server sending a message and the client confirming it, the connection can drop. The server cannot know whether the message arrived, so on resume it sends it again. That is **at-least-once delivery**: every message arrives, some more than once. The client makes duplicates harmless by skipping any number it has already applied, or by using messages that describe a state rather than a change. [Asynchronous work: queues, workers and the outbox](05-asynchronous-work.md) explains idempotent consumers, and Hoist's sync events are already state-based.

A simpler form is often enough. If the stream carries only notices, not data, there is nothing to replay. The client fetches the current state once on every connect, and then reacts to notices. Keep a version number with the state, and the client can send its version on connect and skip the fetch when nothing has changed. Resume becomes one comparison.

## Hoist's real-time seeds

Hoist has one real-time system already, inside a single browser. When a script writes to `localStorage`, the browser fires a `storage` event in every other tab and window of the same origin. It does not fire in the tab that wrote. That is a small pub/sub: the storage key is the topic, writing is publishing, and other tabs subscribe.

Three stores use it.

| Store | Topic (storage key) | What happens in other tabs |
|---|---|---|
| `lib/settings/store.ts` | the settings key and the theme key | `subscribeSettings` re-reads settings and notifies its listener |
| `lib/theme/theme.ts` | the theme key | `subscribeTheme` applies the stored theme to the page and notifies its listener |
| `lib/studio/store.ts` | the Studio key, or `null` when storage is cleared | `onStorage` re-reads once and fans out to every subscriber |

Each shows a lesson from this chapter at small scale.

- **The publisher must notify itself.** Because the event skips the writing tab, `writeSettings`, `setThemePreference` and the Studio store's `update` call their own listeners directly.
- **Parse once, then fan out.** The Studio store installs one `storage` listener for all subscribers, with a comment saying so. It parses the other tab's data once and notifies every subscriber, instead of each subscriber parsing the same JSON. That is a backplane message to a server, then a local fan-out.
- **Merge local unsent work over remote updates.** Studio typing waits `STUDIO_WRITE_DELAY_MS` (300 ms) before it is written. If another tab's update arrives meanwhile, `onStorage` replays this tab's pending changes on top of it, so neither is lost.
- **Subscribers that also publish create echoes.** `startSync` in `lib/progress/sync.ts` subscribes to settings and theme changes so it can queue a settings event. In a second tab that is also syncing, the `storage` event triggers that subscription too, and it queues settings events of its own with the same values (one for each changed key it hears about). The echo is harmless because settings events carry the whole object and `compact()` keeps only the last one in a batch. A counter event would have doubled. State-based messages make echoes safe.

These seeds are not a cross-device answer: the `storage` event reaches only tabs of one browser profile on one device. And the sandbox blocks real-time transports in learner code on purpose: `lib/runner/sandbox/neutralize.ts` replaces `WebSocket` and `EventSource` with functions that throw an error, so any server push in Hoist lives in the host app, never in the sandbox.

## Estimate: telling every signed-in device that progress changed

Take chapter 1's scenario in [Approaching a system design](01-approaching-a-design.md): 1 million registered learners, 100,000 daily, 70% signed in, 30 active minutes a day, and about 300 sync requests a second at peak. Suppose every open signed-in tab holds one SSE stream so it can hear "progress changed". The concurrency inputs are assumptions.

| Step | Arithmetic | Result |
|---|---|---|
| Signed-in daily learners | 100,000 × 70% | 70,000 |
| Time a Hoist tab is open per day | assumption: twice the active time | 60 minutes |
| Average learners with a tab open | 70,000 × 3,600 s ÷ 86,400 s | about 2,900 |
| At peak | 2,900 × 3 | about 8,750 |
| Open streams per such learner | assumption: tabs and a second device | 1.5 |
| Concurrent connections at peak | 8,750 × 1.5 | about 13,000 |
| Memory at 50 KB each | 13,000 × 50 KB | about 650 MB |
| Heartbeats every 30 s | 13,000 ÷ 30 | about 430 a second |
| Notices | at most one per sync (300 a second at peak), coalesced to one per 5 s per learner, each sent to 1.5 streams | at most 300 publishes and about 450 deliveries a second |
| Servers | at an assumed 50,000 idle connections per process | 1 is enough; run 2 so a deploy or crash moves only half |
| Reconnect wave when one of 2 fails | 6,500 clients, jittered over 30 s | about 220 connects a second |

Connections, memory and heartbeats are modest. Watch the last row. If each reconnect also triggers a full sync pull, those 220 a second land on the same writer that is already about 60% busy at peak (chapter 1). A version check on connect, as in the previous section, makes most reconnects free.

## What I would choose for Hoist

The need is "progress made on the laptop appears on the phone". The learner sees the phone when they pick it up and open the tab, and phone browsers often suspend background tabs and their connections anyway, so a push to a sleeping phone may never arrive. What matters is that the phone is right when it becomes visible.

**Step 1: refresh on focus.** When a page becomes visible, pull through the existing sync with a full response, the same path `signInMerge` already uses on page load, and merge with the same code in `lib/progress/merge.ts`. `startSync` already listens for `visibilitychange` to flush when the page is hidden; listening for the page becoming visible is the other half. Cost: if each learner brings a tab to the front 20 times a day, that is 70,000 × 20 ÷ 86,400, about 16 pulls a second, or about 50 at peak. No new infrastructure, no connections to plan for. Debounce it, so switching tabs back and forth does not pull every time.

**Step 2, only if step 1 is measured as not enough: an SSE notice.** For the case where both screens are visible at once, add an SSE stream that carries one kind of message, "you have new data", with a version number and no progress data. The device that receives it pulls through the existing sync. This is fan-out of invalidations, not of data. The merge stays the single path by which progress enters a device, so there is no second code path to keep correct, nothing to replay on resume, and a lost notice costs only a delay until the next focus.

*Illustrative sketch, not code from the repository. `pullProgress` stands for a full pull through the existing sync; it does not exist yet.*

```ts
declare function pullProgress(): Promise<number>; // resolves to the server's progress version

let known = 0;
async function refresh(version?: number) {
  if (version !== undefined && version <= known) return; // our own write, or old news
  known = Math.max(known, await pullProgress());
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") void refresh();
});

const stream = new EventSource("/api/progress/stream");
stream.addEventListener("changed", (e) => void refresh(Number((e as MessageEvent).data)));
```

The version check matters. The server does not know which stream belongs to the device that made the change, so that device gets a notice too. If the sync response returns the new version, that device already knows it and skips the pull.

**What it gives up.** A notice adds one round trip before the data arrives, so the phone updates in about a second rather than at once. For progress, nobody notices. It also adds a long-lived route, which needs the buffering, heartbeat and drain work above, and a backplane once there is more than one app server.

**Keep WebSockets for collaboration only.** Two-way, low-delay editing is what case 3 needs, and it brings a separate process, a room directory and its own deploy plan. Progress does not need any of that.

## Key takeaways

- Real-time features change the unit of capacity from requests a second to concurrent connections and messages a second; estimate memory, file descriptors and heartbeats before the feature exists.
- Pick the simplest transport that fits: polling for rare updates, SSE for server-to-browser push with built-in resume, WebSockets only when both sides send often.
- Every deploy reconnects every client on that server, so spread closes over the drain window, send a retry hint, and make one reconnect cheap.
- Classify every message type as latest-value-wins, droppable or must-deliver, and give each connection a bounded buffer with a policy per type: coalesce, drop and say so, or disconnect and resume.
- Prefer fan-out of small notices over fan-out of data when the data is personal or often unread; for Hoist, refresh on focus first, then an SSE notice that triggers the existing sync, so the merge stays the single path.

## Try it

Design the infrastructure for a "live class" feature: a teacher's screen shows which of 30 learners are stuck, meaning they have failed the same check several times or have not typed for a while. Choose a transport for learners and one for the teacher, and say why in two sentences each. Estimate connections, messages a second and memory for 2,000 concurrent classes, stating every assumption (how often a learner's status changes, how often the teacher's screen needs to update). Then write a table with one row per message type (for example a learner's status change, a heartbeat, a teacher's "I'm coming to help" message, and a class summary count) and give each a policy: coalesce, drop or must-deliver, with a one-line reason. Finish with what happens to one class during a deploy. Keep it to one page and under an hour. For more practice at a larger scale, try [Design notification fan-out](../07-practice/27-design-notification-fan-out.md).

## Senior signals

- They estimate concurrent connections, heartbeat traffic and the reconnect wave of one deploy before agreeing to a real-time feature, and ask whether refresh on focus would be enough.
- They classify each message type by what may happen to it under pressure, and name the policy for a full buffer before anyone writes the send loop.
- They design the reconnect path first, with sequence numbers or versions and a snapshot fallback, and test it by restarting servers during a load test.

---

Next: [Search systems](18-search-systems.md)
