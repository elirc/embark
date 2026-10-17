# Consensus and replication in practice

> **Reading time:** 18 minutes
> **Prerequisites:** [Data at scale](03-data-at-scale.md), [Consistency and coordination](06-consistency-and-coordination.md), [Resilience patterns](09-resilience-patterns.md)
> **Summary:** How leader election and Raft-style replicated logs work, what majorities cost in latency and availability, and why you should buy consensus rather than build it.

## Where this chapter starts

[Data at scale](03-data-at-scale.md) covered leader and follower replication, multi-leader and leaderless designs, the `w + r > n` quorum overlap, and what a failover can lose. [Consistency and coordination](06-consistency-and-coordination.md) covered CAP and PACELC, two-phase commit, sagas, leases and fencing tokens. Both chapters assumed something they did not explain: that a group of machines can agree on which one of them is the leader, or which process holds a lock.

That agreement is called **consensus**. It is the machinery under failover, leader election, distributed locks and every claim that "exactly one of these exists". This chapter explains it well enough for you to choose it, place it and run it. You should almost never implement it.

## The problem

**Consensus** means getting a group of machines, called **nodes**, to agree on a value, such that once agreed the value never changes. Real systems need more than one value. They need a sequence: a **replicated log**, an ordered list of commands that every node stores in the same order. If every node starts from the same state and applies the same commands in the same order, every node ends in the same state. That idea is called **state machine replication**, and it is how a replicated database, a lock service and a configuration store are all built.

The log must stay correct while nodes crash and restart, and while the network drops, delays or reorders messages. This chapter assumes nodes do not lie; tolerating nodes that send false messages (**Byzantine** faults) costs far more.

Two properties describe what "correct" means:

- **Safety:** nothing bad ever happens. Two nodes never hold different commands at the same position in the log, and a command reported as saved is never lost.
- **Liveness:** something good eventually happens. A command sent by a client is eventually saved, or rejected.

### Why "lowest id is leader" fails

Here is a design that looks reasonable. Five nodes have ids 1 to 5. Each node checks which nodes it can reach and treats the lowest reachable id as the leader. Only the leader accepts writes.

Now a switch fails and splits the network into {1, 2} and {3, 4, 5}. Nodes 1 and 2 choose node 1. Nodes 3, 4 and 5 cannot reach 1 or 2, so they choose node 3. Two leaders accept writes to the same data. This is **split brain**: two parts of a system each believe they are in charge, and their histories diverge. When the network heals, you have two logs and no rule for joining them.

You do not need a broken switch to get there:

- **A pause.** Node 1 stops for 20 seconds during a long garbage-collection pause. The others decide it is dead and follow node 2. Node 1 resumes and still believes it leads, because from its own point of view nothing happened.
- **A one-way fault.** Node 2 can reach node 1, but node 3 cannot. Node 2 follows 1, and node 3 follows 2, so node 2 is treated as a leader by one peer while it follows another.

The flaw is the same each time. **Each node decides alone, from its own view of the network.** The fix is to make leadership something a node is given by others: a node leads only if a **majority** of the group voted for it. Two majorities of the same group always share at least one node ([Data at scale](03-data-at-scale.md) shows the overlap for quorums), and a node votes only once per election. So two leaders cannot both win the same election, even if the network splits.

### Timeouts are how real systems make progress

A node cannot tell a crashed peer from a slow one. A message that has not arrived may arrive in a second, or never. A result by Fischer, Lynch and Paterson ("Impossibility of Distributed Consensus with One Faulty Process") says, informally, that if messages can be delayed with no limit, no algorithm can guarantee both that it stays safe and that it always finishes, even if only one node may crash.

Real systems respond in a specific way. They are **always safe**, and they make progress **when the network is fast enough for timeouts to mean something**. A node that hears nothing for a while assumes the leader is gone and starts an election. If the guess is wrong, the cost is an unnecessary election: lost time, never a wrong answer. In a well-built consensus system, a bad timeout setting hurts availability, not correctness. (Lease reads, covered under Reads, are the one common exception.)

## A Raft-style log, step by step

