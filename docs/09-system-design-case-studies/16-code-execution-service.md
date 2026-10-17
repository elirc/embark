# Case study: a code execution service

> **Reading time:** 24 minutes
> **Prerequisites:** [Four worked case studies](../08-system-design/12-case-studies.md), [Security and multi-tenancy at scale](../08-system-design/11-security-and-multi-tenancy.md), [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md), [Capacity, cost and SLOs](../08-system-design/10-capacity-cost-and-slos.md), [Case study: a rate limiter as a service](02-rate-limiter-service.md)
> **Summary:** A multi-language execution and judging service for strangers' code, going past Hoist's remote runner case: isolation layers, resource accounting, scheduling and fairness under contest spikes, and grading you can trust.

Case 4 in [Four worked case studies](../08-system-design/12-case-studies.md) designed a remote JavaScript runner for Hoist, shaped around Hoist's `Transport` interface, sized with Hoist's numbers and planned as a migration from the browser. It named isolation, a warm pool and quotas, and moved on.

This case designs the general service: an **online judge**, a system that compiles and runs submitted programs against hidden tests and returns a verdict, which also serves a multi-language **playground**, where a person types code and watches it run. It goes deep on the parts Case 4 only named, and does not repeat its estimates, transport sketch or migration plan.

Running a program is easy. The design is everything around it: running a stranger's program safely, measuring exactly what it used, keeping 50,000 contest submissions from starving everyone else, and producing a verdict that still holds when someone disputes it.

Try the design for 20 minutes before reading on, then compare.

## Requirements and non-goals

A **submission** is source code sent to be compiled and run. A **test** is one input file with its expected output. A **verdict** is the judge's answer: Accepted, Wrong Answer, Time Limit Exceeded, Memory Limit Exceeded, Output Limit Exceeded, Runtime Error, Compile Error, or Judge Error when the service itself failed. A **tenant** is a customer of the service, such as a school, a contest organiser or the public playground.

Functional requirements:

- Ten languages, some compiled (such as C++, Java and Rust) and some interpreted (such as Python), each at a pinned version.
- **Interactive runs:** a person sends code and standard input, then watches output stream back.
- **Batch grading:** a submission runs against a problem's test set, here 30 tests, and gets a verdict with per-test results.
- **Contests:** a tenant can schedule one. Contests bring sharp spikes.
- **Custom checkers** for problems with more than one correct answer, and **re-judging** after a test is fixed.

Non-functional requirements:

- Each run is isolated from other runs, from the service's data and from the network.
- Interactive runs show first output within 2 seconds at the 95th percentile (**p95**, the value 95% of runs fall under). Graded submissions get a verdict within 60 seconds at p95, including during a scheduled contest.
- The same submission, tests and judge version always give the same verdict.
- One tenant cannot push another tenant's waiting time past its target.

Non-goals: live standard input while a program runs (a terminal session, which turns a job into a long-lived connection); network access from user code; teaching the languages; plagiarism detection, which can read stored submissions from outside this system.

## Estimates

Every number is an **assumption** unless it cites a source.

| Input | Value | Source |
|---|---|---|
| Runs a day | 2,000,000 across 10 languages: 1,800,000 interactive, 200,000 graded | Assumption |
| Peak to average | 3 to 1 | Assumption, as in chapter 10 |
| Compile cost | 1.5 CPU-seconds for compiled languages, 0 for interpreted; half the traffic is compiled, so 0.75 on average | Assumption |
| One test | 90% finish in 0.1 CPU-seconds; 10% hit a 2-second limit | Assumption |
| One interactive execution | 0.5 CPU-seconds | Assumption |
| Sandbox start | 1 CPU-second cold, including the language runtime; 0.05 warm, restored from a snapshot | Assumption; measure per language |
| Host | 32 vCPUs, 128 GiB of memory | Assumption |
| Contest | 50,000 submissions in 10 minutes, 30 tests each | Assumption, set for this case |

A **CPU-second** is one second of one processor core doing work. A **vCPU** is one virtual core rented from a cloud provider.

