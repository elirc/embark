# Case study: a continuous integration system

> **Reading time:** 24 minutes
> **Prerequisites:** [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md), [Asynchronous work: queues, workers and the outbox](../08-system-design/05-asynchronous-work.md), [Security and multi-tenancy at scale](../08-system-design/11-security-and-multi-tenancy.md), [Case study: a code execution service](16-code-execution-service.md)
> **Summary:** A hosted CI platform for thousands of repositories: triggers and pipeline graphs, ephemeral runners and their cost, untrusted pull requests and secrets, caches and artifacts, live logs, and flaky tests.

[CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md) teaches how one team designs its own pipeline: which checks run first, what to cache, when to fail. This case sits one level down. You are the team that builds the platform those pipelines run on, for thousands of teams at once.

**Continuous integration (CI)** means every change is built and tested automatically, soon after it is pushed, so that problems show up while the change is still small. A **CI platform** is the service that does this for many repositories: it hears about a push, reads the repository's pipeline definition, runs the jobs on machines it manages, and reports the result back to the code host.

Look closely and a CI platform is a remote code execution service, the subject of [Case study: a code execution service](16-code-execution-service.md), with a scheduler, a cache and a log store attached. And a pull request from a fork is a stranger's code, which the platform runs without asking what it does.

For the platform: we chose one fresh virtual machine per job, a warm pool sized by arrival rate and boot time, and caches whose write access follows trust, giving up the lower per-minute cost of long-lived shared runners, because every job is someone's untrusted code and a reused machine carries one job's leftovers into the next.

For Hoist: we keep Hoist's three jobs on a hosted platform and ask it first for a cached browser download and a sharded validator, giving up a self-hosted runner with everything preinstalled, because Hoist has no secrets in CI and no one whose job is to run machines.

Try the design for 20 minutes before reading on, then compare ([How to use this material](../00-how-to-use-this.md) explains why).

## Requirements and non-goals

The platform serves organisations that keep their code on an external code host. The code host sends the platform an event when something happens in a repository.

Functional requirements:

- **Triggers.** Start a run on a push, on a pull request being opened or updated, on a schedule, or by hand.
- **Pipeline graphs.** Read a pipeline definition from the repository at the pushed commit. It lists **jobs** (units of work that each run on one machine), the **steps** inside each job (commands run in order), and which jobs depend on which. Independent jobs run in parallel, and a **matrix** expands one job into many, such as one per test shard.
- **Runners.** Run each job on a **runner**, a machine that executes one job's steps, chosen by **labels** such as operating system and size.
- **Secrets.** Give jobs their owners' stored credentials, only when the run is trusted.
- **Caches and artifacts.** Save and restore caches between runs, and keep **artifacts**: files a person or a later job needs, such as a test report.
- **Logs and status.** Stream each step's output live, keep it, and report each job's status to the code host so it can block a merge.
- **Control.** Cancel a run, rerun a failed job, and cancel older runs on a branch when a newer push arrives.

Non-functional requirements, in priority order:

- **Isolation.** No job can read or change another job's data, secrets, cache or machine.
- **Queue time.** A job waits less than 30 seconds for a runner at the 90th percentile (p90), on the common labels, outside incidents.
- **Durable results.** A finished job's status, logs and artifacts are never silently lost within their retention period.
- **Cost.** Idle runners cost money, so the fleet follows demand within minutes.
- **Live logs.** A line printed by a step appears in the browser within 2 seconds.

Non-goals, one sentence each:

- **Deployment.** Releasing to production is a separate product that consumes CI's artifacts and statuses; this case stops at "the checks passed".
- **The code host.** Repositories, pull requests and review live elsewhere and talk to the platform through webhooks and an API.
- **macOS and GPU runners.** They follow the same design with scarcer, slower-to-start machines, and are left out to keep the numbers simple.

## Estimates

| Input | Value | Source |
|---|---|---|
| Repositories | 5,000 | Assumption |
| Jobs a day | 200,000 | Assumption |
| Median job length | 6 minutes | Assumption |
| Mean job length | 8 minutes | Assumption: job times have a long tail, so the mean sits above the median |
| Peak | 4 × the daily average rate, at the start of the working day in each region | Assumption |
| Price of one runner-minute (2 vCPU Linux machine, disk and network included) | $0.005 | Assumption; it varies widely by provider and contract |
| Log output per job | 2 MB before compression | Assumption |
| Dependency install with a cache hit / with a miss | 15 s / 180 s | Assumption; measure a few real repositories |