"Paxos Made Simple" by Leslie Lamport explains Paxos, the older and more general family of algorithms. "In Search of an Understandable Consensus Algorithm" by Diego Ongaro and John Ousterhout describes **Raft**, which gives the same guarantees for a replicated log and was designed to be easier to understand. etcd and Consul are built on Raft. This section follows Raft, because its steps are easy to trace by hand.

### Terms and roles

Every node is in one of three roles: **follower** (accepts entries from a leader), **candidate** (asking for votes) or **leader** (accepts client commands and sends them to followers).

Time is divided into **terms**, numbered 1, 2, 3 and so on. Each term starts with an election and has at most one leader. Every message carries the sender's term. Each node writes three things to disk before it answers any message: its current term, which candidate it voted for in that term, and its log. A node that restarts must not forget a vote it already gave.

### Electing a leader

1. A leader sends a **heartbeat** (an empty append message) to every follower at a fixed interval.
2. Each follower runs an **election timeout**, restarted by every heartbeat. The timeout is chosen at random within a range, for example between 150 and 300 ms, separately on each node.
3. When a follower's timeout runs out, it becomes a candidate: it adds one to its term, votes for itself, and asks every other node for a vote.
4. A node grants its vote if it has not voted in this term **and** the candidate's log is at least as up to date as its own. "Up to date" compares the term of the last entry first, then the length of the log.
5. A candidate with votes from a majority, its own included, becomes leader and starts sending heartbeats.

The randomness matters. If every follower timed out together, each would vote for itself, nobody would reach a majority, and elections would repeat. With random timeouts, one node usually starts first and collects votes before the others wake.

The log rule in step 4 matters more. A committed entry is stored on a majority, and a winning candidate needs votes from a majority, so at least one voter has every committed entry. That voter refuses any candidate whose log is behind its own. So a new leader always holds every committed entry.

### Appending and committing

1. A client sends a command to the leader. The leader appends it to its own log.
2. The leader sends the entry to every follower, with the position and term of the entry just before it.
3. A follower checks that it has a matching entry at that earlier position. If not, it refuses, and the leader resends from further back until the two logs match. Any follower entries after the match point that disagree with the leader are deleted.
4. The follower writes the entry to disk and acknowledges it.
5. Once a majority, leader included, has the entry on disk, the entry is **committed**. The leader advances its **commit index**, the highest committed position, applies the command, and answers the client.
6. The commit index travels with the next message, and followers apply entries up to it.

One detail protects step 5. A new leader does not mark entries from an earlier term as committed by counting copies. It commits an entry from its own term, which commits everything before it. Many implementations append an empty entry as soon as they win, for exactly this reason.

### A lower term is refused

Any message that carries a term lower than the receiver's current term is refused, and the reply carries the receiver's term. When a leader receives a reply with a higher term, it learns that it has been replaced and becomes a follower. A node that sees a higher term in any message adopts it.

This is the fencing token from [Consistency and coordination](06-consistency-and-coordination.md), built into the protocol. The term grows with every election, and each node, acting as the storage, refuses anything stamped with an older one. A deposed leader cannot commit anything, because it cannot get a majority to accept its old term.

The protection covers only the log. If the leader also writes to another database or calls an email provider, that system knows nothing about terms. Pass the term along as a fencing token to anything that can check it, and an idempotency key to anything that cannot.

### A five-node cluster through a crash

```text
Five nodes, A to E. A log entry is written index:term.

Step 1. Term 1. A leads. Entries 1-3 are on all five nodes (commit index 3).
        A appends entry 4 and sends it. Only B stores it before A crashes.
  A  [1:1 2:1 3:1 4:1]   leader
  B  [1:1 2:1 3:1 4:1]
  C  [1:1 2:1 3:1]
  D  [1:1 2:1 3:1]
  E  [1:1 2:1 3:1]
  Entry 4 is on 2 of 5 nodes: not committed. A's client has no answer.

Step 2. A stops: it crashes, or freezes in a long pause. Heartbeats stop.
  Random timeouts:  B 270 ms   C 190 ms   D 240 ms   E 300 ms
  At 190 ms, C becomes a candidate: term 2, votes for itself.

Step 3. C asks B, D and E for votes in term 2.
  B  adopts term 2, refuses: same last term, but its log (to 4:1) is longer than C's
  D  grants: no vote yet in term 2, and C's log is as up to date as its own
  E  grants
  C holds 3 of 5 votes (C, D, E) and leads term 2.

Step 4. C leads term 2.
  C appends a new client command as 4:2 and sends it.
  B finds a conflict at index 4 (4:1 against 4:2), deletes 4:1, stores 4:2.
  4:2 is on C, D, E and B: committed. Commit index 4.

Step 5. A comes back. After a crash it restarts as a follower. After a pause
        it still believes it leads term 1, and sends a heartbeat stamped term 1 to B.
  B refuses: "my term is 2".
  A becomes a follower in term 2. C sends it the log; A replaces 4:1 with 4:2.
```