```text
One test, average:     0.9 × 0.1 + 0.1 × 2.0 = 0.09 + 0.20 = 0.29 ≈ 0.3 CPU-seconds
Graded, warm start:    0.75 compile + 30 × 0.3 tests + 0.05 start = 9.8 ≈ 10 CPU-seconds
Graded, cold start:    0.75 + 9 + 1.0 = 10.75 ≈ 11 CPU-seconds
Interactive, warm:     0.75 + 0.5 + 0.05 = 1.3 CPU-seconds
Interactive, cold:     0.75 + 0.5 + 1.0 = 2.25 CPU-seconds
```

The first line is the surprise. The 10% of tests that hit the limit cost more than twice as much as the 90% that pass, so the time limit is a cost decision as well as a fairness one.

```text
Warm:   1,800,000 × 1.3   = 2,340,000 CPU-seconds
        200,000   × 9.8   = 1,960,000 CPU-seconds
        total               4,300,000 CPU-seconds a day
        average busy        4,300,000 ÷ 86,400 ≈ 50 vCPUs
        peak × 3            150 vCPUs; kept at 60% busy → 250 vCPUs ≈ 8 hosts

Cold:   1,800,000 × 2.25  = 4,050,000 CPU-seconds
        200,000   × 10.75 = 2,150,000 CPU-seconds
        total               6,200,000 CPU-seconds a day
        average busy        ≈ 72 vCPUs; peak 215; at 60% busy → 358 vCPUs ≈ 12 hosts
```

Warm pools save about four hosts, a third of the fleet. The bigger gain is latency: a cold start adds about a second before the first output, and the 2-second target has no room for it. The pool costs memory instead. Interactive peak is 1,800,000 ÷ 86,400 × 3 ≈ 62.5 runs a second, each holding a sandbox for about 1.5 seconds, so by Little's law (items in flight = arrival rate × time inside) about 94 are busy at once. Keep twice that idle, about 190 sandboxes at 256 MiB each: about 48 GiB across the fleet.

**The contest.**

```text
Arrival rate:     50,000 ÷ 600 s ≈ 83 submissions a second
CPU to keep up:   83 × 10 = 830 vCPUs busy for 10 minutes
Contest total:    50,000 × 10 = 500,000 CPU-seconds ≈ 139 vCPU-hours
```

Suppose the scheduler gives the contest 200 vCPUs by borrowing from everyone else. It then judges 200 ÷ 10 = 20 submissions a second against 83 arriving.

```text
Backlog growth:          83 − 20 = 63 a second
Backlog at 10 minutes:   63 × 600 ≈ 37,800 queued
Oldest queued at 600 s:  the head arrived when 83 × s = 20 × 600, so s ≈ 145 s;
                         its age is 600 − 145 ≈ 455 s, about 7.5 minutes
Last submission's wait:  37,800 ÷ 20 = 1,890 s ≈ 31 minutes
```

That misses the 60-second target by a factor of 30, and the borrowed 200 vCPUs slowed everyone else too. Autoscaling does not rescue it. If a new host takes 3 minutes to boot, pull ten images and build its snapshots (an assumption; measure yours), almost a third of the contest is over before it helps. Contests are scheduled, so book capacity ahead:

```text
Reserved:   830 ÷ 0.85 busy ≈ 980 vCPUs ≈ 31 hosts
Held for:   about one hour (warm-up, the spike, drain, margin)
Cost:       980 × 1 hour × $0.04 a vCPU-hour (chapter 10's price) ≈ $40 per contest
```

Forty dollars is less than an hour of an engineer's time. The design problem is not the money; it is making contest work land on the reserved hosts.

**Storage.** Sources average 4 KB: 2,000,000 × 4 KB = 8 GB a day. Stored output is capped at 64 KB and averages 8 KB: 16 GB a day, about 480 GB for 30 days of history. Test files live in an object store and are cached on each host by hash.

## API (illustrative)

*Illustrative sketch of the API.*

```text
POST /v1/submissions
  { language: "cpp20", source, mode: "interactive" | "graded",
    stdin?, problemId?, contestId?, idempotencyKey }
  → 202 { submissionId, status: "queued" }

GET  /v1/submissions/<id>
  → { status: "queued" | "compiling" | "running" | "judged", queuePosition?, verdict? }

GET  /v1/submissions/<id>/stream            (interactive only)
  → Server-Sent Events: stdout and stderr chunks, then one "done" event

GET  /v1/submissions/<id>/result
  → { verdict, compileOutput, tests: [{ index, verdict, cpuMs, wallMs, peakMemoryKb }],
      judgeRunId, imageDigest, testsetVersion, checkerVersion }
```