Concurrency comes from **Little's law**, which [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md) teaches: the average number of things in a system equals their arrival rate times the time each one stays.

```text
Average arrival rate:  200,000 ÷ 86,400 s                   ≈ 2.3 jobs a second
Peak arrival rate:     2.3 × 4                              ≈ 9.3 jobs a second
Mean time on a runner: 8 min                                = 480 s
Running at average:    L = λ × W = 2.3 × 480                ≈ 1,100 jobs at once
Running at peak:       9.3 × 480                            ≈ 4,450 jobs at once
```

The fleet swings between a few hundred machines at night and about 4,500 at the busiest hour. That swing is the first design fact. A fleet sized for the peak and left running all day would be idle most of the time.

```text
Runner-minutes a day:  200,000 × 8 min                      = 1,600,000
Cost a day:            1,600,000 × $0.005                   = $8,000      (≈ $240,000 a month)
Peak-sized fleet, always on:
                       4,450 × 1,440 min                    ≈ 6,400,000 runner-minutes
                       6,400,000 × $0.005                   = $32,000 a day, 4 × the demand-shaped cost
Warm pool of 10% over demand:                                 + about $800 a day
```

Autoscaling is worth roughly $24,000 a day here. A warm pool of spare machines costs about a thirtieth of that, which is why the design has both.

```text
Logs a day:            200,000 × 2 MB                       = 400 GB raw
Compressed (5 : 1, assumption):                             ≈ 80 GB a day
Kept 90 days:          80 GB × 90                           ≈ 7.2 TB
Write rate at peak:    4,450 jobs × (2 MB ÷ 480 s)          ≈ 4,450 × 4.2 KB/s ≈ 19 MB/s
```

Log storage is small. The hard part of logs is the live path, not the bytes.

The last estimate asks how often the dependency cache must hit for the install step to average under a minute. Let *h* be the hit rate.

```text
Average install time:  h × 15 s + (1 − h) × 180 s  ≤ 60 s
                       180 − 165h ≤ 60
                       h ≥ 120 ÷ 165 ≈ 0.73
Minutes saved at 85% hits, if every job installs dependencies:
                       200,000 × 0.85 × 165 s ÷ 60          ≈ 467,500 runner-minutes a day
                       467,500 × $0.005                     ≈ $2,300 a day, about 29% of the bill
Cache bytes moved:     200,000 restores × 400 MB (assumption) = 80 TB a day
```

So the cache needs a hit rate of at least 73% just to meet the target, and every point above that is money. The last line matters as much: 80 TB a day of cache traffic only works if the cache sits in the same region, and ideally the same zone, as the runners. Sent across regions, that traffic could cost more than the minutes it saves.

## API

*Illustrative sketch of the API. The names and shapes are invented for this case and belong to no real product.*

```text
Code host → platform
POST /webhooks/code-host             signed body: { event: "push" | "pull_request", repo, sha, ref,
                                     headRepo, deliveryId }                  → 202
Users
GET  /api/runs/<runId>               → { status, jobs: [{ id, name, status, startedAt, finishedAt }] }
POST /api/runs/<runId>/cancel        → 202
POST /api/jobs/<jobId>/rerun         → 201 { jobId }
GET  /api/jobs/<jobId>/log?from=<byteOffset>
                                     → Server-Sent Events: { offset, step, text } … then { end: true }
Runners (claim with a registration token issued at boot; later calls carry the token minted for one job)
POST /runner/claim                   { labels, runnerId }   long poll        → 200 { job, jobToken } | 204
POST /runner/jobs/<id>/heartbeat     → 200 | 410 (cancelled: stop now)
POST /runner/jobs/<id>/log           { seq, step, bytes }                    → 204
POST /runner/jobs/<id>/steps/<n>     { status, exitCode }                    → 204
POST /runner/jobs/<id>/artifacts     { name, size, sha256 }                  → 201 { uploadUrl }
```

**Server-Sent Events (SSE)** is a one-way stream of messages from a server to a browser over an ordinary HTTP response. The `deliveryId` lets the receiver drop a webhook the code host sends twice.

*Illustrative sketch of a pipeline definition, in a format invented for this case.*

```yaml
pipeline: ci
on: [push: { branches: [main] }, pull_request]
supersede: per-ref          # a newer push to the same ref cancels the older run
jobs:
  test:
    labels: [linux, x64, 2cpu]
    timeout: 20m
    cache: { path: ~/.npm, key: "npm-{{ hash('package-lock.json') }}" }
    steps: [npm ci, npm test]
  e2e:
    needs: [test]
    labels: [linux, x64, 4cpu]
    timeout: 60m
    steps: [npm ci, npm run test:e2e]
    artifacts: { name: report, path: report/, when: failure, keepDays: 14 }
```