The command in entry 4:1 is gone. That is correct: it was never committed, and no client was told it succeeded. But A's client saw only a timeout. Had B's timer fired first, B would have won, kept 4:1 and committed it. The client cannot tell which happened. That is why a retried command needs an idempotency key ([Consistency and coordination](06-consistency-and-coordination.md)): a timeout from a consensus system means "unknown", not "failed".

## Majorities and what they cost

### How many nodes

With `n` voting nodes, a majority is `floor(n / 2) + 1`, and the group survives `f = floor((n - 1) / 2)` failed nodes.

| Nodes | Majority | Failures tolerated | Unavailable (estimate below) | Per 30-day month |
|---|---|---|---|---|
| 1 | 1 | 0 | 1 in 100 | 7.2 hours |
| 3 | 2 | 1 | 3.0 in 10,000 | 13 minutes |
| 4 | 3 | 1 | 5.9 in 10,000 | 26 minutes |
| 5 | 3 | 2 | 9.9 in 1,000,000 | 26 seconds |
| 7 | 4 | 3 | 3.4 in 10,000,000 | 1 second |

Even sizes waste a node. Four nodes tolerate one failure, the same as three, but they have one more machine that can fail and need three acknowledgements instead of two. The table shows a four-node group is down about twice as often as a three-node group.

The availability column comes from an estimate. **Assume** each node is unavailable 1% of the time, about 7 hours in a 30-day month of crashes, disk replacements and patch reboots, and that nodes fail independently. The group is down when more than `f` nodes are down at once:

```text
3 nodes, down when 2 or more are down:
  3 × 0.01² × 0.99  +  0.01³  =  0.000297 + 0.000001  =  0.000298
  0.000298 × 43,200 minutes a month  ≈  13 minutes

5 nodes, down when 3 or more are down:
  10 × 0.01³ × 0.99²  +  5 × 0.01⁴ × 0.99  +  0.01⁵  ≈  0.0000099
  0.0000099 × 43,200  ≈  0.43 minutes  ≈  26 seconds
```

The weakest input is "independently". Real failures cluster: two nodes in one rack lose power together, or one bad configuration change reaches every node. Place nodes in separate availability zones, and treat these numbers as a best case.

Maintenance matters too. While you upgrade one node of a three-node group, it tolerates no further failure. A five-node group can lose one node to maintenance and still survive an unplanned failure, which is the main reason production coordination services usually run five voters.

### Commit latency is set by the k-th fastest follower

The leader counts as one vote, so it needs `k = floor(n / 2)` acknowledgements from followers. A commit waits for the k-th fastest follower to receive the entry, write it to disk and reply. The leader writes its own copy at the same time, so its disk write usually hides inside the network wait.

```text
commit latency ≈ k-th smallest of (follower round trip + follower disk write)
```

**One data centre.** Chapter 1's table gives about 0.5 ms for a round trip inside a data centre and about 1 ms for a write that must reach the disk ([Approaching a system design](01-approaching-a-design.md)). Every follower is about 0.5 + 1 = 1.5 ms away, so a commit takes about 1.5 ms for 3, 5 or 7 nodes. Add 0.5 ms for the client to reach the leader.

**Three regions.** Assume three regions with these round trips, all estimates: Europe to US East 80 ms, US East to US West 65 ms, Europe to US West 145 ms, and 1 ms between zones inside a region.