**Server-Sent Events** (SSE) is a one-way stream of messages from server to browser over an ordinary HTTP response. Each event can carry an id, so a reconnecting client sends the last id it saw and resumes from there. The `idempotencyKey` makes a resent submit safe: a repeat returns the first `submissionId`, so a contestant's retrying browser does not queue the same code twice and earn a penalty. The result names the image, test set and checker that produced it, so anyone can reproduce it. Hidden tests return a verdict and resource figures, never their data.

## High-level design

```text
client ── POST ──> API: auth, per-tenant quota, size check, store source by hash
                    write submission row + queue message together (outbox)
                          │
                          ▼
        queues, one per (language, class): cpp20/interactive, cpp20/graded, ...,
        python3/background; contest work tagged with its reservation
                          │
                     scheduler: picks the next job for each free slot,
                     guaranteed class shares, weighted fair across tenants
                          │  lease with a deadline
                          ▼
   worker host (one of many, no credentials, own network segment)
     host agent: claims work, holds the timers, kills from outside
     warm pool: idle sandboxes restored from per-language snapshots
     test cache: test files by hash, read-only
     sandbox (microVM): compile, then run each test in a fresh process
     checker sandbox: compares output for problems that need one
                          │
          ┌───────────────┼──────────────────────┐
          ▼               ▼                      ▼
   result store      output blobs        stream channel per run
   (verdict rows)   (capped, by hash)    ──> API ──> client SSE
                          │
                     scoreboard and notifications read verdicts
```

1. The API checks quota and size, stores the source by hash, and writes the submission row and its queue message in one transaction: the **outbox** pattern from [Asynchronous work](../08-system-design/05-asynchronous-work.md).
2. A host agent with a free slot for that language takes the job under a **lease**, a claim that expires unless renewed.
3. The agent takes a warm sandbox, copies the source in and compiles under the compile limits.
4. For each test it starts a fresh process with the test's input, enforces limits from outside and collects output up to the cap.
5. Output goes to a comparison rule, or to a custom checker in a separate sandbox.
6. The agent writes the judge run and per-test rows, and destroys the sandbox; the pool restores a replacement.

An interactive run is the same path with one execution, no comparison, and output sent to the stream channel as it appears.

## Data model

| Table | Key fields | Notes |
|---|---|---|
| `submissions` | `id`, `tenant_id`, `user_id`, `contest_id`, `problem_id`, `language`, `source_hash`, `mode`, `class`, `idempotency_key`, `created_at` | Never changes after insert |
| `judge_runs` | `id`, `submission_id`, `attempt`, `reason` (first, retry, rejudge), `rejudge_batch_id`, `image_digest`, `testset_version`, `checker_version`, `host_id`, `verdict`, `cpu_ms`, `wall_ms`, `peak_memory_kb` | Append-only; a submission can have many |
| `test_results` | `judge_run_id`, `test_index`, `verdict`, `cpu_ms`, `wall_ms`, `peak_memory_kb`, `output_hash`, `checker_message` | One row per test |
| `current_verdicts` | `submission_id`, `judge_run_id` | The judge run that counts now |
| `problems`, `testsets` | `problem_id`, `version`, test file hashes, `checker_id`, limits per language | A fix makes a new version |
| `languages` | `id`, `image_digest`, compile and run commands, `time_multiplier` | Changing it is a deploy |

Verdicts are never overwritten. A judge run is a fact: this code, on this image, against these tests, with this checker, gave this verdict. A re-judge adds a fact and moves the pointer. When a contestant asks why their score changed overnight, the answer is two rows and their difference.

## Deep dive: isolation layers

[Security and multi-tenancy at scale](../08-system-design/11-security-and-multi-tenancy.md) sets the floor for strangers' code: a microVM or a user-space kernel, no network, a read-only file system, a fresh environment per run, and limits enforced by the host. This section adds what it takes to run that floor at 2,000,000 runs a day.

Isolation is a stack, and each layer fails differently. From the inside out:

