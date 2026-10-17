# Containers and orchestration for app engineers

> **Reading time:** 23 minutes
> **Prerequisites:** [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md), [From one box to many](../08-system-design/02-from-one-box-to-many.md), [Secrets, keys and configuration](10-secrets-keys-and-configuration.md)
> **Summary:** What a container image and a running container really are, how to build small reproducible images, and what an orchestrator does with health checks, restarts, rollouts and state, using a containerised Hoist as the example.

You do not need to run a cluster to be a good application engineer. Someone else, or a managed service, can own the machines. But your process will run inside a container on one of them, and the platform will do things to it that you did not write: build it from a recipe, start it with settings you did not choose, send it signals, probe it, kill it, and start a copy somewhere else. If you know what those things are, you can write a process that behaves well under them. If you do not, you find out during an incident.

This chapter follows Hoist's Next.js server from source to a running container and through a rollout. Hoist has no Dockerfile and no cluster today; it runs as one Node.js process with a SQLite file on local disk. So **every container file in this chapter is an illustrative sketch**, while the facts it rests on (scripts, paths, variables, how Next.js shuts down) are checked against the repository.

## The problem containers solve

A program depends on more than its own code: a runtime version, system libraries, files in particular places, and an operating system that matches the binaries it loads. When any of these differ between your laptop, CI and the server, you get the bug that only happens "over there".

Hoist already pins some of this by hand:

- `.nvmrc` contains `24`, `package.json` says `"engines": { "node": ">=24" }`, and every job in `.github/workflows/ci.yml` reads the Node version from `.nvmrc`.
- `package-lock.json` pins every npm package, and CI installs with `npm ci`.
- The `ci` and `e2e` jobs run `npx playwright install --with-deps chromium`. The content validator runs every solution in headless Chromium, and `--with-deps` installs the operating system packages Chromium needs (fonts, graphics and networking libraries). npm cannot install those, and today they are installed again on every CI run.
- `better-sqlite3` and `argon2` are **native modules**: compiled machine code that Node loads at run time, shipped as prebuilt binaries per operating system, processor and C library. `node_modules/better-sqlite3/prebuilds` holds files such as `linux-x64.node` and `linuxmusl-x64.node`. [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md) warns that an artifact built on Windows fails on a Linux server for this reason.

A **container image** captures all of this at once: a file system holding the runtime, system libraries, your built application and its dependencies, plus metadata such as which command to run. A **container** is a running process started from an image, with its own view of the machine. Build the image once and the same bytes run on a laptop, in CI and in production.