| Placement | Leader in | Follower round trips (ms) | k | Commit (ms) | Survives losing a region? |
|---|---|---|---|---|---|
| 3 nodes: one per region | Europe | 80, 145 | 1 | 80 + 1 ≈ 81 | Yes |
| 3 nodes: one per region | US East | 80, 65 | 1 | 65 + 1 ≈ 66 | Yes |
| 5 nodes: 2 Europe, 2 US East, 1 US West | Europe | 1, 80, 80, 145 | 2 | 80 + 1 ≈ 81 | Yes |
| 5 nodes: 3 Europe, 1 US East, 1 US West | Europe | 1, 1, 80, 145 | 2 | 1 + 1 ≈ 2 | No: losing Europe loses 3 of 5 |

Three lessons follow. Where the leader sits changes the cost, by 15 ms here. Adding nodes does not slow commits if the k-th follower stays where it was. And a majority that fits inside one region gives local-speed commits but stops when that region does. A request making three sequential consensus writes at 81 ms each waits 243 ms. [Multi-region and geo-distribution](15-multi-region-and-geo-distribution.md) takes the topologies further.

### The throughput ceiling

Every write passes through one leader, and the leader must get each entry onto its own disk. If one disk flush takes about 1 ms and the leader flushes once per entry, the ceiling is about 1,000 commits a second, however many nodes you add.

**Group commit** lifts that ceiling: the leader writes every entry that arrived during the previous flush in the next one, and sends them to followers in one message. [Storage internals an engineer must know](13-storage-internals.md) explains the mechanism. At an offered load of 20,000 commands a second with 1 ms flushes, each flush carries about 20 entries. The cost is up to one extra flush of waiting per command, about 1 ms.

The next limit is the network out of the leader. At 20,000 entries a second of 300 bytes each, sent to four followers, that is 20,000 × 300 × 4 = 24 MB/s, about 190 Mbit/s. That fits a modern link, but it shows the shape of the cost: every byte is sent `n − 1` times and written `n` times. More voters means more leader work, not more capacity. Systems that need more write capacity split their data into many groups, each with its own leader, as distributed SQL databases do with one group per key range: the partitioning from [Data at scale](03-data-at-scale.md), applied to consensus.

## Reads

Writes go through the log, so they are ordered. Reads are where systems cut corners. The danger is a leader that has been replaced but does not know it yet. Answering from its own state, it can return a value a newer leader has already changed. The read is then not **linearizable**: it does not reflect the latest completed write.

| Read method | How it works | Cost per read | Can it be stale? | Hidden assumption |
|---|---|---|---|---|
| Any replica | Answer from local state | None | Yes | None |
| Plain leader read | The leader answers from its state | None | Yes, if the leader was replaced | None, which is the problem |
| Read through the log | Append the read as an entry, answer when it commits | One commit, including disk writes | No | None |
| Read-index | Record the commit index, confirm leadership with a majority heartbeat, wait until applied, answer | One round trip to a majority, no disk write | No | None |
| Lease read | Answer locally while a leadership lease is valid | None | Only if the assumption breaks | Clocks run at about the same rate; the leader does not pause |

**Read-index** is the usual choice for linearizable reads. The leader notes its commit index, sends a heartbeat round, waits for a majority to confirm it still leads, and answers once its state has caught up to the noted index. A follower can do the same by asking the leader for the index and answering locally once it has applied that far, which spreads read work safely.

A **lease read** removes the round trip. After a majority acknowledges a heartbeat sent at time `t`, the leader reasons: no follower will start an election until its timeout runs out, and a follower that has heard from the current leader within the minimum election timeout refuses to vote for anyone else, so no new leader can exist before `t` plus the minimum election timeout. That second rule is an extension to basic Raft; a system that offers lease reads must implement it. It subtracts a safety margin and serves reads locally until then.

The assumption is about time, as in the clocks section of [Consistency and coordination](06-consistency-and-coordination.md). The leader measures its lease on its own monotonic clock and the followers measure their timeouts on theirs, which works only if the clocks run at about the same rate. A leader that pauses for two seconds between checking its lease and replying sends a stale answer, like chapter 6's paused lease holder. Use lease reads only when read latency matters more than that risk, with a generous margin.

## Operating a consensus group

### Change membership one node at a time