1. **Process limits.** The kernel's per-process limits on CPU time, file size, open files and process count. Cheap and always on, but they follow one process tree.
2. **System-call filtering.** A **system call** is a request from a program to the kernel, such as "open this file". A filter (seccomp on Linux) allows a short list and kills the process on anything else. Each language needs its own list; a missing entry shows up as a puzzling Runtime Error on a correct solution.
3. **Namespaces and control groups.** Namespaces give the program its own view of processes, mounts and network. **Control groups** (cgroups) count and cap what a group of processes uses. Together they make a container, which shares the host kernel, so one kernel bug can cross it.
4. **A user-space kernel**, such as gVisor: a program that answers the sandbox's system calls itself, so only a small set reaches the real kernel.
5. **A microVM**, such as Firecracker: a minimal virtual machine with its own guest kernel, isolated by hardware virtualisation.
6. **The host and network.** Worker hosts in their own segment and cloud account, with no credentials, no route to the result store except through the agent, and no access to the cloud metadata service.

You need several, because each covers a different failure. A microVM stops a kernel exploit from reaching the host, but inside it a fork bomb still needs a process limit. The two strong options, as an operator meets them:

| Concern | User-space kernel | MicroVM |
|---|---|---|
| What an escape needs | A bug in the user-space kernel, then in the few host calls it uses | A bug in the virtual machine monitor or the hardware |
| Start time | Close to a container | Slower to boot; fast when restored from a snapshot |
| Density per host | High; little fixed memory per sandbox | Lower; each guest has its own kernel |
| Compatibility | Some system calls slow or missing; test every image | A real Linux kernel; few surprises |
| Timing stability | Programs making many system calls slow down by varying amounts | Close to native once running |
| Host requirements | Runs almost anywhere | Needs virtualisation, which rules out some instance types |
| What you patch | User-space kernel and host kernel | Guest kernel, monitor and host kernel |

For a judge the timing row matters most. Time Limit Exceeded must not depend on which layer the program met, so calibrate limits on whatever you choose.

**Snapshot and restore.** A cold microVM boots a kernel and then starts the language runtime. Instead, boot one VM per language, start the runtime up to the point where it waits for input, and save a **snapshot**: a copy of its memory and device state. Each new sandbox restores it, sharing memory copy-on-write (a page is copied only when the guest writes to it). Restores in tens of milliseconds, an assumption to measure, give the warm figure in the estimates.

Snapshots carry one security trap. Every clone starts with identical memory, including random number generator state and address-space layout, so two clones would produce the same "random" numbers. Reseed randomness after every restore, rebuild snapshots daily, and do not count address-space randomisation as a defence between clones.

**Per-language read-only images.** Each language has one image holding its compiler or interpreter and standard library, pinned by digest (the hash of its contents, so a name cannot quietly point at new bytes), mounted read-only, with a size-capped scratch area thrown away after the run. A compiler upgrade changes behaviour, such as new errors or different timing, so an image change is a deploy with a shadow step: re-judge a sample of past submissions on it and explain every changed verdict before switching.

**No network by default.** The safest network is no network device. A filtered interface is one wrong rule away from the metadata service. Libraries go into the image ahead of time. If a product ever needs networked runs, give them their own pool, account and segment.

**Reuse within one submission only.** A submission's 30 tests share one sandbox, but each test starts a fresh process with a fresh scratch area, or test 1 could leave a file for test 5 and learn the shape of hidden tests. Across submissions, nothing is reused.

## Deep dive: resource accounting

A Time Limit Exceeded verdict is a claim about what a program used, so measurement must be right.

**CPU time versus wall time.** **CPU time** is time a processor spent running the program, counted by the kernel. **Wall time** is time on the clock. A sleeping program uses wall time and no CPU; a program on a busy host uses more wall time for the same CPU. Judge on CPU time, which depends far less on neighbours, and add a wall limit, such as three times the CPU limit, to stop a program that blocks forever. CPU time adds up across threads, so four threads can spend 4 CPU-seconds in 1 second. Publish the rule; most judges cap each sandbox at one core with the control group's CPU quota, so threads cannot help.

**Memory.** Cap memory with the control group, which counts memory the program touches. A cap on address space (reserved, not used) breaks runtimes such as Java's and Go's, which reserve large ranges they never use. When the cap is hit, the kernel kills the process; read the control group's own count of out-of-memory kills to tell Memory Limit Exceeded from an ordinary crash, because the exit signal alone is ambiguous.

