# Case study: a chat system

> **Reading time:** 25 minutes
> **Prerequisites:** [Networking for application engineers](../01-foundations/07-networking-for-application-engineers.md), [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md), [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md), [Four worked case studies](../08-system-design/12-case-studies.md), [Case study: a news feed](06-news-feed.md)
> **Summary:** One-to-one and group chat with offline delivery and many devices per person: connection gateways, per-conversation ordering, idempotent send, storage, and sync from a cursor.

A **chat system** lets people send short messages to one other person or to a group, and shows each message on every device those people own, whether the device is online now or switches on next week. Most first attempts at this design spend their time on sockets: which protocol, how many connections a server can hold. Those questions have answers you can look up and measure. The difficult questions are the guarantees. No message may be lost. No message may appear twice. Every device must show a conversation in the same order. And a phone that was switched off for a week must catch up without downloading everything again.

This case argues that the socket is only a way to deliver quickly. The guarantees come from three plain things stored on the server: a message id the client chooses, a sequence number per conversation, and a **cursor** per device, which is a position in a sequence that means "I have everything up to here". If the sockets all disappeared, the design would still be correct, only slower.

[Case 3 in Four worked case studies](../08-system-design/12-case-studies.md#case-3-a-collaborative-playground) introduced WebSockets, a room owned by one server under a lease, and presence. [Real-time systems](../08-system-design/17-real-time-systems.md) covers idle connections, heartbeats, load balancing and a pub/sub backplane. This case links to both and spends its time on routing between servers, ordering, storage and sync.

Try the design yourself for 20 minutes before reading on, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## Requirements and non-goals

Functional requirements:

- A person can send a text message to one other person (a **direct conversation**) or to a group of up to 500 members.
- A person can be signed in on several devices at once, such as a phone, a tablet and a laptop. Every message appears on all of them, including the ones the sender did not use.
- A device that was offline gets every message it missed when it comes back, in order.
- The sender sees three states for a message: sent (the server has stored it), delivered (it reached at least one device of the recipient) and read. In groups, the sender can see who has read up to which message.
- A person who is offline on every device gets a **push notification**, a message shown by the phone's operating system even when the app is closed.
- A person can delete a message they sent, and it disappears from every device.

Non-functional requirements, written as numbers:

- A message reaches an online recipient within 500 ms at the 95th percentile, in the same region.
- Once the server has acknowledged a message, it is never lost. The acknowledgement is the promise.
- No device ever shows a message twice, and every device shows a conversation in the same order.
- A device offline for 7 days catches up with a few requests and a few hundred kilobytes, not one request per message.
- Messages are kept for one year by default (an assumption for this design; the product may choose otherwise).

Non-goals:

- **End-to-end encryption**, where only the members' devices hold the keys and the server stores text it cannot read. It is a non-goal here so the design can show the server-side mechanics plainly. With it, the server could still store, order and deliver opaque blobs, but it could no longer search them, filter abuse or build notification previews. Adding a new device would also need a way to share keys and old history between devices, which changes the multi-device design substantially.
- Voice and video calls, which need a separate media path.
- Attachments beyond a pointer. A photo goes to an object store and the message carries its address.
- Public channels with tens of thousands of members. Those behave like a feed, not a chat ([Case study: a news feed](06-news-feed.md)).

## Estimates

| Input | Value | Source |
|---|---|---|
| Daily active users | 50 million | Assumption |
| Messages sent per user a day | 40 | Assumption |
| Concurrent connections at peak | 10 million | Assumption |
| Peak to average ratio | 3 to 1 | Assumption |
| Share of messages sent in groups | 30% | Assumption |
| Average group size | 20 members | Assumption |
| Devices per person | 1.5 | Assumption |
| Connections one gateway holds | 100,000 | Assumption; measure with a load test |
| Memory per idle connection | 50 KB | Planning number from [Real-time systems](../08-system-design/17-real-time-systems.md) |
| Stored size of one message, with index and engine overhead | 500 bytes | Assumption; text averages about 100 bytes |
| Copies of each message | 3 | Assumption |

```text
Messages a day:          50,000,000 × 40                       = 2,000,000,000
Average send rate:       2,000,000,000 ÷ 86,400                ≈ 23,000 a second
Peak send rate:          23,000 × 3                            ≈ 70,000 a second

Recipients per message:  0.7 × 1 + 0.3 × 19                    ≈ 6.4 people
Device copies:           6.4 × 1.5, plus 0.5 for the sender's
                         other devices                         ≈ 10 per message
Deliveries at peak:      70,000 × 10                           ≈ 700,000 a second
                         (only devices online right now get these over a socket)

Gateways at peak:        10,000,000 ÷ 100,000                  = 100
Survive losing 1 of 3
zones, plus a deploy:    100 ÷ (2/3)                           = 150 gateways
Memory per gateway:      100,000 × 50 KB                       ≈ 5 GB

Messages a year:         2,000,000,000 × 365                   = 730 billion
Storage a year:          730 × 10^9 × 500 bytes                ≈ 365 TB
With 3 copies:           365 TB × 3                            ≈ 1.1 PB a year
Storage nodes:           1,100 TB ÷ 4 TB usable each           ≈ 275 more nodes every year

Messages received a day: 40 × 6.4                              ≈ 250 per person
Catch-up after 7 days:   250 × 7                               = 1,750 messages
                         1,750 × 300 bytes on the wire         ≈ 525 KB
```

Read these numbers before designing. 70,000 sends a second sounds large, but it is spread over hundreds of millions of conversations, and even a busy group sees a few messages a second. Nothing has to order 70,000 things; it has to order a few things in each of very many places. The 10 million connections are a count problem, solved by adding gateways. Storage is the real cost: over a petabyte a year makes retention a business decision. And 525 KB is a small download, so a week offline should cost one batch of requests, not a thousand.

## API

*Illustrative sketch of the protocol; no Hoist code implements it.*

Messages on the socket carry `v: 1`, as in Case 3.

```text
client → server  hello    { deviceId, userVersion }              on every connect
client → server  send     { clientMsgId, conversationId, body, deviceTime }
server → client  ack      { clientMsgId, conversationId, seq, serverTime }
server → client  deliver  { conversationId, seq, senderId, clientMsgId, body, serverTime }
client → server  received { conversationId, upToSeq }            delivered cursor for this device
client → server  read     { conversationId, upToSeq }            read cursor for this person
server → client  changed  { userVersion }                        "fetch with sync", no data
```

The HTTP side is for catching up, and for sending when the socket is down.

```text
GET  /v1/sync?since=<userVersion>&limit=500
     → 200 { changes: [{ conversationId, headSeq, readSeq }], userVersion, more }
GET  /v1/conversations/{id}/messages?after=18204&limit=200
     → 200 { messages: [...], oldestAvailableSeq, more }
POST /v1/conversations/{id}/messages   { clientMsgId, body }   → 200 { seq }  (same rules as send)
```

Two fields carry most of the design. `clientMsgId` is chosen by the sending device before the first attempt, which makes a resend harmless. `seq` is assigned by the server, once per conversation, which gives every device the same order. `deviceTime` is shown to nobody and used only for debugging; the second deep dive explains why.

## High-level design

```text
 phone ─┐                                       ┌──────────────────────┐
 laptop ┼── TLS ── load balancer ── gateways ───┤ session registry     │  (user, device) → gateway
 tablet ┘          (least connections) 1..150   │ in memory, replicated│
                                     │   ▲      └──────────────────────┘
                              send   │   │ deliver
                                     ▼   │
                            ┌─────────────────────┐        ┌───────────────────────┐
                            │ chat service        │──────► │ message store         │
                            │ owns conversations  │        │ partitioned by        │
                            │ by lease; assigns   │        │ conversation, sorted  │
                            │ seq; dedupes sends  │        │ by seq; cursors;      │
                            └─────────────────────┘        │ per-user change index │
                                     │                     └───────────────────────┘
                                     ▼ members with no online device
                            ┌─────────────────────┐
                            │ push notifier       │ ──► phone vendors' push services
                            └─────────────────────┘
```

1. A device opens one long-lived connection to a **gateway**, a server whose only job is to hold connections. The gateway records "this person's device is on me" in the **session registry**.
2. A `send` travels from the gateway to the chat service instance that owns the conversation. The owner checks for a duplicate, assigns the next `seq`, writes the message to the message store, and only then returns `ack`.
3. The owner looks up the members' online devices in the registry and sends `deliver` to the gateways holding them. This step is an optimisation: if it fails, nothing is lost.
4. For members with no online device, it asks the push notifier to send a notification.
5. Any device that reconnects, or notices a gap, calls `GET /v1/sync` and fetches messages after its cursor. This path is the guarantee.

Gateways keep no state a device cannot rebuild by reconnecting elsewhere, which is the rule [Real-time systems](../08-system-design/17-real-time-systems.md) gives for any server holding long-lived connections.

## Data model

| Table | Key | Columns | Why |
|---|---|---|---|
| `conversations` | conversation_id | kind (direct, group), member_count, head_seq, created_at | `head_seq` is the newest sequence number |
| `members` | (conversation_id, user_id) | joined_seq, role, read_seq, muted | `joined_seq` stops a new member reading history from before they joined |
| `messages` | partition: conversation_id; sort: seq | sender_id, client_msg_id, kind (text, edit, delete, system), body, server_time | One partition read returns a page in order |
| `message_ids` | (conversation_id, sender_id, client_msg_id) | seq | The duplicate check; lives in the same partition as the messages |
| `user_changes` | partition: user_id; sort: user_version | conversation_id, head_seq | "Which conversations changed since version 9,113?" |
| `device_cursors` | (user_id, device_id, conversation_id) | delivered_seq | Delivery receipts and push decisions |
| `push_tokens` | (user_id, device_id) | token, platform, updated_at | Where to send a notification |

The session registry is not a table in this store. It is an in-memory, replicated map from (user_id, device_id) to (gateway_id, gateway_epoch), described in the first deep dive.

Notice what is missing: there is no row per message and per recipient saying "delivered" or "read". The third deep dive explains why.

## Deep dive: the connection layer and routing between gateways

Ten million connections over 150 gateways means that the sender and the recipient are almost never on the same gateway. The chat service must find, for each recipient device, which gateway holds it. That is the session registry's job.

There are three ways to route a `deliver` to the right gateway.

| Approach | How it works | Cost per device copy | Weakness |
|---|---|---|---|
| Ask every gateway | Send each `deliver` to all 150 gateways; the one holding the device forwards it | 150 messages | Collapses at 700,000 deliveries a second |
| Registry lookup, then direct send | Look up (user, device) → gateway, send to that gateway | One lookup and one message | The registry must be fast and mostly fresh |
| Pub/sub topic per user | Each gateway subscribes to the topics of the people it holds; the owner publishes to the person's topic | One publish; the backplane copies it to the right gateways | Millions of topics to subscribe and unsubscribe as people come and go |

Choose the registry lookup for direct conversations and small groups, and keep the pub/sub backplane from [Real-time systems](../08-system-design/17-real-time-systems.md) for large groups, as the fourth deep dive explains.

**Keep the registry cheap to maintain.** A naive registry gives each entry a **TTL** (time to live, an expiry after which the entry disappears on its own) and renews it with every heartbeat. With 10 million connections renewing every 60 seconds, that is 10,000,000 ÷ 60 ≈ 167,000 registry writes a second while nobody is typing. Instead, give each gateway a **lease** (a time-limited claim that its holder must renew) and an **epoch**, a number that goes up each time that gateway starts. Each registry entry records the gateway and its epoch, and is written only when a device connects or disconnects. The gateway renews one lease every few seconds for all its connections: 30 renewals a second instead of 167,000. When a gateway dies, its lease expires, and every entry carrying its old epoch is treated as stale at once, without touching 100,000 rows. A background job deletes them later.

```text
Registry size:     10,000,000 entries × 100 bytes             ≈ 1 GB, fits in memory with replicas
Connect churn:     10,000,000 ÷ 1,200 s (20-minute average
                   connection, assumption)                    ≈ 8,300 connects a second, as many disconnects
Lease renewals:    150 gateways ÷ 5 s                         = 30 a second
```

**Let a stale registry be wrong.** The registry will sometimes point at a gateway that no longer holds the device, because the phone moved from Wi-Fi to mobile data a second ago. Do not try to make it perfectly accurate. A gateway that receives a `deliver` for a device it does not hold answers "not here", and the chat service treats that device as offline. The message is already stored, so the device gets it on its next sync. A wrong entry costs one device a short delay, never a lost message. This is what it means for the socket to be an optimisation.

**Heartbeats and presence, at low cost.** [Real-time systems](../08-system-design/17-real-time-systems.md) explains heartbeats and presence with a TTL. At 10 million connections, two choices keep the cost down. A heartbeat is sent only on a connection that was silent for the whole interval, so a busy conversation pays nothing extra. And "online now" is computed only for people someone is looking at: when a chat screen opens, the device subscribes to its members' presence, and unsubscribes when it closes. A coarse "last seen" time is written at most once every 5 minutes per person.

**The reconnect storm.** When a gateway dies, its 100,000 devices reconnect to the others after a random wait (**jitter**), as [Resilience patterns](../08-system-design/09-resilience-patterns.md) explains. Spread over 30 seconds, that is about 3,300 TLS handshakes, registry writes and `hello` messages a second. The handshakes and registry writes are affordable. The danger is the `hello`, because each one can lead to a sync request. So make the common answer cheap. The `hello` carries the device's `userVersion`, the server keeps each person's newest `userVersion` in memory, and when the two match the reply is "nothing new", with no storage read. Most devices that were connected a minute ago have missed nothing, so most of the storm costs one comparison each.

## Deep dive: ordering and idempotent send

### Why wall-clock time cannot order messages

Suppose Ana's phone clock is 4 seconds fast. At 10:00:00 real time she sends "Are you coming?". Her phone stamps it 10:00:04. Ben reads it and replies "Yes" at 10:00:02 real time; his phone is correct and stamps it 10:00:02. Sort by the phones' times and Ben's answer appears above Ana's question, on every device.

Server receive time is better but not enough. Two messages may reach two chat service instances whose clocks differ by tens of milliseconds, or arrive in the same millisecond. [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md) shows why wall clocks jump and drift apart. An order that depends on which server took the message is not an order.

### A sequence number per conversation, assigned by its owner

Give each conversation one **owner**: one chat service instance that holds the conversation under a lease, as Case 3's room server holds a room. Every `send` for that conversation goes to its owner, and the owner gives each message the next integer: 18,205, then 18,206. That integer, the `seq`, is the order. Every device sorts by it, so every device shows the same order.

The owner can fail. If it pauses (for a long garbage collection, say), its lease can expire and a new owner can take over while the old one still believes it is in charge. Both might then assign 18,206 to different messages. Two protections stop that. The lease comes with a **fencing token**, a number that rises with each new lease, and the store rejects writes that carry an older token ([Consistency and coordination](../08-system-design/06-consistency-and-coordination.md) covers this). And the write itself is conditional: insert the message at (conversation_id, seq) only if that key is empty. A new owner reads the highest stored `seq` when it takes over and continues from there.

The owner increments `seq` only after the write succeeds, and handles a conversation's sends one at a time. That puts a ceiling on one conversation:

```text
One write, waiting for 3 copies:    about 5 ms (assumption)
Messages per conversation:          1,000 ms ÷ 5 ms              = 200 a second
A 500-member group at its busiest:  500 people × 1 message
                                    every 10 s (assumption)      = 50 a second
```

A ceiling of 200 a second is four times the busiest group this product allows, so one owner per conversation is enough. A broadcast channel with a million writers would need a different design, which is one reason it is a non-goal.

| Ordering method | Same order on every device? | Survives a wrong clock? | Cost |
|---|---|---|---|
| Sender's device time | No | No | Free |
| Server receive time | Only if one machine receives everything | Mostly; ties remain | Free |
| A database counter row per conversation | Yes | Yes | A read-and-update transaction for every message |
| Sequence from the conversation's owner | Yes | Yes | An owner per conversation, a lease and a fencing token |
| One global sequence across all conversations | Yes | Yes | One counter for 70,000 messages a second, for an order nobody needs |

The database counter row also works, and is the right choice for the first version (see "Evolution over time"). The owner wins at scale because it keeps the counter in memory, does the duplicate check in the same place, and turns two round trips into one.

### Idempotent send: the client-generated id

Ana's phone, on a train, sends "On my way". The server stores it as `seq` 18,207, but the train enters a tunnel and the `ack` never arrives. If the phone gives up, it may lose a message. If it resends blindly, Ben may see it twice.

The answer is an **idempotent** send: one that has the same effect however many times it is repeated. Before the first attempt, the phone generates `clientMsgId`, a random id such as a version 4 UUID (122 random bits), and saves the message with it in a local outbox, marked "sending". Every retry carries the same id. The owner checks `message_ids` for (conversation_id, sender_id, client_msg_id) before assigning a `seq`. If it finds a match, it does not store the message again; it returns the same `ack` with `seq` 18,207. The resend is harmless.

Two details matter. The duplicate check lives in the same partition as the conversation's messages, so checking and inserting are one local operation. And the id must come from the client: a server-made id is created after the request arrives, so it cannot link a retry to the attempt the server already saw. This is the idempotent consumer from [Asynchronous work](../08-system-design/05-asynchronous-work.md), applied to the first hop.

### "Exactly once" on the screen

No network gives exactly-once delivery. What this design gives is **at-least-once delivery** with **idempotent apply**: every message arrives at least once, some arrive twice, and the device makes the second arrival do nothing. The device stores messages keyed by (conversation_id, seq). A `deliver` for a `seq` it already has is ignored.

There is one place where duplicates hide. The sender's own phone shows "On my way" the moment Ana taps send, before any `seq` exists. When the `ack` arrives, or when the same message comes back through sync, the phone must recognise it as the bubble it already shows. It matches on `clientMsgId`, moves the bubble from "sending" to "sent", and places it at its `seq`. Skip that step and the sender sees their own message twice, which is one of the most common chat bugs.

A gap is detected the same way. If a device holds everything up to 18,204 and receives 18,207, it knows 18,205 and 18,206 exist and fetches them with `after=18204`. Sequence numbers without holes are what make a gap visible, which is why a deleted message keeps its `seq` (next deep dive).

## Deep dive: storage and multi-device sync

### Messages in conversation order

Partition the message store by `conversation_id`, using a hash so busy and quiet conversations spread evenly, and sort within a partition by `seq`. "Give me everything after 18,204, up to 200 messages" then becomes one read of one partition, in order. [Data at scale](../08-system-design/03-data-at-scale.md) covers partitioning. A conversation that lives for years must not grow one partition forever, so add a bucket to the key, such as `seq ÷ 10,000`. A ten-year family group then spans several buckets, and retention can drop old buckets whole.

An edit or a delete is a new message, at a new `seq`, of kind `edit` or `delete`, that points at the original, so a device catching up from its cursor receives it like any other message. For a delete, the original row becomes a **tombstone**, a marker that keeps the `seq` but drops the body, so a gap still means "missing", never "deleted". [Case study: a news feed](06-news-feed.md) faces the same problem of making a delete reach every copy.

### Cursors, not flags

Each device keeps two kinds of cursor.

- A **user version**: one number for the person. Every time any of their conversations changes, the server appends a row to `user_changes` with the next version. The device asks "what changed since 9,113?" and gets back a short list of conversations and their newest `seq`.
- A **conversation cursor**: for each conversation, the highest `seq` the device has stored. For each conversation that changed, it asks for everything after that number.

The phone that was off for a week sends `GET /v1/sync?since=9113`. The answer lists the conversations that changed, say 25 of its 300 (assumptions), with their `headSeq`, and the phone fetches each after its cursor, in parallel or in one batch: about 1,750 messages and 525 KB. Without the user version, it would ask each of the 300 conversations whether anything changed, and 275 requests would return nothing.

When a device is further behind than retention allows, the messages endpoint returns `oldestAvailableSeq`. The device shows "older messages are no longer available" at that point instead of waiting for something that will never come.

### Receipts as cursors

The naive design stores a row per message per recipient: "message 18,207, Ben, delivered". Work out the cost for one busy group:

```text
Per-message flags:  2,000 messages a day × 500 members        = 1,000,000 rows a day, for one group
Cursors:            500 members × 1 read cursor each          = 500 rows, overwritten in place
```

A **read cursor** says "Ben has read everything up to 18,204". People read a conversation in order, so one number per person per conversation carries the same information as a million flags. Delivery works the same way: each device advances `delivered_seq` with a `received` message, and a message counts as delivered to Ben when any of Ben's devices has `delivered_seq` at or beyond its `seq`. The read cursor belongs to the person, not the device, so reading on the laptop clears the unread count on the phone.

Cursors only move forward, so merging two updates means taking the larger one. A late `read` cannot move a cursor backwards, and a repeated one changes nothing. The device can hold its cursor updates for a second and send only the largest, as Hoist's sync queue drops superseded events ("How Hoist would do it").

### Retention

At 1.1 PB a year, retention is a real decision. Keep one year on the server by default (an assumption). Delete in whole buckets or whole time windows, never row by row; [Storage internals an engineer must know](../08-system-design/13-storage-internals.md) explains why time-window compaction makes that cheap. Account deletion must remove a person's messages, or at least their bodies, from every conversation, which is a pipeline in its own right ([Privacy, compliance and the data lifecycle by design](../08-system-design/26-privacy-compliance-and-data-lifecycle.md)).

## Deep dive: group fan-out

**Fan-out** is turning one message into many deliveries, and [Real-time systems](../08-system-design/17-real-time-systems.md) introduces fan-out on write and fan-out on read. A chat message fans out twice: as socket deliveries to online devices, and as writes to each member's `user_changes` so that offline devices find the conversation when they sync.

For direct conversations and small groups, fan out on write. When the message is stored, the owner appends a row to each member's `user_changes` and sends `deliver` to each online device. For a 20-member group that is 20 small writes and up to 30 deliveries.

For a 500-member group, the same approach costs 500 writes per message. Suppose 5% of all messages are sent in groups of 200 members or more, averaging 300 members (assumptions):

```text
Large-group messages at peak:    70,000 × 5%                   = 3,500 a second
Index writes, fan-out on write:  3,500 × 300                   = 1,050,000 a second
Index writes, readers pull:      3,500 × 1                     = 3,500 a second (only head_seq changes)
```

A million extra writes a second, for 5% of messages, is the wrong trade. So above a threshold (say 100 members; tune it by measurement) switch to having readers pull. The large group is not written into each member's `user_changes`. Instead, each person has a short list of the large groups they belong to, and sync reads those groups' `head_seq` values in one batched request; head values are small and read often, so they cache well. Because a large-group message no longer bumps the member's `userVersion`, the reconnect shortcut from the first deep dive must also compare the device's cursors for its large groups with those cached heads; otherwise a matching `userVersion` would wrongly answer "nothing new". For online delivery, gateways subscribe to the large group's topic on the backplane, so the owner publishes once and each gateway forwards to its own connections. [Case study: a news feed](06-news-feed.md) makes the same split between accounts with huge followings and everyone else.

**Offline members get a push notification.** The owner hands the push notifier a small job: user, conversation, `seq`. The notifier skips it if a device came online meanwhile or the conversation is muted, and folds several messages for one conversation into one notification ("3 new messages from Ana") that replaces the previous one. In large groups, push only mentions and replies. Preferences, frequency caps, provider failures and deduplication across many product teams are the subject of [Case study: a notification service](08-notification-service.md).

## Failure modes

| Failure | What happens | Response |
|---|---|---|
| A gateway crashes | 100,000 devices lose their connection | Clients reconnect with jitter; the gateway's lease expires, so its registry entries go stale at once; a `hello` with a matching user version costs one comparison |
| A send succeeds but the `ack` is lost | The phone cannot tell whether the message was stored | Retry with the same `clientMsgId`; the owner returns the stored `seq` |
| The registry points at the wrong gateway | One `deliver` cannot be handed over | Treat the device as offline; it catches up from its cursor; a push goes out if no device is online |
| A conversation owner pauses and loses its lease | Two instances believe they own it | The fencing token and the conditional insert on (conversation_id, seq) reject the old owner's writes |
| A message store partition is slow | Sends to its conversations wait | Never `ack` before storing; the client shows "sending", times out and retries with the same id |
| A device clock is wrong | Times shown look odd | Order comes from `seq`; show server time, never device time |
| A device is offline longer than retention | Its cursor points at deleted messages | Return `oldestAvailableSeq`; the device shows the boundary |
| A deploy restarts all gateways | Every device reconnects once per deploy | Drain one gateway at a time and spread the closes, as [Real-time systems](../08-system-design/17-real-time-systems.md) describes |
| A push provider is down | Offline people are not told | Messages are safe in the store; retry notifications for a few minutes, then drop them, because a late "new message" is worse than none |
| Spam into a large group | Hundreds of members get unwanted messages and notifications | Per-sender rate limits per conversation, a daily cap on new conversations for new accounts, and mention-only pushes in large groups |

## Evolution over time

1. **Launch.** One region. Gateways are a separate service from day one, because every deploy of a server holding connections disconnects its users, and chat logic changes far more often than connection handling. A relational database holds `messages` keyed by (conversation_id, seq), a counter row per conversation updated in the same transaction, and a unique index on (conversation_id, sender_id, client_msg_id). Sync from cursors works from the first day, because it is the guarantee.
2. **Add the session registry** when there is more than one gateway. With one gateway, the gateway itself knows who is connected.
3. **Move sequence assignment to conversation owners** when the counter-row transaction becomes a top cost in the database's profile, or the 95th-percentile write time passes 50 ms.
4. **Partition the message store** by conversation when the table passes about 2 TB. At 365 TB a year that is the first days at full scale, so a large product plans it before launch; a small one has years.
5. **Move large groups onto the pull path** when groups over 100 members cause more than a third of `user_changes` writes.
6. **Go multi-region.** Each conversation gets a home region where its owner runs; gateways stay close to people and forward sends to the home region. A message between two continents then pays one long round trip, which is acceptable for chat ([Multi-region and geo-distribution](../08-system-design/15-multi-region-and-geo-distribution.md)).

## What an interviewer probes

| Probe | What a strong answer covers |
|---|---|
| "Do the numbers." | Send rate with a peak, device copies per message, gateway count from connections, storage a year with copies, and the conclusion that storage and connection count dominate, not message throughput |
| "How does a message find the recipient's server?" | A session registry written on connect and disconnect, gateway leases instead of per-entry TTLs, and why a stale entry is safe |
| "The network drops after the send. What happens?" | A client-generated id, a duplicate check in the conversation's partition, the same `seq` returned on retry |
| "How do you order messages?" | Why device and server clocks fail, a per-conversation sequence from one owner, fencing against two owners |
| "A phone was off for a week." | A per-user change version, then a cursor per conversation, with the bytes estimated; retention and the boundary |
| "How do read receipts work in a group of 500?" | Read and delivered cursors instead of per-message flags, with the row counts compared |
| "That group is very active." | Fan-out on write below a threshold, readers pull above it, pub/sub for online delivery, mention-only pushes |
| "A gateway dies." | Jitter, lease expiry instead of per-entry cleanup, and a `hello` that usually needs no read |

## How Hoist would do it

Hoist does not have chat, and should not build it now. SPEC.md section 3 lists "Social features, forums and comments" as out of scope. But one part of Hoist solves the same problem as a chat client's outbox, and the difference between the two is the lesson of this case.

`lib/progress/sync.ts` queues every local change while a learner is signed in. `startSync` subscribes to local writes, `changeToEvent` turns each one into an event with a random id, and `enqueue` stores it in the IndexedDB database `hoist-sync`. `flush` sends the queue `SYNC_DEBOUNCE_MS` (1,000 ms) after the last change, in order, in batches of `SYNC_BATCH_SIZE` (200), to `POST /api/progress/sync`, and then deletes the events the server reports in `applied`, along with any that `compact` dropped. Before sending, `compact` drops events that a later event in the same batch makes unnecessary: activity for the same day and device, code for the same file set, and settings. [Asynchronous work](../08-system-design/05-asynchronous-work.md#hoists-sync-queue-is-a-client-side-outbox) walks through this as a client-side outbox.

The reason `compact` is safe, and the reason replays are harmless, is that Hoist's events carry whole states, not changes. The "Sync protocol" entry in `DECISIONS.md` says so directly: events are state-based, applying one twice or out of order changes nothing, so the server needs no table of processed ids, and event ids exist only so the client deletes what the server acknowledged. The server merges with `mergeProgress` in `lib/progress/merge.ts`, which is commutative, associative and idempotent, so the order of devices, retries and replays never changes the result.

Chat cannot work that way. A message is a **delta**, a change that adds something new, and two messages with the same words are still two messages. "On my way" sent twice on purpose must show twice; sent once and retried, once. No merge function can tell those apart from the text. So chat needs what Hoist does without: a client-chosen id to recognise a retry, a server-assigned `seq` for one order, and cursors so each reader sees each message exactly once. Cursors are where chat looks like Hoist again: a read cursor is a state, merged by taking the larger value, so it could be debounced and compacted as `compact` does for activity.

If Hoist ever added messages between mentors and learners, size it first. Suppose 2% of the 100,000 daily learners from [Approaching a system design](../08-system-design/01-approaching-a-design.md) exchange 8 messages a day with a mentor (assumptions):

```text
Messages a day:     100,000 × 2% × 8                       = 16,000
Rate:               16,000 ÷ 86,400 ≈ 0.19 a second; peak × 3 ≈ 0.6 a second
Database writes:    0.6 × 2 ms (chapter 1's assumption)    ≈ 1.2 ms of each second, about 0.1% of the writer
Storage a year:     16,000 × 365 × 500 bytes               ≈ 2.9 GB
Polling:            1,000 open message panels at peak (generous), one request every 20 s = 50 reads a second
Read cost:          50 × 10 microseconds (chapter 1)       = 0.5 ms of each second
```

That is tiny. One process and one `messages` table in the existing SQLite database opened by `lib/db/client.ts` would do: columns for conversation, `seq`, sender, a client id under a unique index, body and time, and a page that asks for messages `after=<seq>` every 20 seconds while it is open. No gateways, no registry, no sockets. The same three guarantees hold, because they come from the id, the sequence and the cursor, not from the transport.

For the chat service at scale, we chose a per-conversation sequence assigned by one owner under a lease, giving up the ability to accept writes for one conversation in two places at once, because people in one conversation type slowly enough that one owner handles 200 messages a second, and a single order per conversation is what makes "the same order on every device" and cheap gap detection possible. For Hoist, we would choose polling over one table, giving up instant delivery, because at 0.6 messages a second a socket layer would add operating cost and failure modes without changing anything a learner would notice.

## Key takeaways

- The difficult parts of chat are the guarantees: no loss, no duplicates on screen, one order on every device, and cheap catch-up. Sockets only make delivery faster.
- A client-generated message id makes send idempotent: a retry after a lost acknowledgement returns the stored sequence number instead of storing the message twice.
- Order comes from a sequence number per conversation, assigned by one owner protected by a lease and a fencing token; wall-clock time from devices or servers cannot give every device the same order.
- Sync from cursors: a per-user change version finds which conversations changed, and a per-conversation cursor fetches only what is new; receipts are cursors too, not per-message flags.
- Fan out on write for small groups and let readers pull for large ones, and treat a stale session registry as a short delay, never a lost message.

## Try it

Change one requirement: groups may now hold 5,000 members, and 2% of all messages are sent in groups that size, averaging 2,000 members (assumptions). In under an hour, redo the arithmetic with the steps shown: device deliveries a second at peak, `user_changes` writes a second under fan-out on write and under readers pull, the per-message flag rows one busy group would create in a day compared with cursors, and the push notifications one message could trigger. Then write under 300 words on what changes in this design and what stays the same, including whether one owner per conversation is still enough. End with one sentence of the form "we chose X, giving up Y, because Z". Label every invented number "Assumption", and check your write-up against the [system design doc template](../templates/system-design-doc.md).

## Senior signals

- They separate the delivery path from the guarantee, and can explain what still works when every socket, registry entry and push notification fails.
- They reach for identifiers and cursors before timestamps, and can show with a concrete example why a clock cannot order events from two machines.
- They estimate the hidden writes, such as registry renewals, per-recipient flags and large-group index entries, and change the design where those writes dominate.

---

Next: [Case study: a notification service](08-notification-service.md)