Suppose you move from three voters {A, B, C} to five {A, B, C, D, E} in one step. Nodes do not switch configuration at the same instant. For a moment, A and B may still use the old configuration, where 2 of 3 is a majority, while C, D and E use the new one, where 3 of 5 is a majority. Those two groups share no node, so each can elect a leader in the same term. Split brain returns.

Adding or removing **one voter at a time** prevents this, because any majority of the old group and any majority of the new group, differing by one node, always share a node. The Raft paper also describes **joint consensus**, a two-phase change for larger steps. Most tools take the one-at-a-time path.

Two practices go with it:

- **Add a node as a non-voting member first.** A **learner** receives the log but does not vote or count towards commits. Promote it once it has caught up; otherwise the majority grows to include an empty node, and commits slow or stop while it copies the history.
- **To replace a dead node, remove it before adding its replacement.** In a three-node group with one dead node, adding a fourth first makes the majority 3 of 4. If the new node then fails to start, only 2 of 4 are healthy and the group stops. Removing the dead node first gives a healthy two-node group, which then grows back to three.

### Snapshots and log compaction

The log grows with every command, forever. **Log compaction** keeps it bounded: each node periodically saves a **snapshot** of its state as of some index and deletes the log entries up to that index. A new node, or one that fell far behind, receives the snapshot first and then the entries after it.

Snapshot size sets recovery time. A 2 GB snapshot over a 1 Gbit/s link takes 2 × 8 = 16 Gbit ÷ 1 Gbit/s = 16 seconds to transfer, before it is written and loaded, and the group runs one healthy member short meanwhile. A 20 MB snapshot takes 0.16 seconds. Large snapshots also compete with the log for the disk.

### Disk latency is cluster latency

A node writes to disk before every acknowledgement and every vote, so a slow disk (a network volume with a busy neighbour, or a disk shared with application logs) slows every commit. Worse, a leader stuck in a slow write can miss heartbeats. Followers elect a new leader, the old one steps down, and the cycle repeats. This is **leadership flapping**: every machine is running, but the group spends its time electing leaders instead of committing writes.

The Raft paper states the timing requirement: the time to send a message and write it to disk must be much shorter than the election timeout, which must be much shorter than the average time between node failures. Typical settings are a heartbeat every 100 ms and an election timeout around one second. In a group that spans regions, both must be well above the largest round trip. Put the log on a fast local disk of its own.

### What to watch

| Signal | Why it matters |
|---|---|
| Leader changes per hour | More than a few means flapping: check disk latency and timeouts first |
| Disk write (fsync) time, 99th percentile | The first thing to rise before flapping starts |
| Follower lag in entries | A follower far behind will need a snapshot and cannot help form a majority quickly |
| Failed proposals | Clients are being refused, often because there is no leader |
| Snapshot and database size | Sets recovery time; growth means someone is storing data there that does not belong |
| Healthy voters against the majority needed | With 5 voters and 3 healthy, one more failure stops writes |

### Keep the group small and its data tiny

Run three or five voters. Seven only buys tolerance for a third failure, and costs more leader work on every write. If you need more readers, add learners, which do not slow commits.

Keep the data tiny: who leads, who holds which lock, which server owns which room, a few configuration values. Kilobytes to megabytes, not the product's tables. Everything stored there is written `n` times, often held in memory (ZooKeeper keeps its whole data tree in memory), and copied in every snapshot. Put product data there and the component everything else depends on gets slower.

## What to use off the shelf

| Option | What it gives you | Fits when | Watch out for |
|---|---|---|---|
| Managed database failover | The provider detects a failed primary and promotes a standby; the decision itself is made by the provider's control plane, which uses consensus or a witness | Your real need is "keep the database writable" | An asynchronous standby can lose recent commits ([Data at scale](03-data-at-scale.md)); connections drop during failover, so the app must retry |
| Coordination service, such as etcd or ZooKeeper | A small linearizable key-value store with compare-and-set, leases or sessions, and change notifications | Many services need leader election, configuration or service discovery, or you already run a platform built on one | Another stateful system to run, back up and upgrade, and every service depends on it |
| Database advisory locks, such as Postgres `pg_try_advisory_lock` | A named lock held by one database session, using the database you already trust | One singleton job, and you already run Postgres | Tied to one connection; lost on failover; a connection pooler that shares sessions between clients breaks session-level locks |
| Cloud lease or lock primitives, such as a conditional write with an expiry in a managed key-value store, or a Kubernetes Lease object | A lease without running anything yourself | Serverless or container platforms with no shared database | Still a lease: a paused holder needs a fencing token ([Consistency and coordination](06-consistency-and-coordination.md)) |