**Output and files.** The agent reads output through a pipe and counts bytes. Past the cap it kills the program: Output Limit Exceeded. Use a large cap for comparison, such as 64 MB, and a small one for storing and streaming, such as 64 KB. Cap scratch size and file count, since a million empty files fill a file system without using bytes.

**Process count.** A **fork bomb** creates processes in a loop until the machine cannot make more. A process limit on the control group, such as 64, makes creation fail inside the sandbox while the host carries on.

**Killing from outside.** The agent holds every timer. When a limit passes, it freezes the control group so nothing can start another process, then kills every process in it, or destroys the microVM. A signal to one process is not enough; its children survive.

| Resource | Example limit | Enforced by | Verdict when exceeded |
|---|---|---|---|
| CPU time | 2 s per test × the language multiplier | Control group accounting; agent timer | Time Limit Exceeded |
| Wall time | 3 × the CPU limit | Agent timer | Time Limit Exceeded (wall) |
| Memory | 256 MiB, more for some languages | Control group memory cap | Memory Limit Exceeded |
| Output | 64 MB compared, 64 KB stored | Agent counting the pipe | Output Limit Exceeded |
| Files | 16 MB scratch, 1,000 files | Scratch cap; file size limit | Runtime Error |
| Processes | 64 | Control group process limit | Runtime Error |
| Compile | 10 s CPU, 512 MiB, 1 MB of messages | The same, with its own limits | Compile Error |

Record CPU, wall time and peak memory for every run. Per-tenant CPU totals drive quotas and billing, and a widening gap between CPU and wall time on one host is the first sign of a **noisy neighbour**, one tenant slowing others on shared hardware.

## Deep dive: scheduling and fairness

For the contest's 10 minutes, demand is more than three times the whole steady fleet. Scheduling decides who waits.

**Queues per language and class.** Warm pools are per language, so queues are too: a Python job cannot use an idle C++ sandbox. Separate queues also prevent **head-of-line blocking**, where one slow item at the front of a shared queue holds up everything behind it. Within each language there are three classes:

| Class | Who is waiting | Target | Share when busy |
|---|---|---|---|
| Interactive | A person watching | First output in 2 s at p95 | Up to 50% of slots |
| Graded | A person expecting a verdict | Verdict in 60 s at p95 | At least 40% |
| Background | Nobody yet: re-judges, test set validation | Hours | At least 10%, plus idle slots |

Strict priority would let interactive traffic starve grading, so each class has a guaranteed share and unused share flows to whoever has work.

**Fairness between tenants.** Inside a class, the scheduler keeps a queue per tenant and serves the one that has used least of its share recently, charging each job its measured CPU-seconds. This is **weighted fair queuing**: service in proportion to weight, whatever the queue length. Without it, a school's 10 homework submissions sit behind the contest's 37,800, and a student waits half an hour. With it, they go next. Limits at the door, from the [rate limiter case study](02-rate-limiter-service.md), stop one tenant or contestant filling the queue in the first place.

**Contest reservations.** A scheduled contest books hosts for a window, started early enough to pull images and fill warm pools. Contest jobs run there first; overflow spills into the shared graded class at the tenant's normal weight, never above it. The organiser sees the reservation size beforehand, which turns "the judge was slow" into a sizing conversation held in advance.

**Pull, not push.** Agents ask for work when they have a free slot, so a busy host simply does not ask: backpressure (slowing producers when consumers are full) at no cost. If a host dies, its leases expire and jobs return with `attempt` increased. Delivery is therefore **at-least-once**, so results are written under the judge run id and a result from an expired lease is discarded.

**Autoscaling on queue age.** Scale on the oldest queued age per class, not CPU. CPU tops out at 100% and says nothing about how far behind you are; queue age is what the waiting person feels. A workable rule: when the oldest graded job has been older than 30 seconds for a minute, add capacity equal to the backlog's CPU-seconds divided by the target drain time, and remove hosts only after ten quiet minutes. This handles unscheduled spikes, such as a class of 300 submitting as a lesson ends. Scheduled spikes get reservations, because boot time loses almost a third of a 10-minute contest.