## High-level design

```text
code host ──webhook──> webhook receiver ── verify signature, dedupe deliveryId, store event
                                │ (outbox)
                                v
                         pipeline planner ── fetch definition at sha, expand matrix,
                                │            build job graph, cancel superseded runs
                                v
                 job queues, one per label set ── fair share per organisation
                                │
       autoscaler <── queue age ┤
           │ boot / retire      v
           └──────────> runner pool (one fresh VM per job) <── claim
                          │                 │
           cache and artifact store     log service ──> live tail (SSE) ──> browser
           (same region as runners)         └──> object storage after the job ends
                          │
                          v
                    status reporter ──> code host checks API (pending, success, failure)
```

1. The **webhook receiver** checks the signature, drops a delivery it has already seen, writes the event and an outbox row in one transaction ([Asynchronous work](../08-system-design/05-asynchronous-work.md)), and answers 202 at once.
2. The **pipeline planner** fetches the definition at that exact commit, expands matrices, builds the job graph, and marks older runs on the same ref as superseded. Jobs with no unmet dependencies go onto the queue for their labels.
3. A runner claims a job with a short-lived token, runs the steps, streams logs, uploads artifacts and saves caches.
4. When a job finishes, the planner releases its dependants, and the **status reporter** tells the code host.
5. The **autoscaler** watches each queue and boots or retires machines.

[Workflow and job orchestration](../08-system-design/19-workflow-and-job-orchestration.md) covers job graphs in general; the deep dives cover what is special to CI.

## Data model

| Table | Key columns | Notes |
|---|---|---|
| `pipelines` | id, repo_id, path | One per definition file; the definition itself is read at each run's commit |
| `runs` | id, pipeline_id, sha, ref, trigger, trusted, status, superseded_by, created_at | `trusted` is decided once, at planning time (deep dive 2) |
| `jobs` | id, run_id, name, labels, needs, status, attempt, runner_id, lease_until, queued_at, started_at, finished_at, timeout_s, failure_kind | `failure_kind` separates the user's failure from the platform's |
| `steps` | job_id, index, name, status, exit_code, started_at, finished_at | Small, written a few times per step |
| `log_chunks` | job_id, seq, step_index, byte_offset, length, store_key | Unique on (job_id, seq); the bytes live in the log store, not here |
| `artifacts` | id, job_id, name, size, sha256, store_key, expires_at | A retention job deletes expired rows and objects |
| `cache_entries` | repo_id, scope, key, size, store_key, last_used_at | `scope` is the branch, or the untrusted run, that wrote it |

`jobs` is the central table: at peak, about 9 jobs a second arrive and each changes state a handful of times, so a few dozen small updates a second. Lease renewals add about 300 more (4,450 running jobs, one heartbeat each every 15 seconds). One relational database handles that easily, or the leases can live in a fast key-value store. `log_chunks` is the busy one, at roughly one row per running job per second at peak, so write its rows in batches. Partition runs and jobs by month and drop whole partitions when they expire.

## Deep dive: scheduling onto ephemeral runners

An **ephemeral runner** is a machine that runs exactly one job and is then destroyed. The scheduler's job is to have one ready when a job arrives, without paying for thousands that sit idle.

**Queues by label.** Each distinct label set, such as `linux x64 2cpu`, has its own queue. A runner is booted from an image for one label set and claims only from that queue. The claim is a **long poll**: the runner asks, and the server holds the request open until a job is available or 30 seconds pass. The claim sets `runner_id` and `lease_until` in one conditional update, so two runners can never take the same job. The runner extends the lease with a heartbeat every 15 seconds.

**Fairness.** One organisation pushing a 500-job matrix at 09:00 should not make everyone else wait. Inside each label queue, take jobs round-robin across organisations, and cap each organisation's concurrent jobs by its plan, which also bounds what one runaway pipeline can spend.

**Warm pools.** Booting a fresh virtual machine and starting the runner agent takes, as an assumption, 30 to 60 seconds, which alone breaks the 30-second queue target. So keep a **warm pool**: machines already booted from a clean image, waiting to claim. A warm machine is still single-use; it was simply made in advance. Size the pool with Little's law again: arrival rate times boot time is the number of jobs that arrive while one replacement boots.

```text
Peak rate on the main label:   7 jobs a second (assumption: about 75% of 9.3)
Boot time:                     45 s
Warm machines needed:          7 × 45 ≈ 315, so keep about 350 spare at peak
```