Postgres advisory locks deserve a closer look, because they are the cheapest correct option for a small team. `pg_try_advisory_lock(key)` takes a lock on a 64-bit number you choose and returns true or false at once, without waiting. The lock belongs to the database session and lasts until you release it or the session ends. `pg_try_advisory_xact_lock(key)` lasts only until the current transaction ends, which gives a strong pattern for short jobs:

*Illustrative sketch, not code from the repository.*

```sql
BEGIN;
-- 41001 is a number the team assigns to the "review-reminders" job.
SELECT pg_try_advisory_xact_lock(41001) AS got;
-- If got is false, another instance is running: ROLLBACK and stop.
UPDATE reminder_runs SET sent_through = :day
 WHERE id = 1 AND sent_through < :day
RETURNING id;
INSERT INTO outbox (kind, payload) VALUES ('reminder', :payload);
COMMIT;  -- the lock is released here, together with the writes
```

The lock and the writes succeed or vanish together: if the connection dies halfway, the transaction rolls back. The lock is not copied to a standby, but neither is the session that held it, so after a failover the next run starts cleanly on the new primary. Slow side effects, such as sending email, go through the outbox ([Asynchronous work: queues, workers and the outbox](05-asynchronous-work.md)), not inside the lock.

**The rule: never write your own consensus for product code.** Its bugs appear only under rare timing, such as a partition during a membership change or a message delayed past a restart, which ordinary tests almost never produce. Teams that build these systems spend years on model checking and fault injection, and analyses such as the Jepsen series by Kyle Kingsbury have still found safety bugs in shipped products. Write the code around the primitive instead: fencing checks, idempotency keys, retries with backoff ([Resilience patterns](09-resilience-patterns.md)), and treating a timeout as an unknown outcome.

## Where Hoist meets consensus

**Today there is nothing to elect.** `lib/db/client.ts` opens one SQLite file, `./data/hoist.db`, enables WAL, and keeps one connection per process, and Hoist runs as one process. With one candidate, there is no election. When the box is down, the server is down, and local-first sync carries the learner through: progress is saved to IndexedDB first and synced later ([From one box to many](02-from-one-box-to-many.md)).

**The migrations race is solved by ordering, not election.** `openDb` calls `migrate` on first use, which suits one process. [From one box to many](02-from-one-box-to-many.md) and [Consistency and coordination](06-consistency-and-coordination.md) show the race when several processes start together: two can both try to apply the same pending migration. You could elect a "migration leader" among starting instances. But the deploy pipeline is already a single actor with an order: run `npm run db:migrate` (`scripts/db-migrate.ts`, which opens the database once through `getDb()` and closes it) as a release step, then start the instances. **Do not hold an election when a sequence already exists.**

**Stage 3 buys failover.** Stage 3 of the roadmap in [From one box to many](02-from-one-box-to-many.md) moves to managed Postgres with a standby. That is consensus-backed failover bought from a provider. Hoist's own work is to survive a failover: retry dropped connections with backoff, rely on sync events being safe to apply twice (`DECISIONS.md`, "Sync protocol": events carry whole states), and answer 503 rather than 401 while the database is unavailable, so the sync queue in `lib/progress/sync.ts` retries instead of pausing.

**A future singleton job needs a replicated lease store.** Hoist has no server-side scheduled job today. The review reminders in case 2 of [Four worked case studies](12-case-studies.md), with the `review-reminders` lease sketched in chapter 6, would be the first. A lease is only as reliable as the place it is stored. A lease in a single unreplicated cache can vanish on restart and let two schedulers run; a lease in replicated Postgres survives a failover along with the data it protects.