**Bin-packing.** **Bin-packing** is placing sandboxes onto hosts so their requests fit with little waste. Each sandbox asks for one core and a memory size per language; a 32-core, 128 GiB host has 4 GiB per core, far more than a 256 MiB sandbox needs, so most hosts run out of CPU first. Pin graded work to dedicated cores so timing is fair. Idle warm sandboxes hold memory but no CPU, so they can share cores. The scheduler prefers hosts that already hold a warm sandbox for the job's language.

Leases, retries and classes of work also drive multi-step jobs; [Workflow and job orchestration](../08-system-design/19-workflow-and-job-orchestration.md) covers them there.

## Deep dive: trustworthy grading

A wrong contest verdict is a public mistake that hundreds of people will check. Grading must be repeatable, explainable and correctable.

**Deterministic inputs.** Test files are fixed, stored by hash and versioned. Generated tests are generated once, offline, with a fixed seed, and stored. Before a test set is published, every reference solution must pass it and every known wrong solution must fail it. A submission's own randomness cannot be seeded in every language, so if more than one answer is correct, the problem needs a checker rather than one expected output.

**Timing-sensitive tests.** Set each limit from measurement: run the reference solutions several times on the judging hardware, take the slowest, and multiply by a factor such as 2 to 3, with a per-language multiplier. Calibrate each hardware type with a benchmark, and run any one contest on one type. Let each test run to 1.1 times its limit before the kill, so you can tell a near-miss from a runaway. For a test that ends between the limit and 1.1 times it, run it once more on a quiet host before giving Time Limit Exceeded, so a close call is decided by the program, not a neighbour. Only near-misses are re-run, so this is cheap.

**Output comparison rules.** Byte-for-byte comparison would fail a correct answer for a missing final newline. Rules, chosen per problem:

| Rule | Accepts | Use for |
|---|---|---|
| Token match | Any whitespace between the same tokens | Most problems |
| Numbers with tolerance | Absolute or relative error within, say, 10⁻⁶ | Floating-point answers |
| Case-insensitive tokens | "YES" and "yes" | Yes or no answers |
| Exact bytes | Only identical output | Formatting problems, rarely |
| Custom checker | Whatever the checker accepts | More than one correct answer |

A **custom checker** is a program by the problem's author that reads the input, the contestant's output and a reference answer, and decides. It is trusted code reading untrusted input, so it runs in its own sandbox. A checker that crashes gives Judge Error, never Wrong Answer, and pages the problem's owner.

**Re-judging after a bad test.** Suppose one test had a wrong expected output and 8,000 contest submissions were judged against it.

1. Correct the test, creating a new test set version, and run the reference solutions against it.
2. Select the affected submissions and queue them as background work under a `rejudge_batch_id`.
3. Each produces a new judge run; nothing is overwritten.
4. Show the organiser every changed verdict. Only then move the `current_verdicts` pointers and recompute the scoreboard.
5. Tell each contestant whose verdict changed, showing both runs.

```text
CPU:    8,000 × 10 CPU-seconds = 80,000 CPU-seconds ≈ 22 vCPU-hours
Time:   with 200 spare vCPUs, 80,000 ÷ 200 = 400 s, about 7 minutes
```

The compute is cheap. The expensive part is trust, which is why step 4 has a person in it.

**Infrastructure failures are never the contestant's fault.** A dead host or a lost lease must not become Wrong Answer. The agent tells its own failures from the program's and retries them on another host, up to three times; then the verdict is Judge Error, counted and alerted on.

**Hidden tests leak through verdicts.** A program can crash if the first number is above 1,000, or run long if it is even, and learn a few bits per submission. Limit submissions per problem per contestant, and give per-test detail only for visible tests.

## Failure modes