| What varies between machines | How Hoist pins it today | What an image adds |
|---|---|---|
| Node.js version | `.nvmrc`, `engines` | The exact Node binary, down to the patch release |
| npm packages | `package-lock.json`, `npm ci` | The installed files, not just the list |
| System libraries (Chromium's dependencies, the C library) | Installed per CI run with `--with-deps` | Installed once, inside the image |
| Native module binary | Chosen at run time from prebuilds | Chosen once, for the image's platform, and tested there |
| Files the server reads at run time (`content/`, `drizzle/`) | Present because the server runs in the checkout | Must be copied in on purpose, or they are missing |

The last row is new work. In a checkout every file is simply there. In an image, only what you copy exists.

## Images, layers and containers

A container is not a small virtual machine. A **virtual machine** runs its own operating system kernel on emulated hardware. A container is an ordinary process on the host's kernel, which gives it a restricted view of the machine through two features.

**Namespaces.** A **namespace** gives a process its own copy of one kind of system resource. In a PID namespace (PID means process id), the container's first process sees itself as process 1 and cannot see the host's processes. In a network namespace it has its own interfaces and ports, so two containers can both listen on port 3000. In a mount namespace it has its own file system tree, rooted in the image. Others cover host names, users and communication between processes. Together they make the process believe it is alone on a small machine.

**Control groups.** A **control group** (cgroup) limits and measures what a group of processes may use: processor time, memory, disk and network traffic. If a container with a 1 GiB memory limit uses more, the kernel's out-of-memory killer ends it, and you see exit code 137. A processor limit does not kill; it **throttles**, pausing the process once it has used its share of the current period. Node runs your JavaScript on one main thread, so throttling shows up directly as slower responses. Do not assume what heap size Node chose inside a limited container; run `node -e "console.log(require('v8').getHeapStatistics().heap_size_limit)"` inside it and see.

Namespaces decide what a process can see; cgroups decide how much it can use. Neither is a strong security boundary alone, because every container shares the host kernel. Services that run strangers' code add more isolation, as [Case study: a code execution service](../09-system-design-case-studies/16-code-execution-service.md) shows. Hoist avoids the question by running learner code in the learner's browser.

### Layers and the build cache

An image is a stack of **layers**, each a set of file changes. In a Dockerfile (the recipe for a Docker image), each instruction that changes files (`RUN`, `COPY`, `ADD`) produces one layer; the others, such as `ENV` and `CMD`, only change metadata. When a container starts, the runtime stacks the layers into one file system view and adds a thin **writable layer** on top for anything the process writes.

Each layer is identified by a hash of its content, so a registry stores and sends each distinct layer only once. The builder also keeps a **build cache**: on a rebuild, it reuses a layer if its instruction, its inputs (for `COPY`, the copied files) and every layer before it are unchanged. Once one layer changes, every layer after it is rebuilt. So put what changes rarely (the base image, the dependency install) before what changes often (your source). The classic mistake is to copy the whole source tree and then run `npm ci`, so that every one-line change reinstalls every dependency.

A **`.dockerignore`** file lists paths the builder must not receive at all. Without one, `COPY . .` sends Hoist's `node_modules`, any `.next` output, the `data/` folder with its test databases, and any `.env` file into the build.

### Immutable images, disposable containers

An image never changes after it is built. A container's writable layer lives only as long as that container. An orchestrator replaces containers on every deploy, restart and machine failure, and each replacement throws away all local writes. That one fact drives most of this chapter.

### Tags and digests

| | Tag, for example `hoist:1.4.0` or `node:24-slim` | Digest, for example `hoist@sha256:4f1c…` |
|---|---|---|
| What it is | A name a person chose, pointing at an image | The hash of the image's content |
| Can it move? | Yes. Anyone who can push can point it at a new image | No. Different content gives a different digest |
| Good for | Humans, and following updates on purpose | Deploying, rolling back and auditing exactly what ran |
| Risk | Two machines pulling "the same" tag get different images | You must update it deliberately to get security fixes |

Deploy by digest. If a deploy says `hoist:latest`, nobody can say afterwards which code ran.

## Building a good image for Hoist

The build is more than `next build`. `package.json` runs four generators in `prebuild` (`scripts/build-content-index.ts`, `build-search-index.ts`, `build-sandbox.ts` and `build-sw.ts`), then `next build`, then `scripts/compile-hints.ts` in `postbuild`; [Build systems and bundling](08-build-systems-and-bundling.md) explains each. Those scripts run under `tsx`, a development dependency, so the build needs every dependency. The running server needs none of the build tools.

That calls for a **multi-stage build**: several `FROM` stages in one Dockerfile, where later stages copy chosen files out of earlier ones, and the final image holds only the last stage.

Next.js has an output mode for this. Its reference page, `node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/output.md`, says `output: 'standalone'` makes `next build` write `.next/standalone`: a minimal `server.js` plus only the `node_modules` files the traced server code needs. It does not include `public` or `.next/static`; you copy those yourself. Hoist's `next.config.ts` does not set `output` today, so the sketch assumes you add that line.

*Illustrative sketch: Hoist has no Dockerfile. It assumes `output: "standalone"` has been added to `next.config.ts`.*

```dockerfile
# syntax=docker/dockerfile:1
# Keep in step with .nvmrc. In production, pin the base by digest: node:24-slim@sha256:<digest>
ARG NODE_IMAGE=node:24-slim

# Stage 1: install every dependency. Cached until package.json or the lockfile changes.
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Stage 2: build. prebuild writes the content registry, search index, sandbox runtime and
# service worker; next build compiles; postbuild adds compile hints to the chunks.
FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Stage 3: the image that runs. No compiler, no tsx, no dev dependencies, no source.
FROM ${NODE_IMAGE} AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    HOIST_DB_PATH=/data/hoist.db
# Files stay owned by root: the server can read its code but not change it.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
# lib/db/client.ts reads migrations from <cwd>/drizzle at run time.
COPY --from=build /app/drizzle ./drizzle
RUN mkdir /data && chown node:node /data
USER node
EXPOSE 3000
CMD ["node", "server.js"]
```

*Illustrative sketch of the matching `.dockerignore`.*

```text
node_modules
.next
data
.git
.env
.env.*
coverage
playwright-report
test-results
.lighthouse
```

Each choice answers a question about this codebase.

**Why copy `drizzle/` by hand?** `lib/db/client.ts` sets `MIGRATIONS_DIR` to `path.join(process.cwd(), "drizzle")` and migrates on the first `getDb()` call. Output tracing follows imports and simple file reads, and may miss a folder read through a computed path. If it is missing, the first request that touches the database fails.

**What about `content/`?** `lib/content/loader.ts` reads lessons from `path.join(process.cwd(), "content")`, and `next.config.ts` already sets `outputFileTracingIncludes: { "/**/*": ["./content/**/*"] }`. After a build, list `.next/standalone/content` rather than trusting it.

**Will the native modules come along?** `next.config.ts` lists `better-sqlite3` and `argon2` in `serverExternalPackages`, so they load from `node_modules` at run time. Check that their `.node` files reached `.next/standalone/node_modules`; if not, the output guide shows how to add them with `outputFileTracingIncludes`. `DECISIONS.md` ("SQLite driver") records that `better-sqlite3`'s install script is denied in `package.json#allowScripts` because the prebuilt binary is used, so the build should not need a C++ compiler. Verify that on the slim base; if it fails, add the compiler to the `deps` stage only.

**Why set `HOSTNAME`?** The output guide says the standalone server reads `PORT` and `HOSTNAME` to choose where to listen. Container runtimes usually set `HOSTNAME` to the container's own name, so without `0.0.0.0` the server may listen on one address only, and a health check sent to `localhost` fails.

**Why a non-root user?** The official Node images include a user called `node`. If someone finds a way to run commands through your server, they act as that user: they cannot change the application files, which stay owned by root, and can write only to `/data`.

### Estimate: what a deploy uploads

Rough numbers measured in this repository on the Windows development machine: `node_modules` is about 835 MB. The production build from the full end-to-end run (`.next/e2e`) holds about 270 MB of server output (mostly the 910 prerendered pages), 5 MB of browser files and a 236 MB build cache. `content/` is 17 MB and `public/` under 1 MB. Linux sizes differ, so treat these as estimates. Assume a 100 Mbit/s upload to the image registry (an assumption; use your own) and a one-line code change.

| Dockerfile | Layers that change | Approximate upload | Time at 100 Mbit/s |
|---|---|---|---|
| Single stage: `COPY . .`, `npm ci`, `npm run build`, run in place | Source, all of `node_modules`, `.next` with its cache | 17 + 835 + 511 ≈ 1,360 MB | 1,360 × 8 ÷ 100 ≈ 109 s |
| Multi-stage sketch above | The standalone layer (server, content, traced `node_modules`), static, public | 270 + 17 + 25 + 5 + 1 ≈ 318 MB | 318 × 8 ÷ 100 ≈ 25 s |

The 25 MB is the sum of the `node_modules` files listed in the build's trace files (`*.nft.json` under `.next/e2e`), not 835. They are pushed on every deploy because one `COPY` makes one layer, and the sketch copies `.next/standalone` in one instruction. The base changes only when you change it, so the registry already has it, and the multi-stage image leaves out `.next/cache` and every development tool. For Hoist, choose multi-stage: under a quarter as much to push per deploy, and nothing in production that production does not run. The cost is the checks above, because a file the trace misses fails at run time, not build time. The smoke test in the CI section catches that.

## Configuration and secrets at runtime

**Build once, configure at start.** The same image digest should run in staging and production, with differences supplied as environment variables when the container starts. [Secrets, keys and configuration](10-secrets-keys-and-configuration.md) lists Hoist's variables and which are frozen at build time. Two matter for images. `NEXT_PUBLIC_` variables are inlined into browser code during `next build`, so `NEXT_PUBLIC_HOIST_DEV_HARNESS` must never be set while building a public image. And `lib/access/flags.ts` says static pages read `BILLING_ENABLED` at build time, so turning billing on means a new image, not a restart. Pass build-time inputs as named `--build-arg` values and record them with the image.

Secrets must never enter a layer. Three ways they do:

- **`ENV` or `ARG` with a secret value.** Both are kept in the image's metadata and history, readable by anyone who can pull it, with `docker history` or `docker inspect`.
- **Copy, use, delete.** A key copied in one instruction and deleted in a later one is still in the earlier layer.
- **A careless `COPY . .`.** Without a `.dockerignore`, local `.env` files go into the build.

If the build needs a secret, such as a token for a private package registry during `npm ci`, use BuildKit's secret mounts (`RUN --mount=type=secret`), which show a file to one instruction without writing it to a layer. Hoist has no secrets today; when its first one arrives, the orchestrator injects it at start.

## State: what is disposable and what is not

A container can be replaced at any moment, so list everything Hoist writes and decide where it belongs.

| State | Where it lives | After the container is replaced | Is that acceptable? |
|---|---|---|---|
| Accounts, sessions, progress, saved code | `HOIST_DB_PATH`, default `data/hoist.db`, plus `-wal` and `-shm` files beside it | Gone, unless on a volume | No. This must be on a persistent volume |
| Rate-limit buckets | `globalThis.__hoistRateLimiter` (`lib/auth/rate-limit.ts`) | Reset to full | Yes. The file's header comment says a restart forgets them |
| Content and index caches | Module variables such as `cached` in `lib/content/loader.ts` | Rebuilt from files in the image | Yes. They are derived from the build |
| Development outbox | `globalThis.__hoistOutbox` (`lib/mail/index.ts`) | Gone | Yes. It is a test harness only |
| Anything else written to disk | The container's writable layer | Gone | Only if it is truly temporary |

A **volume** is storage the runtime mounts into the container and that outlives it. The sketch expects one at `/data`.

Mount the folder, not the file. In WAL mode (write-ahead logging, explained in [Databases for application engineers](07-databases-for-application-engineers.md)), SQLite writes recent commits to `hoist.db-wal` beside the main file and copies them in later, at a checkpoint. Mount only `hoist.db` and the `-wal` file lands in the writable layer: committed transactions not yet checkpointed vanish with the container. Nothing fails at the time. `openDb` in `lib/db/client.ts` also creates the database folder if it is missing, so a mistyped mount path gives you a working server writing to a throwaway folder. Log the database path at start, so that mistake is visible.

The volume must be a local disk. WAL mode relies on memory shared between connections on one host, and SQLite's documentation warns against network file systems, whose locking it cannot trust. And because SQLite allows one writer and Hoist keeps one connection per process, exactly one Hoist process may use the file. In an orchestrator that means one replica, which constrains health checks and rollouts below. Backups do not change: use SQLite's online backup, as [Databases for application engineers](07-databases-for-application-engineers.md) describes, never a copy of the live files.

## Process behaviour inside a container

### PID 1

The command in `CMD` becomes process 1 in the container. Process 1 is special. The kernel does not apply a signal's default action to it unless it has installed a handler, so where most processes stop on `SIGTERM` by default, process 1 ignores it. Process 1 is also expected to collect exited child processes.

Next.js handles signals for you, provided Node is process 1. `node_modules/next/dist/server/lib/start-server.js` registers handlers for `SIGTERM` and `SIGINT` (unless `NEXT_MANUAL_SIG_HANDLE` is set), and the standalone `server.js` calls that same `startServer`. That is why the sketch uses the exec form, `CMD ["node", "server.js"]`. The shell form, `CMD node server.js`, runs through `/bin/sh -c`, so the shell may be process 1; if it does not pass the signal on, your graceful shutdown never runs and the container is killed when the grace period ends. `npm start` adds npm and a shell in between. Run `node` directly, and test it. If your process starts children, add a small init process (Docker's `--init` flag) to collect them.

### SIGTERM and graceful shutdown

To stop a container, a platform sends `SIGTERM`, waits a **grace period**, then sends `SIGKILL`, which cannot be caught. `docker stop` waits 10 seconds by default; Kubernetes waits 30 unless the pod sets `terminationGracePeriodSeconds`.

Here is what Hoist does with that time, read from `start-server.js`. On `SIGTERM` it calls `server.close()`, which stops accepting connections and waits for requests in progress. Then it closes the Next.js server, flushes traces, and exits with code 143 (128 plus 15, the number of `SIGTERM`). Next.js sets no deadline of its own; the platform's grace period is the deadline.

Hoist adds no shutdown code; `closeDb()` in `lib/db/client.ts` is used only by scripts and tests. Is exiting without closing the database safe? Yes. A SQLite transaction is either fully committed or not at all, and a partial write from a killed process is discarded the next time the file opens. better-sqlite3 runs each query synchronously, so no request can pause halfway through a transaction. There is one gap: a few of `applySync`'s writes run outside its transaction ([Databases for application engineers](07-databases-for-application-engineers.md) shows where), and a `SIGKILL` can land between them. `SIGTERM` cannot, because Node runs the signal handler only after the synchronous request code has returned. Closing would checkpoint the WAL and remove the `-wal` and `-shm` files: tidy, not required. What `SIGKILL` loses is the request: the browser sees a broken connection. For sync that is acceptable, because the queue in `lib/progress/sync.ts` retries and the server applies batches idempotently.

One timing problem is easy to miss. When an orchestrator stops a container, it tells the process and the load balancer at about the same time, separately. For a moment the balancer may still send new connections to a process that has stopped listening, and those fail. The usual fix is a pre-stop hook that sleeps a few seconds before the signal.

### Exit codes tell you what happened

| Exit code | Meaning | What to check |
|---|---|---|
| 0 | The process exited on its own | Should not happen for a server; something called `process.exit` |
| 1 | Unhandled error | Logs from just before the exit |
| 137 | Killed with `SIGKILL` | Did it overrun the grace period, or hit its memory limit? The orchestrator records which |
| 143 | Exited after `SIGTERM` | A normal stop; Next.js finished in-flight requests first |

### Logs go to standard output

Write logs to standard output and standard error and let the platform collect them. Log files fill the writable layer and vanish with it. [Observability for frontend engineers](06-observability.md) explains how to make the lines structured. One Hoist detail: with `HOIST_MAILER=console`, production logs every outgoing email, password-reset links included, to the console (`lib/mail/index.ts`). In a container the console is the log system, so anyone who can read logs could reset passwords. Never set it on a public deployment.

## Health checks

An orchestrator cannot see inside your process. It asks, usually with an HTTP request on a timer, and there are three different questions. Mixing them up causes outages.

| Probe | The question | What happens on failure | What Hoist's should test |
|---|---|---|---|
| **Liveness** | Is this process stuck in a way only a restart fixes? | The container is killed and restarted | Only that the server answers. No database |
| **Readiness** | Should this instance get traffic right now? | Traffic stops going to it; it is not restarted | The database opens, migrations have run, a trivial query works, content loaded |
| **Startup** | Has this instance finished starting? | The other probes wait; repeated failure restarts it | The same as readiness, with a long allowance |

Hoist has no health route today. [From one box to many](../08-system-design/02-from-one-box-to-many.md) sketches one that queries the database and reports "draining" after `SIGTERM`. Here is how the three probes should divide the work.

**Liveness must be shallow.** If liveness queries the database and the volume is slow for a minute, the orchestrator restarts a process that was fine, and the restart does not make the disk faster. A route that returns 200 without touching anything detects the one failure a restart cures: a main thread that has stopped responding.

**Readiness should prove the instance can do its job.** For Hoist: `getDb()` succeeds (file opened on the volume, migrations applied), `select 1` returns, and `getContentIndex()` in `lib/progress/server-index.ts` returns, which proves `content/` reached the image. With one replica, failed readiness removes all traffic, including requests that would have worked, so do not fail it for problems that leave most requests working, such as a filling disk. Alert on those through metrics.

**Startup should run the migrations.** `getDb()` migrates lazily. If nothing calls it before traffic arrives, the first learner's request pays for the migration, and a long one times out. Point the startup probe at the readiness route with a generous allowance. [Databases for application engineers](07-databases-for-application-engineers.md) explains why some SQLite schema changes rebuild a whole table, which on a large file takes minutes.

## What an orchestrator does

An **orchestrator** runs containers across a set of machines and keeps them in the state you asked for. You declare the desired state ("one copy of this image, with this volume"), and a **control loop** compares it with what is running, again and again, and acts on any difference. Kubernetes is the best known. This is not a Kubernetes tutorial: you need enough vocabulary to read a manifest and know what it will do to your process. [Infrastructure as code](../05-delivery/10-infrastructure-as-code.md) covers how such declarations are written and reviewed.

| Job | What it does | Kubernetes name | What it means for Hoist |
|---|---|---|---|
| Scheduling | Picks a machine with enough free processor and memory | The scheduler places **pods** | Resource requests must be honest |
| Restarts | Starts a new container when one exits or fails liveness | Restart policy, with growing delays between attempts | A crash on start becomes a restart loop; the failed attempts' logs are your evidence |
| Rollouts | Replaces old containers with new ones in a controlled order | A **deployment** and its update strategy | Must be "stop old, then start new" while SQLite is the database |
| Service discovery | Gives a stable name and address for a changing set of containers | A **service** | Traffic goes to whichever pod is ready |
| Configuration | Injects settings and secrets at start | Config maps and secrets | `HOIST_DB_PATH`, `HOIST_PUBLIC_URL`, later the first secret |
| Storage | Attaches durable volumes to the right container | Persistent volumes and claims | The `/data` volume must follow the one pod |

A **pod** is the smallest unit Kubernetes runs: one or more containers that share a network address and volumes and are scheduled together. A **deployment** declares how many identical pods should exist and how to replace them when the image changes. A **service** is a stable name and address that routes to whichever matching pods pass readiness.

*Illustrative sketch: Hoist has no Kubernetes manifests, and the routes `/api/ready` and `/api/live` do not exist today.*

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: hoist
spec:
  replicas: 1                       # SQLite: one writer, one process
  strategy:
    type: Recreate                  # stop the old pod before the new one starts
  selector:
    matchLabels: { app: hoist }
  template:
    metadata:
      labels: { app: hoist }
    spec:
      terminationGracePeriodSeconds: 90
      securityContext:
        runAsNonRoot: true
        runAsUser: 1000             # numeric: runAsNonRoot cannot check the name "node"
        fsGroup: 1000               # lets the "node" user write to the volume
      containers:
        - name: web
          image: registry.example.com/hoist@sha256:<digest>
          ports: [{ containerPort: 3000 }]
          env:
            - { name: HOIST_DB_PATH, value: /data/hoist.db }
            - { name: HOIST_PUBLIC_URL, value: "https://hoist.example.com" }
            - { name: HOSTNAME, value: "0.0.0.0" }   # in case the runtime replaces the image's value
          volumeMounts:
            - { name: data, mountPath: /data }
            - { name: tmp, mountPath: /tmp }
          securityContext:
            readOnlyRootFilesystem: true
            allowPrivilegeEscalation: false
            capabilities: { drop: ["ALL"] }
          startupProbe:
            httpGet: { path: /api/ready, port: 3000 }
            periodSeconds: 5
            failureThreshold: 60    # up to 5 minutes for a long migration
          readinessProbe:
            httpGet: { path: /api/ready, port: 3000 }
            periodSeconds: 10
          livenessProbe:
            httpGet: { path: /api/live, port: 3000 }
            periodSeconds: 20
            failureThreshold: 3
          lifecycle:
            preStop:
              exec: { command: ["sleep", "5"] }   # let the balancer stop sending first
          resources:
            requests: { cpu: 500m, memory: 512Mi }
            limits: { memory: 1Gi }
      volumes:
        - name: data
          persistentVolumeClaim: { claimName: hoist-data }
        - name: tmp
          emptyDir: {}
```

The numbers are starting points. The 90-second grace period comes from [From one box to many](../08-system-design/02-from-one-box-to-many.md), where an 8 MiB sync upload on a 1 Mbit/s link takes about 67 seconds; 90 lets it finish, at the cost of a stop that can take 90 seconds. With the default 30, that upload is cut off and retried. Either is defensible because sync is idempotent; write down which you chose.

## Rolling updates and SQLite

A **rolling update** replaces pods a few at a time, starting new ones before old ones stop, so the service never goes fully down. It is Kubernetes' default strategy, and with one replica the defaults work out to "start one new pod, then stop the old one". Behind a shared database server that is exactly right. For Hoist today it is wrong: for a short time, two versions of the code would write one SQLite file.

If both pods land on the same machine, both can open the volume, and four things go wrong:

1. **Migrations race.** Each process migrates on its first `getDb()`. [From one box to many](../08-system-design/02-from-one-box-to-many.md) traces Drizzle's migrator: both can decide the same migration is pending, and the second fails repeating it.
2. **Old code meets the new schema.** The old pod keeps serving after the new one migrates, which is safe only under the expand and contract discipline in [Zero-downtime migrations and progressive rollouts](../05-delivery/07-zero-downtime-migrations-and-progressive-rollouts.md).
3. **One-process assumptions break.** `applySync` in `lib/progress/server.ts` reads before it opens its write transaction. Across two processes, two syncs for one learner can both read old rows and the later write can drop the earlier one's changes; [Databases for application engineers](07-databases-for-application-engineers.md) shows the sequence.
4. **Writers queue.** SQLite allows one writer at a time, so two processes wait on each other's lock, and a long wait surfaces as an error.

If the pods land on different machines, the new pod cannot attach a single-machine volume, so the rollout stalls. Safer, but still a failed deploy.

| Strategy | Downtime | Correctness with SQLite | Work needed |
|---|---|---|---|
| Rolling update | None | Wrong: the four problems above | None, which is the trap |
| Recreate, one replica | A gap while the old pod drains and the new one starts | Correct: one process at a time | Readiness and startup probes; migrations stay expand-only |
| Rolling update on Postgres | None | Correct, once migrations are a separate release step | The move described in [From one box to many](../08-system-design/02-from-one-box-to-many.md) |

Make "one pod at a time" survive a mistaken edit to the strategy. Newer Kubernetes versions offer a volume access mode, `ReadWriteOncePod`, that lets only one pod use a volume. The older `ReadWriteOnce` means one machine, which still allows two pods on it.

### Estimate: what a learner notices during a Recreate deploy

The gap is drain time plus start-up time. Typical Hoist requests finish well within a second; assume 1 second, plus the 5-second pre-stop pause. Assume the new container starts, migrates and passes its startup probe in 10 seconds (an assumption; the Try it measures yours). The gap is about 1 + 5 + 10 = 16 seconds.

Pages already loaded keep working, because lessons run in the browser and progress is written to IndexedDB first. The sync request fails, and `flush` in `lib/progress/sync.ts` retries with a delay that doubles from 1 second up to `MAX_BACKOFF_MS`, 60 seconds. Retries come about 1, 3, 7, 15 and 31 seconds after the first failure (1, then 1 + 2, then 1 + 2 + 4, and so on), so with a 16-second gap the retry at about 31 seconds succeeds. A learner signing up or logging in during the gap sees an error and tries again.

For Hoist today, choose Recreate with one replica, a `ReadWriteOncePod` volume, and deploys at quiet hours. The gap is short, the client is built to retry through it, and the alternative is bugs that silently lose progress. Move to Postgres and rolling updates when the availability target can no longer absorb the gap, which [From one box to many](../08-system-design/02-from-one-box-to-many.md) names as the likely trigger.

## Containers in development and CI

**Development.** The Next.js deploying guide (`node_modules/next/dist/docs/01-app/01-getting-started/17-deploying.md`) recommends running `npm run dev` directly rather than in Docker on Mac and Windows, for performance. Use containers in development to run a dependency you do not want to install, such as a local Postgres, and to reproduce a production problem in the production image.

**CI as it is.** Two jobs in `.github/workflows/ci.yml` install Chromium and its libraries on every run. A CI image with Chromium inside would save that time, but its browser must match the `@playwright/test` version, so every Playwright upgrade means an image rebuild. For Hoist, installing per run stays simpler for now.

**CI with an image.** If Hoist ships as an image, CI should build it once, test that exact image, push it and deploy its digest, as [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md) says for any artifact. There is a catch. The full end-to-end suite needs a build made with `NEXT_PUBLIC_HOIST_DEV_HARNESS=1` (`PROGRESS.md`, "Full end-to-end run and performance check"), which must never be in a public build. So the full suite cannot test the image you ship. Run a short smoke suite against the real image instead: start it with a fresh volume, wait for readiness, load `/`, open a lesson, sign up and sync. That also catches a file the output trace missed.

## Image security

| Measure | Protects against | Cost for Hoist |
|---|---|---|
| Rebuild on base image updates | Known flaws in system packages and the Node binary | A rebuild and a deploy, even with no code change |
| Pin the base by digest, updated by a bot | Unreviewed changes arriving through a moving tag | A pull request for every update |
| Scan images for known vulnerabilities | Shipping a package with a published advisory | Triage time; many findings are in code you never run |
| Small runtime image (multi-stage, slim or minimal base) | Fewer packages to be vulnerable; fewer tools for an attacker | Harder to debug: a minimal base may have no shell |
| Non-root user | A compromised process changing code or the system | `/data` must be writable by that user |
| Read-only root file system | Attackers or bugs writing files into the image | Every writable path must be a declared volume |
| No secrets in layers | Anyone with pull access reading keys | Secrets come from the orchestrator at start |

**Update by rebuilding.** You never patch a running container; a base image fix reaches you only when you rebuild on it and deploy. A digest pin makes builds reproducible but stops fixes until someone updates it. Get both with a dependency bot that opens a pull request when the base changes, as [Dependency management and upgrades](../05-delivery/03-dependency-management.md) describes for npm packages.

**Scan, then triage.** A scanner matches the packages present against published advisories; it cannot tell what is reachable. `DECISIONS.md` shows the judgment: `npm audit` reports four moderate advisories in `esbuild` inside `drizzle-kit`, accepted because drizzle-kit is a development-only tool. A multi-stage image makes that concrete: drizzle-kit is not in the runtime image at all, so its scan will not list it.

**Make the file system read-only.** Then the process can write only to mounted volumes: for Hoist, `/data` and a temporary folder. Find other writable paths by running with a read-only root and watching what fails. A bug that writes to the wrong place then fails loudly instead of losing data at the next restart.

## Further reading

- *Kubernetes: Up and Running*, by Brendan Burns, Joe Beda and Kelsey Hightower.
- *Borg, Omega, and Kubernetes*, by Brendan Burns, Brian Grant, David Oppenheimer, Eric Brewer and John Wilkes.
- *How to self-host your Next.js application* and the `output` configuration reference, in the Next.js documentation by Vercel (a copy ships in `node_modules/next/dist/docs/`).
- *Write-Ahead Logging*, in the SQLite documentation, by the SQLite developers.

## Key takeaways

- An image captures the runtime, system libraries, native binaries and built application as immutable layers; a container is a process with its own view of the machine, and everything it writes outside a volume dies with it.
- Build in stages: install and build with every tool, then copy only what runs into a small final stage under a non-root user. For Hoist, check that `drizzle/`, `content/` and the native binaries reached the image.
- Configure at start, not at build, except for values Next.js freezes at build time; keep secrets out of every layer, including metadata and deleted files.
- Hoist's SQLite file needs a persistent local volume mounted as a folder and exactly one process, so one replica with a stop-then-start (Recreate) rollout until it moves to Postgres.
- Run Node as process 1 with the exec form so Next.js receives `SIGTERM` and drains requests; keep liveness shallow, make readiness prove the database and content, and let the startup probe run migrations.

## Try it

Work in a scratch folder outside the repository: clone your Hoist checkout there so nothing reaches the real tree, and add `output: "standalone"` to the copy's `next.config.ts`. Write a Dockerfile and `.dockerignore` from the sketches, build, and note the size from `docker image ls`. Run it with `--name hoist -v hoist-data:/data -p 3000:3000 -e HOIST_PUBLIC_URL=http://localhost:3000`. Sign up in the browser and copy the `hoist_session` cookie. Send a 7 MB file of junk slowly to the sync route: `curl --limit-rate 100k -H "Origin: http://localhost:3000" -H "Content-Type: application/json" -b "hoist_session=<value>" --data-binary @junk.json http://localhost:3000/api/progress/sync`. While it uploads, time `docker stop hoist`. Record what curl printed, the exit code from `docker inspect -f '{{.State.ExitCode}}' hoist`, and the files in the volume. Start the container again, check you can still log in, and run `PRAGMA integrity_check` through `better-sqlite3` with `docker exec`. Repeat with `docker stop -t 120`. Write a paragraph per run on what the user and the database each saw. Stretch: change `CMD` to `["sh", "-c", "node server.js; echo stopped"]`, rebuild, and explain why `docker stop` now takes the full grace period. Allow about an hour, not counting the stretch; the first image build takes several minutes of it.

## Senior signals

- They can say, for each piece of state their service writes, whether it survives a container replacement and whether it needs to, and they put that list in the design doc before the first deploy.
- They read the platform's shutdown sequence and their framework's signal handling, then test a stop during a real request, instead of assuming "it shuts down gracefully".
- They choose rollout strategy, replica count and probes from the storage design (Recreate for single-writer SQLite) and write down the trigger that would change the choice.

---

Next: [Git mastery](../05-delivery/01-git-mastery.md)