**Autoscale on queue age.** Scale on the age of the oldest queued job per label, not on CPU. Queue age is what users feel, and it rises first. Add machines when the oldest queued job is older than 15 seconds, and more, faster, past 30. Removing capacity is simple, because runners are single-use: stop replacing them, and retire warm machines that sit idle for more than a few minutes. Demand at 09:00 is predictable, so also pre-warm each region shortly before its working day starts. Give the autoscaler a hard ceiling per label and per region, so a bug in it cannot spend without limit.

**Cancelling superseded runs.** When a developer pushes three times in five minutes to the same pull request, only the last push matters. The planner marks older runs on the same ref as superseded. Their queued jobs are removed. A running job learns on its next heartbeat, which answers 410: the agent sends the process tree a stop signal, waits a short grace period, and the machine is destroyed. On the default branch this has a cost: if two merges land a minute apart and the first run is cancelled, nobody learns whether the first commit alone was green. Make it a setting.

**Timeouts.** Every job has a timeout, with a platform default (say 60 minutes) and a maximum (say 6 hours), both assumptions. The runner enforces it locally, and the server enforces it from `started_at` and `timeout_s` in case the runner does not. Separately, the server watches the lease: a job whose heartbeats stop is marked failed with `failure_kind = runner_lost`, not as the user's failure. If the platform lost the machine, rerun the job automatically, once. If the user's tests failed, do not: that would hide real failures and spend the user's minutes.

## Deep dive: untrusted code and secrets