| Failure | Detection | Effect | Response |
|---|---|---|---|
| A host dies mid-run | Leases expire | Its jobs stall for one lease period | Requeue with `attempt` + 1; no partial verdict kept |
| Contest beyond its reservation | Oldest graded age for that tenant | Contest verdicts slow | Spill at normal weight; reactive scale-up; show queue position |
| Noisy neighbour skews timing | Wall-to-CPU ratio and Time Limit Exceeded rate per host | Unfair verdicts near the limit | Drain the host; near-miss re-run |
| A bad test | Accepted rate on one problem drops; reference solution fails re-validation | Wrong verdicts at scale | Freeze the problem; fix; re-judge with review |
| Checker crashes | Checker exit status | No verdicts for that problem | Judge Error, retry, page the owner |
| Fork or memory bomb | Process or memory limit hit | One sandbox | Runtime Error or Memory Limit Exceeded; sandbox destroyed |
| Mining from the playground | Tenant CPU at the limit for hours | Cost | Per-tenant CPU quota; tighter anonymous limits |
| Sandbox escape | Unexpected host system calls; integrity checks | One disposable host | Destroy it; patch; hosts are replaced daily anyway |
| Image update changes verdicts | Shadow re-judge differences | Old submissions would judge differently | Block the rollout until every difference is explained |
| Result store unavailable | Agent write errors | Verdicts delayed | Agents keep results and hold leases; API shows "judging" |
| A submission crashes the agent | Same job fails on three hosts | Hosts restart | Quarantine it; Judge Error; investigate |

## Evolution over time

1. **One host, a few languages, process limits and a system-call filter, a synchronous API.** A school's judge, until someone finds a kernel bug.
2. **A queue, worker hosts with microVMs or a user-space kernel, per-language images, polling.** Now strangers' code and host failures are survivable.
3. **Snapshots, warm pools and streaming.** The 2-second interactive target becomes reachable.
4. **Classes, tenant fairness, queue-age autoscaling and contest reservations**, usually after the first contest that made everyone else wait.
5. **Append-only verdicts, re-judge tooling, calibrated hardware and the near-miss re-run**, usually after the first public dispute.
6. **Live standard input and more regions**, each a product decision rather than a scaling step.

## What an interviewer probes

| Question | A weak answer | A strong answer |
|---|---|---|
| How do you isolate code? | "Docker." | Layers: process limits, system-call filter, control groups, then a microVM or user-space kernel as the boundary; no network device; no credentials on hosts |
| CPU or wall time? | "Wall time, it is simpler." | CPU time for the verdict, wall time as a backstop; one-core quota so threads cannot help |
| A fork bomb? | "We set a timeout." | A control group process limit fails it inside the sandbox; the agent kills the whole group from outside |
| 50,000 submissions in 10 minutes? | "Autoscale." | 830 vCPUs busy; boot time loses almost a third of the window; reserve about 31 hosts for about $40 |
| One contest starves everyone? | "A priority queue." | Weighted fair queuing between tenants, guaranteed class shares, reserved contest capacity |
| How do you scale? | "On CPU." | On oldest queued age per class, which is what the waiting person feels |
| A test was wrong | "Fix it and re-run." | New test set version, append-only judge runs, review before switching, notify changes |

## How Hoist would do it

Hoist already runs two kinds of code execution, and each is a small version of part of this case.

**In the browser.** `createHostSandbox(mode, deps)` in `lib/runner/host.ts` drives each run through a transport from `HostDeps.createTransport`, using the `Transport` interface in `lib/runner/frame-transport.ts`. The host holds the timer, as this case's agent does: `DEFAULT_TIMEOUT_MS` (5,000, in `lib/runner/constants.ts`) plus `HOST_GRACE_MS` (250, in `host.ts`) for the sandbox's own `done` to arrive. The loop guard in `lib/runner/loop-guard.ts` throws after `LOOP_GUARD_MS` (3,000), but [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md) shows it is a usability feature; terminating the worker is the boundary. That is killing from outside, in a browser. `MAX_CONSOLE_ENTRIES` (1,000) is an output cap, and `MAX_HELPER_CALLS` (10,000) caps helper calls and sets `RunResult.truncated`. All of it is wall time; the loop guard's header comment says it reads the real clock. That is right on a learner's own device and would be wrong on a shared server.

**In CI.** Step 5 of `scripts/validate-content.ts` is a batch judge. `runExecutionChecks` in `lib/content/execution.ts` runs every solution, wrong example, project step and challenge through an `ExecutionHost`, which `createPlaywrightHost` in `lib/content/playwright-host.ts` implements with headless Chromium pages on the `/dev/check` harness: 4 at once by default (`HOIST_VALIDATE_CONCURRENCY`), 60 seconds per operation (`operationTimeoutMs`). It already meets this case's problems at small scale:

- **Scheduling.** `createLimiter` in `execution.ts` is a semaphore with one first-in, first-out queue. That is correct for one tenant, the content team, with nobody waiting on a single item. The [exercise on a job scheduler for the validator](../07-practice/28-design-a-job-scheduler-for-the-validator.md) grows it.
- **Noisy wall time.** `PROGRESS.md` records two full execution runs at `HOIST_VALIDATE_CONCURRENCY=2` taking about 5 and 13 minutes on a busy shared server: the same work, more than twice the time. A 60-second operation limit far above the 5-second run limit absorbs that variance.
- **Determinism.** `buildRequest` in `lib/checker/request.ts` passes content's `seed` (for `Math.random`) and `fakeClock` into each run. Hoist can promise more than a multi-language judge because it owns the runtime.
- **Comparison and validation.** `runChallenge` in `lib/checker/challenge.ts` compares return values by deep equality with `CHALLENGE_TOLERANCE` (10⁻⁹), a tolerance rule. And "solutions pass, wrong examples fail", from the header of `execution.ts`, is the check a judge runs before publishing a test set.

One difference stands out. When an operation times out, `call` in `playwright-host.ts` returns the page to the idle list in its `finally` block. That is acceptable there because the runner inside enforces its own 5-second limit and each run gets a fresh sandbox (`createSandboxHost` in `lib/content/host.ts` creates one per call and disposes of it afterwards). A server judge cannot trust code inside to stop, so it destroys the sandbox.

Case 4's first version, server grading of final projects in console mode with a pool of four, needs three of this case's layers: isolation (one JavaScript image in a microVM or user-space kernel, no network device, read-only), resource accounting (CPU and wall limits, memory, an output cap matching `MAX_CONSOLE_ENTRIES`, a process limit, killing from outside), and the append-only verdict record, so a certificate can always be explained. It does not need per-language queues, tenant fairness, reservations, autoscaling or snapshots.

For Hoist: we would build only the isolation, accounting and verdict-history layers for Case 4's first version, giving up warm pools, fair scheduling and autoscaling, because a background grader with one language, one tenant and a pool of four has no person waiting and nobody to be unfair to.

For the service: we chose microVMs restored from per-language snapshots, CPU-time limits with a wall-time backstop, weighted fair queues per language and class with booked contest capacity, and append-only versioned verdicts, giving up the density of containers and the simplicity of one queue, because strangers' code, contests faster than any autoscaler, and disputed verdicts all punish the cheaper choices.

## Key takeaways

- Isolation is a stack: process limits, system-call filters and control groups catch common abuse, and a microVM or user-space kernel is the boundary that holds when one fails.
- Judge time on CPU time with a wall-time backstop, cap memory, output, files and processes in the control group, and kill the whole group from outside.
- The slow tail sets the bill: the 10% of tests that hit the limit cost more than twice as much as the 90% that pass.
- Queue per language and class, share fairly between tenants, scale on oldest queued age, and book capacity for scheduled spikes that boot time cannot catch.
- Trustworthy verdicts are repeatable and append-only: versioned tests, images and checkers, a near-miss re-run, and re-judges reviewed before they count.

## Try it

Write a simulator, under 100 lines, of the contest from the estimates: 50,000 submissions arriving evenly over 600 seconds, each needing 10 CPU-seconds, plus a school tenant sending one submission every 2 seconds. Model the fleet as single-core slots and use simulated time. Run three cases: 200 slots with one first-in, first-out queue; 200 slots with weighted fair queuing at equal weight; and 980 slots with the contest on a reservation. For each, report each tenant's 95th percentile wait and the oldest queued age at 600 seconds. Then start from 200 slots with a queue-age autoscaler whose new slots take 3 minutes to arrive. Finish with one sentence: "we chose X, giving up Y, because Z".

## Senior signals

- They name which layer is the real boundary and which only catch the common case, and what each costs in start time, density and timing stability.
- They turn a spike into arithmetic, see when boot time makes autoscaling too slow, and propose booked capacity with its cost.
- They treat a verdict as a reproducible, versioned record, and plan the re-judge and its review before the first contest, not after the first dispute.

---

Next: [Case study: a continuous integration system](17-continuous-integration-system.md)