**The room directory is another consumer.** Case 3 in [Four worked case studies](12-case-studies.md) maps each collaborative room to a server under a lease with a fencing token. That map needs a linearizable store. A table in Postgres, updated with compare-and-set, serves it.

### What I would choose for Hoist

Buy it. Use managed Postgres failover with a synchronous standby, the choice [Data at scale](03-data-at-scale.md) already made for durability. Use transaction-scoped advisory locks, or chapter 6's lease row with a fencing token, for singleton jobs. Do not run etcd.

Estimate the coordination load to check. A reminder scheduler that runs every minute takes 1,440 locks a day. A room directory with 8 room servers, each renewing one lease for all its rooms every 10 seconds, makes 0.8 writes a second. Even one lease per room, 2,000 rooms renewed every 10 seconds, is 200 small writes a second, well within one Postgres primary. A three-node coordination cluster built for thousands of writes a second would sit mostly idle, and add three machines to patch, monitor and back up.

The trade-off is **fate sharing**: if Postgres is down, the locks are down too. That is acceptable, because when Postgres is down, the reminder job and the room snapshots cannot do their work anyway. Revisit only if Hoist ever needs to accept writes in several regions at once, which [Multi-region and geo-distribution](15-multi-region-and-geo-distribution.md) examines.

## Key takeaways

- Consensus turns "exactly one leader" and "one ordered log" into guarantees: leadership comes from a majority vote, and a node votes once per term.
- Raft-style systems are always safe and make progress when timeouts are meaningful; a wrong timeout costs an election, never a wrong answer, and a client timeout means "unknown", so retries need idempotency keys.
- Use odd sizes, 3 or 5 voters. Commit latency is the k-th fastest follower's round trip plus a disk write: about 1.5 ms in one data centre, and 66 to 81 ms when the majority must span the three regions estimated here.
- Plain leader reads can be stale; read-index costs one round trip and is safe, and lease reads trade that round trip for an assumption about clocks and pauses.
- Buy consensus (managed database failover, a coordination service or database advisory locks), keep the group small and its data tiny, and spend your own effort on fencing, idempotency and retries.

## Try it

**Part 1: placement.** There are five places a node can sit. Round trips in milliseconds (estimates):

| | Z1 | Z2 | Z3 | R2 | R3 |
|---|---|---|---|---|---|
| Z1 | – | 1 | 1 | 60 | 140 |
| Z2 | 1 | – | 1 | 60 | 140 |
| Z3 | 1 | 1 | – | 60 | 140 |
| R2 | 60 | 60 | 60 | – | 70 |
| R3 | 140 | 140 | 140 | 70 | – |

Z1, Z2 and Z3 are zones in one region; R2 and R3 are other regions. Two nodes in the same place are 1 ms apart. Assume a 1 ms disk write on each follower. For each placement, compute commit latency and say whether writes continue if the whole first region (Z1 to Z3) fails:

1. Five voters in Z1, Z2, Z3, Z1, Z2, leader in Z1.
2. Five voters in Z1, Z2, R2, R2, R3, leader in Z1.
3. Five voters in Z1, Z2, R2, R2, R3, leader in R2.

**Part 2: a partition on paper.** Five nodes A to E. A leads term 4, and the logs match up to index 10. The network splits into {A, B} and {C, D, E}. Clients keep sending writes to A. Using only the rules in this chapter, write down in order:

- What happens to the writes sent to A, and what A's clients see.
- What C, D and E do, which term they reach, and whether they can commit.
- What a client that reads from A sees under plain leader reads, read-index and lease reads.
- What happens to A's uncommitted entries when the network heals.

Then repeat with the leader on the majority side and compare. Finish with two sentences on why the minority side's clients must treat a timeout as "unknown".

## Senior signals

- They recognise hidden consensus in a design ("exactly one scheduler", "the primary", "who owns this room") and name the product that will provide it, instead of building a homemade heartbeat table.
- They can do the placement arithmetic on a whiteboard: majority size, the k-th follower round trip, and which region's loss stops writes.
- They treat a consensus cluster as critical infrastructure: they keep its data tiny, watch disk latency and leader changes, and change membership one node at a time.

---

Next: [Multi-region and geo-distribution](15-multi-region-and-geo-distribution.md)