Every job is code from a repository, and the platform runs it with whatever access the job is given. For a pull request from a **fork** (a copy of the repository under someone else's account), that code was written by anyone on the internet. The pipeline definition comes from the same commit, so the attacker writes the steps too.

**Decide trust once, at planning time.** A run is trusted if its commit is on a branch of the repository itself, pushed by someone with write access. A pull request from a fork is untrusted. Store the decision on the run, and derive everything else from it.

| | Trusted run (push to a branch of the repository) | Untrusted run (pull request from a fork) |
|---|---|---|
| Secrets | Those the repository allows for this branch | None |
| Job token | Read and write to this repository, for this job only | Read only |
| Cache | Read own branch and default branch; write own branch | Read default branch; write only a scope no other run reads |
| Start | At once | Waits for a maintainer's approval for first-time contributors |
| Network | Open, with egress logging | Open or restricted, per repository setting |

**One fresh machine per job.** A reused runner keeps files, processes and credentials from the job before. A malicious job could leave a background process that waits for the next job and reads its secrets. Ephemeral runners remove that whole class of attack, as one fresh sandbox per run does in the code execution case, and this is the main reason the platform pays for boot time and warm pools. Block the cloud provider's instance metadata address from inside the job too, or a step can ask it for the machine's own credentials.

**Short-lived credentials.** The job token is minted at claim time, names one job, and expires at the job's timeout. For cloud access, avoid stored keys: the platform signs a short **identity token** saying "this is job 81 of repository acme/web, on branch main", and the team's cloud account trusts that statement in exchange for credentials that last minutes. There is then no stored key to leak or rotate ([Secrets, keys and configuration](../04-systems/10-secrets-keys-and-configuration.md)).

Masking known secret values in logs is worth doing but is not a defence: a step can print the secret base64-encoded or send it over the network. The defence is not giving secrets to code you do not trust.

**What a malicious job can still do.** Even with no secrets, untrusted code on a fresh machine can:

- **Consume minutes.** A pull request that loops for the full timeout costs the owner money. Approval for first-time contributors, per-organisation caps and short default timeouts bound it.
- **Mine cryptocurrency.** Free CI minutes are a known target. Look for full CPU on every core, connections to known mining pools, and new accounts opening near-identical pull requests; cancel, block, and charge the repository nothing.
- **Attack outward.** A runner has a reputable network address. Rate-limit and log outbound traffic, and block ports builds do not use, such as outbound mail.
- **Poison a cache.** This is the subtle one.

**Why caches can be poisoned.** A cache entry is an archive restored into later jobs. Suppose an untrusted pull request can write under the key `npm-<hash of package-lock.json>`. It leaves the lockfile alone, so the key matches the default branch's, and saves a cache in which one package has been edited to steal credentials. The next trusted run on the default branch restores it, runs the edited package with secrets in reach, and the attacker has them. Nothing about the key was wrong: it names the inputs, not who produced the contents.

The rule that stops this: **write access follows trust**. Untrusted runs read the default branch's caches but write only into a scope that nothing else reads. Branch runs read their own scope and the default branch's, and write their own. Only trusted default-branch runs write the default branch's scope. The same holds for a remote build cache (next deep dive): only trusted builders write to it, and everyone else reads.

[Security and multi-tenancy at scale](../08-system-design/11-security-and-multi-tenancy.md) gives the general rules for isolating tenants. CI adds one twist: the tenant is not one party. A repository's maintainers and a fork's author share the same pipeline definition and are not equally trusted.

## Deep dive: caches and artifacts

Caches make jobs faster and may be thrown away at any time. Artifacts are results someone asked to keep. Treat them differently.

**Dependency caches.** A job saves a directory, such as the package manager's download folder, as a compressed archive under a key it chooses. The usual key is the operating system plus a hash of the lockfile, so the key changes exactly when the dependencies do. On a miss, a fallback rule restores the newest entry whose key starts with the same prefix, for example any `npm-linux-` entry, and the package manager fetches only the packages that changed. Most lockfile changes touch a handful of packages, so these partial hits are what lift the effective hit rate above the 73% the estimate needs.

The platform enforces a quota per repository, such as 10 GB (assumption), evicts the least recently used entries past it, and stores caches in the same region as the runners that read them, for the transfer reason the estimate showed.

**Remote build caches.** A dependency cache saves downloads. A **remote build cache** saves work. A build tool that knows every step's inputs can hash them: the command, the environment variables it reads, and the content of every input file. That hash is the **action key**. Before running a step, the tool asks the cache for that key. On a hit, it downloads the step's outputs instead of running the step. Outputs are stored under the hash of their own content, so identical outputs from different steps are stored once; this is **content-addressed storage**. [Case study: a file sync service](10-file-sync-service.md) uses the same idea for file chunks.

| | Dependency cache | Remote build cache | Artifact |
|---|---|---|---|
| Purpose | Skip downloads | Skip work already done | Keep a result for a person or a later job |
| Key | OS + lockfile hash, chosen by the job | Hash of every input of one step, computed by the build tool | A name within one run |
| Size of an entry | One archive, often hundreds of MB | Many small outputs | Any files |
| Who may write | Depends on trust and branch | Trusted builders only | The job that made it |
| Losing it | Slower jobs | Slower jobs | Data loss within retention |
| Retention | Least recently used, per-repository quota | Least recently used | Fixed days, set by the user |

A remote build cache is only correct if the action key covers every input. A step that reads the clock, a network resource or an unlisted environment variable can produce different outputs under the same key. The platform cannot detect that; the build tool and the team must. What the platform can do is keep writes to trusted builders, so a wrong entry is at worst an honest mistake.

**Artifacts and their cost.** An artifact is stored once and kept for a fixed period. The arithmetic shows the cost is modest:

```text
Jobs that upload:       20% of 200,000 = 40,000 a day          (assumption)
Size each:              50 MB                                  (assumption)
New bytes a day:        40,000 × 50 MB = 2 TB
Kept 30 days:           60 TB;  kept 90 days: 180 TB
At $0.02 per GB-month (assumption):
                        60,000 GB × 0.02 = $1,200 a month;  180,000 GB × 0.02 = $3,600 a month
```

Against $240,000 a month of runner-minutes, artifacts are between half a percent and one and a half percent. Spend design effort where the money is: idle runners and cache misses, not retention. Still, default retention short, let users upload only on failure, and upload through a signed URL straight to object storage, so artifact bytes never pass through the API servers.

## Deep dive: logs, status and flakiness

**Append-only log chunks.** The runner agent captures each step's output, masks known secret values, and sends a chunk every second or every 64 KB, whichever comes first. Each chunk carries a sequence number. The log service stores it under (job id, sequence number), so a chunk the agent resends after a network error is stored once. Chunks are **append-only**: nothing already written ever changes, which makes them safe to cache and to replay.

The live path and the stored path differ:

1. **While the job runs**, chunks go to a fast in-memory store, copied to a second node, and onto a per-job channel. A browser opens an SSE stream from a byte offset, gets everything after it, then new chunks as they arrive. A viewer who reconnects passes its last offset and loses nothing ([Real-time systems](../08-system-design/17-real-time-systems.md) covers fan-out to many viewers).
2. **When the job ends**, a worker joins the chunks in order, compresses them into one object in object storage with an index of where each step starts, and frees the fast store.

Cap the log size per job (say 100 MB, an assumption), or a test that prints in a loop fills the store. Past the cap, keep the first and last parts and say that the middle was dropped.

**Status and required checks.** The status reporter turns job states into the code host's checks. The code host can mark some checks as **required**, so a pull request cannot merge until they pass. Report each status against the exact commit the run tested, never "the latest", and have a superseded run report "cancelled" rather than stay pending and block a merge.

**The merge queue.** Two pull requests that each pass alone can break main together. A **merge queue** tests each pull request on top of current main plus every pull request ahead of it in the queue, and merges only if that combination passes. Little's law sizes its cost:

```text
Merges wanted:              40 an hour into one busy repository     (assumption)
CI time per combination:    20 minutes
Tested one at a time:       3 an hour, far short of 40
Tested speculatively:       L = λ × W = 40 an hour × 1/3 hour ≈ 13 combinations in flight
```

So the queue runs about 13 combinations at once, each assuming the ones ahead will pass. When one fails, the queue removes it and restarts every combination behind it, which multiplies the cost of flaky tests.

**Flaky tests.** A **flaky test** passes and fails on the same code. Across 5,000 repositories, with merge queues that restart behind every failure, flakiness becomes one of the largest wastes of runner time. The platform can detect it automatically:

1. When a job fails, rerun only the failed tests on the same commit, on a fresh machine. This needs a test report in a standard format.
2. If a test failed and then passed with no code change, record a flip for that test.
3. Keep a flip rate per test over its last, say, 200 runs across all branches. Above a threshold such as 2% (assumption), mark it flaky.
4. **Quarantine** it: the test still runs and its result is still recorded, but it no longer blocks a merge. The platform opens a ticket for the owning team, found from the repository's ownership file, with a deadline.
5. Release the test from quarantine after it passes a set number of runs in a row, or delete it when the deadline passes and nobody has fixed it.

Quarantine without an owner and a deadline is a slow way of deleting the test. [Flaky tests and test reliability](../03-quality/09-flaky-tests-and-test-reliability.md) covers what causes flakiness and how to fix it, and [Exercise 19: Triage a flaky test](../07-practice/19-triage-a-flaky-test.md) practises it.

Automatic reruns have a cost too: they hide failures that are real but intermittent, such as a race condition in the product code. Report "passed on retry" as its own status, distinct from a clean pass, so nobody mistakes one for the other.

## Failure modes

| Failure | Detection | Effect | Response |
|---|---|---|---|
| Webhook lost or delayed by the code host | Periodic poll of recent pushes finds commits with no run | A push is never tested | Reconcile every few minutes; uniqueness on `deliveryId` and on (repo, sha, trigger) makes a late duplicate harmless |
| Same webhook delivered twice | Unique `deliveryId` | None | Acknowledge and drop |
| Queue age climbing at 09:00 | p90 queue age per label | Developers wait | Pre-warm before each region's morning; scale on queue age; fair share stops one organisation taking the pool |
| Cloud provider out of one machine type | Boot failures | Queue grows on that label | Fall back to a second machine type or zone with the same image |
| Runner dies mid-job | Missed heartbeats, expired lease | Job stuck as running | Mark `runner_lost`, rerun once automatically, never count it against the user |
| Autoscaler bug boots without limit | Fleet size against forecast | Large bill | Hard ceilings per label and region; alert on spend rate |
| Log store node fails | Health check | Live tail stops | Replica takes over; the agent resends unacknowledged chunks by sequence number |
| Cache store slow or down | Restore latency, error rate | Jobs slower, not wrong | Restore with a short timeout and continue as a miss; never fail a job because a cache is missing |
| Poisoned cache entry | Hard to detect after the fact | A trusted job runs an attacker's code | Prevent it by scope: untrusted runs cannot write what trusted runs read |
| Secret printed in a log | Masking catches the plain value only | Secret exposed to readers of the log | Rotate it; prefer short-lived identity tokens so there is little to leak |
| Mining campaign through fork pull requests | CPU pattern, pool connections, account age | Minutes burned | Approval for first-time contributors; cancel and block |
| Status report fails to reach the code host | Reporter errors | A pull request shows pending forever | Retry with backoff; reconcile run state against the host's checks |

## Evolution over time

1. **One build server.** A single long-lived machine runs every job in turn; its leftovers make builds pass or fail depending on what ran before.
2. **A static pool of long-lived runners with labels.** More capacity, still shared state, idle at night. Many companies stop here for internal code they trust.
3. **Ephemeral virtual machines with autoscaling.** Forced the day the platform accepts code from people it does not trust, which a hosted platform does from the start.
4. **Regional fleets, shared caches and merge queues.** Runners and caches in several regions to follow each region's morning, remote build caches, merge queues for the largest repositories, and flaky-test detection across all of them.
5. **Cost engineering.** Cheaper interruptible machines for jobs the platform can safely rerun, bigger machines offered to jobs that finish proportionally faster, and spend reports per team. [Cost engineering](../08-system-design/24-cost-engineering.md) covers the general techniques.

## What an interviewer probes

| Question | A weak answer | A strong answer |
|---|---|---|
| How many runners do you need? | "Enough for the peak." | Little's law at peak and at night, the swing between them, and the cost of sizing for the peak all day |
| How do you keep queue time low without paying for idle machines? | "Autoscale on CPU." | A warm pool sized as arrival rate × boot time, scaling on oldest-job age, pre-warming before each region's morning, and hard ceilings |
| A pull request comes from a fork. What changes? | "We mask the secrets in the logs." | No secrets, a read-only token, approval for first-time contributors, a fresh machine, and cache writes that no trusted run reads |
| Why not reuse runners between jobs? | "Reuse is faster." | One job's leftovers become the next job's environment, including background processes that can read secrets; ephemeral machines remove the class |
| How can a cache be dangerous? | "It can be stale." | A cache key names inputs, not who produced the contents; an untrusted writer can plant an edited package under a correct key |
| How do logs stream live and survive? | "Write to a file and tail it." | Sequenced append-only chunks, idempotent by (job, seq), an in-memory live tail read from an offset, then one compressed object per job |
| What do you do about flaky tests? | "Retry everything twice." | Rerun failed tests on the same commit, track flip rates per test, quarantine with an owner and a deadline, and report "passed on retry" separately |

## How Hoist would do it

Hoist is one of a CI platform's customers, not a CI platform. Its pipeline is `.github/workflows/ci.yml`, and every setting in it relies on a platform feature from this chapter.

| Hoist setting in `.github/workflows/ci.yml` | What it does for Hoist | Platform feature it relies on |
|---|---|---|
| `on: push` to `main`, and `pull_request` | Tests every pull request and every change to main | Webhook receiver and planner |
| Three jobs, `ci`, `build` and `e2e`, none with `needs` | All three start at once | A graph with three roots; parallel claims |
| `runs-on: ubuntu-latest` | A standard Linux machine | Queue by label; a maintained runner image |
| `timeout-minutes: 20` on `ci` and `build`, `60` on `e2e` | A hung test cannot burn hours | Job timeouts enforced by runner and server |
| `concurrency: group: ci-${{ github.ref }}` with `cancel-in-progress: true` | A newer push to the same branch or pull request cancels the older run | Superseded-run cancellation |
| `permissions: contents: read` | The job token can read the code and nothing more | Short-lived, scoped job token |
| `actions/setup-node@v4` with `cache: npm` | Restores the npm download folder | Dependency cache keyed by a hash of `package-lock.json` |
| `npx playwright install --with-deps chromium` in `ci` and `e2e` | Downloads Chromium on every run | Nothing yet: no cache is used |
| `HOIST_DB_PATH: data/ci.db` on `e2e` | Accounts made by tests go to a throwaway database file | One fresh machine per job |
| `actions/upload-artifact@v4` with `if: failure()` and `retention-days: 14` | The Playwright report and test results are kept only when a run fails, for two weeks | Artifact store with per-artifact retention |
| `npm run clean:data` with `if: always()` | Deletes test databases (`scripts/clean-data.ts`) | A second safeguard: the machine is destroyed anyway |

The `ci` job runs `npm run ci`, which `package.json` defines as `npm run lint && npm run typecheck && npm test && npm run validate:content`. The `build` job runs `npm run build` and then `npm run perf:budgets`, which checks size budgets for first-load JavaScript, the search index and the sandbox runtime (`scripts/perf-budgets.ts`). The `e2e` job runs Playwright against `next dev`. `playwright.config.ts` sets `retries: process.env.CI ? 2 : 0` and `trace: "on-first-retry"`, so on CI a failing test is retried with a trace recorded. That is the rerun step of the flaky-test detection above and nothing more: Playwright's list output marks a test that passed on retry as flaky, but nothing tracks flip rates or quarantines, and because the report is uploaded only on failure, a flaky pass leaves no artifact behind.

Three details look different after this chapter. First, the workflow file references no secrets, and its token is read-only, so a malicious pull request could waste minutes but steal nothing of value. Second, the concurrency group uses `github.ref`, so pushes to `main` cancel each other too, and two merges a minute apart leave the first commit never tested on its own. At Hoist's size that is a fair trade, but it is a choice. Third, `npm ci` runs three times per pipeline, once per fresh machine: the price of isolation and parallel jobs, kept small by the npm cache.

The slowest step is the content validator's execution pass. `PROGRESS.md` records 232.5 s for the full pass, run with the default of 4 browser pages (`HOIST_VALIDATE_CONCURRENCY` in `lib/content/playwright-host.ts`), and [Exercise 17](../07-practice/17-design-the-content-release-pipeline.md) builds on that number. The pass runs inside the `ci` job, after lint, typecheck and unit tests, one after another. Hoist would ask a CI platform for two things first.

**Shard the validator.** `scripts/validate-content.ts` already accepts `--only <prefixes>`, which limits the run to items under the given content paths. A matrix of three jobs, each with its own `--only` list of tracks, would split the pass. The arithmetic shows why the gain is smaller than it looks:

```text
Execution pass today:            232.5 s in one job                       (PROGRESS.md)
Split evenly across 3 shards:    232.5 ÷ 3 ≈ 78 s each
Extra setup per shard:           npm ci + Chromium install + dev server start ≈ 90 s (assumption; time it)
Wall clock, slowest shard:       about 78 + 90 ≈ 170 s, against 232.5 s
Runner time:                     3 × 170 ≈ 510 s, against 232.5 s
```

Sharding saves about a minute of waiting on that step, and a little more if the shards run as their own jobs and no longer wait behind lint, typecheck and unit tests. It roughly doubles the runner time for the step. It pays once the curriculum grows, which is the scenario Exercise 17 works through, and not much before. The platform features it needs are a matrix and a way to report the combined result as one required check.

**Cache the browser download.** Chromium is downloaded in two jobs on every run. Caching Playwright's browser folder under a key built from the installed Playwright version would skip it, though the operating-system packages that `--with-deps` installs would still be fetched unless the runner image has them. Time the install step in the job logs before and after.

For Hoist: we keep three parallel jobs on a hosted platform with no secrets, cache the browser next, and shard the validator only when the curriculum grows, giving up a self-hosted runner that would start faster, because a hosted platform's isolation, timeouts and artifact retention cost Hoist nothing to operate and its main slowness has a cheaper fix.

For the platform: we chose ephemeral machines per job, a warm pool sized by arrival rate and boot time, autoscaling on queue age, trust decided once per run, and cache writes that follow trust, giving up the cheapest per-minute cost and some boot time, because a CI platform is remote execution of strangers' code and every shortcut through shared state becomes a way to steal secrets.

## Key takeaways

- A CI platform is a remote code execution service with a scheduler, caches and a log store attached; design its isolation as you would for strangers' code, because a fork's pull request is exactly that.
- Little's law sizes the fleet at peak and at night; the gap between them is why autoscaling pays, and arrival rate × boot time sizes the warm pool that keeps queue time low.
- Decide trust once per run and derive secrets, tokens and cache permissions from it; masking secrets in logs is not a defence.
- A cache key names inputs, not who produced the contents, so write access must follow trust, or a correct key can deliver an attacker's package to a trusted job.
- Logs are sequenced append-only chunks with a live tail and one compressed object per job, and flaky tests need automatic detection, quarantine with an owner and a deadline, and a "passed on retry" status of their own.

## Try it

Write a small simulation of one label queue, in under an hour. Generate job arrivals for one day at a rate that rises fourfold between 09:00 and 11:00 and is low at night, and give each job a length drawn from a long-tailed distribution with a median of 6 minutes. Model two policies: a fixed fleet sized for the peak, and a warm pool that boots machines in 45 seconds whenever the oldest queued job is older than 15 seconds. For each policy, report runner-minutes used, runner-minutes idle, and the p90 queue wait. Then change the boot time to 120 seconds and find how much larger the warm pool must be to hold the same p90. Check your warm-pool size against arrival rate × boot time. Finish with one sentence: "we chose X, giving up Y, because Z".

## Senior signals

- They see a CI platform as remote execution of untrusted code first and a scheduler second, and can name what a malicious pull request can still do after secrets are withheld.
- They size the fleet, the warm pool and the cache hit rate with arithmetic, and spend design time where the money is: runner-minutes and cache misses, not log or artifact storage.
- They treat flakiness as a platform problem with owners and deadlines, and keep "passed on retry" visible instead of letting retries quietly hide intermittent failures.

---

Next: [Case study: a metrics and monitoring system](18-metrics-and-monitoring.md)
