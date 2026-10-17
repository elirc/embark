# Infrastructure as code for app teams

> **Reading time:** 18 minutes
> **Prerequisites:** [CI/CD and release discipline](02-ci-cd-and-release-discipline.md), [Secrets, keys and configuration](../04-systems/10-secrets-keys-and-configuration.md), [Containers and orchestration basics](../04-systems/11-containers-and-orchestration-basics.md)
> **Summary:** Describe servers, DNS, storage, backups and pipelines in reviewed, versioned files, apply changes only after reading the plan, and keep environments alike enough that staging tells you something.

**Infrastructure** is everything your code needs in order to run that is not your code: the machine, the disk, the network address, the domain name, the certificate, the proxy in front, the backup job. **Infrastructure as code** (IaC) means describing that infrastructure in text files that live in version control, are reviewed like code, and are applied by a tool rather than typed in by a person.

App engineers already have good habits for code. Every change is a commit with an author and a reason. Every change is reviewed. Every change can be reverted, and every checkout produces the same program. Infrastructure changed by hand has none of this. Someone logs in to a server, edits a file, restarts a service, and the only record is in their memory. When that server dies, or when you need a second copy for testing, you have to rebuild it from guesses. That is archaeology, not engineering.

The argument of this chapter is simple. The parts of a system that fail worst, and are hardest to recover, are often the parts nobody wrote down: the disk holding the database, the DNS record, the proxy rule. Describing them as code brings review, history and repeatability to exactly those parts.

This chapter does not cover building container images or running a cluster; [Containers and orchestration basics](../04-systems/11-containers-and-orchestration-basics.md) does that. It does not cover the pipeline that tests and ships the app, which is in [CI/CD and release discipline](02-ci-cd-and-release-discipline.md), or how to grow past one machine, which is in [From one box to many](../08-system-design/02-from-one-box-to-many.md).

## The cost of hand-made servers

A **snowflake server** is a machine that was set up by hand, changed by hand over months, and is now unique. Nobody can say exactly what is on it. Nobody can build another one that behaves the same way. Like a snowflake, no two are alike, and you cannot make a copy.

Snowflakes cost you in three ways.

**Lost knowledge.** The person who configured the proxy left, or forgot, or did it at 2 a.m. during an incident and never wrote it down. The configuration still works, but nobody knows why each line is there. The next person is afraid to touch it, so it never improves.

**Unreviewable changes.** A change typed into a live server takes effect the moment the person presses Enter. Nobody else sees it first. If it is wrong, users find out before the team does. Compare this with a pull request, where a second person reads the change, asks questions, and CI checks it before it reaches anyone.

**No reliable copy.** When you need a staging environment, a disaster-recovery machine or a fresh server after a hardware failure, you have to reproduce the snowflake. You read old chat logs, shell history and the README, and you still miss something. The miss shows up later as a bug that "only happens in production".

Hoist shows why this matters even for a small system. It is one Next.js app with a SQLite file (`SPEC.md`, section 4, "Tech stack and architecture"). That sounds too small to need any of this. But that one file holds every learner's account, progress and saved code. The one process holds the rate limiter's buckets in memory (`lib/auth/rate-limit.ts`). And the rules that keep it safe, such as the proxy that must overwrite `X-Forwarded-For`, live today only in prose. A small system with one copy of everything has no spare. That is when a reliable way to rebuild matters most.

## Declarative and imperative

There are two ways to tell a tool what infrastructure you want.

**Imperative** means giving the steps: create a server, attach a disk, open port 443, add a DNS record. A shell script that does this is imperative. It works the first time. Run it again and it may create a second server, or fail because the disk already exists. To be safe to rerun, every step must first check whether its work is already done.

**Declarative** means describing the end result: there is one server of this size, with this disk attached, and this DNS record points at it. The tool compares that description with what exists and works out the steps itself. The description is called the **desired state**. Running the tool twice with the same description changes nothing the second time. That property, where applying the same thing again has no further effect, is called **idempotence**.

| | Imperative script | Declarative description |
|---|---|---|
| What you write | Steps, in order | The end result |
| Running it twice | May duplicate or fail unless every step checks first | No change the second time |
| Reviewing a change | Read the new steps and imagine their effect | Read the difference between old and new descriptions, then the tool's plan |
| Removing something | Write a new "delete" step | Delete it from the description |
| Good fit | One-off tasks, data migrations, work with a natural order | Long-lived resources such as servers, disks and records |

Most IaC tools for hosted resources are declarative, and this chapter assumes one. Imperative scripts still have a place. Hoist's schema migrations in `drizzle/` are an ordered list of changes, and order matters there.

### Plan and apply

A declarative tool works in two steps.

The **plan** step reads your description, asks the hosting provider what actually exists, and prints the difference as a list of actions: create this, change that, destroy the other. Nothing changes yet.

The **apply** step carries out exactly that plan.

The gap between the two is where review happens. You read the plan, a teammate reads the plan, and only then does anyone apply it. This is the most important habit in this chapter. The description tells you what someone intended. The plan tells you what will actually happen.

### State files

To compute a plan, the tool needs to know which real resource matches which entry in your description. Most tools keep that mapping in a **state file**: a record of every resource the tool manages, its identifier at the provider, and its last known settings. The state file is the tool's memory.

That makes the state file precious. Lose it and the tool no longer knows it owns your server; the next plan may try to create a second one. Let two people apply at once with separate copies, and each overwrites the other's record. Teams usually keep state in shared remote storage with a lock, so only one apply runs at a time, and with versioning, so a bad write can be undone.

### Drift

**Drift** is any difference between the desired state in your files and what really exists. It happens when someone changes infrastructure outside the tool: a setting changed in a web console during an incident, a firewall port opened "for a minute", a disk resized by hand. The next plan shows that change as something to undo, which surprises everyone. Drift is the snowflake problem coming back, and a later section covers how to catch it.

## What Hoist already keeps as code

Before writing new files, look at what is already described as code. Hoist has more than you might expect. Each row below was checked against the repository.

| What | Where | What the file guarantees |
|---|---|---|
| The CI pipeline | `.github/workflows/ci.yml` | Three jobs (`ci`, `build`, `e2e`) on every push to `main` and every pull request; Node from `.nvmrc`; read-only repository permissions; a newer push cancels the run in progress |
| The database schema | `drizzle/` and `drizzle.config.ts` | Three ordered migrations (`0000_init.sql`, `0001_progress_sync.sql`, `0002_code_deletions.sql`) with a journal and snapshots in `drizzle/meta/`; `lib/db/client.ts` applies pending ones on first use |
| Response headers | `next.config.ts` | Content-Security-Policy, `X-Frame-Options`, `Permissions-Policy` and others on every response; `Strict-Transport-Security` only in production; `Cache-Control: no-cache, must-revalidate` on `/sw.js` |
| Test infrastructure | `playwright.config.ts` | Which server the end-to-end suite starts (`npm run dev`), which database it uses (`data/e2e.db` unless `HOIST_DB_PATH` says otherwise), two retries and no `.only` in CI |
| Build steps | `package.json` scripts | `prebuild` regenerates the content index, search index, sandbox bundle and service worker; `postbuild` compiles hints; `engines` requires Node 24 or later |
| Product configuration | `config/pricing.json` | Plan name, price, interval and refund terms, validated by a Zod schema when `lib/billing/config.ts` is imported, so a typo fails `npm test` |

Each of these already brings the habits this chapter argues for. Look at `ci.yml`. The Node version is not typed into the workflow; each job reads `node-version-file: .nvmrc`, which says `24`, so CI and every laptop use the same version. Change it and the change goes through review like any other. The `e2e` job sets `HOIST_DB_PATH: data/ci.db` and runs `npm run clean:data` with `if: always()`, so test accounts never leak into another run. A whole test environment is described in a few dozen lines.

The schema is the same story. `drizzle.config.ts` names the dialect (`sqlite`), the schema source (`lib/db/schema.ts`) and the output folder (`./drizzle`). Every schema change is a numbered SQL file with a snapshot beside it. A fresh database at any path reaches exactly the same shape, because `openDb()` in `lib/db/client.ts` applies the same migrations in the same order. That is desired state for the schema, even though the tool is a migration runner rather than an IaC tool.

`next.config.ts` deserves a closer look, because it shows where code stops. Its `headers()` function sends `Strict-Transport-Security` with `max-age=63072000` (two years) in production. That header tells browsers to use only HTTPS for this site. But the certificate that makes HTTPS work is not in the repository. Neither is the proxy that handles TLS, nor the DNS record that points the domain at the server. The app makes a promise about HTTPS in code, while the thing that keeps the promise is configured by hand. If the certificate lapses, browsers that have seen the header will refuse to load the site at all, and give the learner no way to click past the warning.

## What is not yet code

Here is everything Hoist needs in production that no file in the repository describes. The sources are the README's environment variables table, the gaps table in `SECURITY.md`, and the "Request checks" entry under milestone 6 in `DECISIONS.md`.

| Piece | What it must do | Where the rule lives today |
|---|---|---|
| The server | Run Node 24 and `npm run start`; exactly one instance, because rate-limit buckets live in one process | `.nvmrc`; `DECISIONS.md` ("N instances allow N times the rate") |
| The volume | Hold the SQLite file at `HOIST_DB_PATH` on a disk that outlives the server | `lib/db/client.ts`, README |
| DNS | Point the public domain at the proxy | Nowhere |
| TLS | Keep a valid certificate, since HSTS is sent in production | `next.config.ts` sends the header; the certificate is nowhere |
| The proxy | Pass the real client address in `X-Forwarded-For`, through exactly as many proxies as `HOIST_TRUST_PROXY` declares | `DECISIONS.md`, README, `SECURITY.md` gaps table; `lib/auth/request.ts` |
| Environment | Set `HOIST_PUBLIC_URL`; never set `HOIST_DEV_HARNESS` or `NEXT_PUBLIC_HOIST_DEV_HARNESS` | README environment variables table |
| Backups | Run SQLite's online backup on a schedule and keep copies off the server | [CI/CD and release discipline](02-ci-cd-and-release-discipline.md) gives the command; nothing runs it |

The proxy row is the sharpest. `DECISIONS.md` says a deployment "must sit behind a proxy that overwrites these headers, otherwise clients choose their own bucket". `clientIp()` in `lib/auth/request.ts` reads the client address for the per-IP rate-limit bucket from `X-Forwarded-For`, but in production only when `HOIST_TRUST_PROXY` says how many trusted proxies sit in front; it then counts that many entries from the right. So the proxy setup and one environment variable must agree. If someone later adds a second proxy, or removes the only one, without changing the variable, nothing fails. The per-IP bucket quietly reads the wrong address: either one the client typed, or the proxy's own address, which puts every learner in one shared bucket. Nobody is told. A rule that only lives in a document is a rule the next hosting change can break silently.

### An illustrative sketch

Here is what a declarative description of the missing pieces could look like.

*Illustrative sketch. The format is made up and belongs to no real tool. Kinds such as `server`, `volume` and `dns_record` are generic placeholders, not resource names from any provider. Sizes, names and times are examples.*

```yaml
# production.hoist.yaml  (illustrative, tool-neutral)
variables:
  domain: learn.example.org          # placeholder domain
  node_version: from_file(".nvmrc")  # "24" today

resources:
  db_volume:
    kind: volume
    size_gb: 20
    protect_from_delete: true        # the only copy of every account
    snapshot_before_change: true

  app_server:
    kind: server
    instances: 1                     # rate limiter is per process (DECISIONS.md, milestone 6)
    runtime: node ${node_version}
    mounts:
      - volume: db_volume
        path: /srv/hoist/data
    env:
      NODE_ENV: production
      HOIST_DB_PATH: /srv/hoist/data/hoist.db
      HOIST_PUBLIC_URL: https://${domain}
      HOIST_TRUST_PROXY: "1"           # exactly one proxy in front (lib/auth/request.ts)
      # HOIST_DEV_HARNESS and NEXT_PUBLIC_HOIST_DEV_HARNESS must never appear here
    start: npm run start

  proxy:
    kind: reverse_proxy
    listens: [443]
    upstream: app_server:3000
    tls_certificate: auto_renew(${domain})
    set_headers:
      X-Forwarded-For: client_address   # overwrite, never append

  site_record:
    kind: dns_record
    name: ${domain}
    type: A
    points_to: proxy.public_address
    ttl_seconds: 300

  nightly_backup:
    kind: scheduled_job
    schedule: "daily 03:00 UTC"
    runs_on: app_server
    command: sqlite3 /srv/hoist/data/hoist.db ".backup '/tmp/hoist-backup.db'"
    then: copy_to(offsite_storage, keep_daily: 14, keep_weekly: 8)
```

Read it as a reviewer would. The `instances: 1` line carries a comment that points at the decision behind it, so the next person who wants two instances for availability finds the reason in the diff. The proxy rule says "overwrite" in one line, and the hop count it must agree with sits a few lines above it, so a policy check can test both. The volume is marked as protected. And the backup uses SQLite's `.backup` command, which [CI/CD and release discipline](02-ci-cd-and-release-discipline.md) explains is safe while the app runs. Copying the file is not, because `lib/db/client.ts` turns on write-ahead logging, and in that mode recent changes sit in a separate `-wal` file.

The backup settings have a cost you can estimate. Suppose `hoist.db` is 500 MB. That is an assumption for the arithmetic; nothing in the repository measures production size. Keeping 14 daily and 8 weekly copies means 14 + 8 = 22 copies, and 22 × 0.5 GB = 11 GB of storage. If the file grows to 5 GB, the same policy needs 22 × 5 = 110 GB. Writing the policy as two numbers in a file makes that growth something a reviewer can see and question, rather than a surprise on a bill.

## Modules and environments

An **environment** is one complete, running copy of the system: development on a laptop, staging for final checks, production for learners. A **module** is a reusable piece of infrastructure description with inputs, the way a function is a reusable piece of code with parameters. You write the server, volume, proxy and backup once as a module, then create each environment by calling it with different inputs.

The goal is **environment parity**: environments that differ only where they must. A staging environment with a different Node version, a different proxy and no backups will pass checks that production then fails. Staging only tells you something if it is built the same way.

Hoist already has several environments, and you can see their differences in code and in the README:

| Environment | Server | Database | Notable differences |
|---|---|---|---|
| Laptop | `npm run dev` | `data/hoist.db` | Development CSP adds `'unsafe-eval'` and `ws:` (`next.config.ts`) |
| CI end-to-end | `next dev`, started by `playwright.config.ts` | `data/ci.db` | Billing override cookie works; the database is thrown away after the run |
| Production-build test | `npm run start` with `HOIST_DIST_DIR=.next/e2e` | `data/e2e.db` | `HOIST_DEV_HARNESS=1` turns on the test pages and mail outbox |
| Production | Not yet described | `HOIST_DB_PATH` on a volume | Must never have the harness flags |

The CI row hides a parity gap. The `build` job compiles a production build, but the `e2e` job runs the suite against `next dev`. [Operating what you ship](08-operating-what-you-ship.md) records that six billing tests pass under `next dev` and fail against a production build by design, because production ignores the override cookie. That difference is known and written down. But it means no pipeline run ever serves the production build to a browser. A staging environment built from the same module as production, with smoke tests after each apply, would close that gap.

### Keeping differences small and visible

Three practices keep environments alike.

**One module, one short variables file per environment.** Put every difference between environments in a small file of variables, such as `staging.vars` and `production.vars`. A reviewer can then put the two files side by side and see every difference in one screen. If a difference is hidden inside the module behind an "if production" branch, nobody sees it.

**Make each difference earn its place.** A smaller disk in staging is fine; that saves money and changes nothing you are testing. A different proxy in staging is not fine, because the proxy rule is exactly what you want staging to test. Ask of each difference: if this were the only cause of a production bug, would we accept that?

**Name dangerous variables loudly.** Hoist's harness flags are a good example. `HOIST_DEV_HARNESS=1` serves `/api/dev/outbox`, which hands out password-reset links. It is correct in the production-build test environment and a serious hole in production. In a variables file, that flag belongs only in the test environment's file, with a comment, and a policy check (described below) should refuse it anywhere else.

## Reviewing infrastructure changes

Reviewing an infrastructure change is different from reviewing application code. The diff of the description tells you what someone meant. The plan tells you what the tool will do. Always read both, and trust the plan. The general habits from [Code review](../03-quality/05-code-review.md) still apply; this section adds the ones specific to infrastructure.

### Read the plan, not just the diff

A plan typically lists each resource with a symbol for its action. Here is what one might show for a change that only meant to move the volume to a faster disk type.

*Illustrative sketch of plan output. Real tools format this differently.*

```text
Plan: 1 to add, 1 to change, 1 to destroy

  ~ app_server   update in place   (mount target changes)
  - db_volume    destroy           (disk_type cannot be changed in place)
  + db_volume    create
```

The diff was one line: `disk_type: standard` became `disk_type: fast`. The plan says the tool will destroy the old volume and create a new, empty one. That is every learner's account gone.

### Spot destroy-and-recreate

Many settings cannot be changed on a running resource. Changing them forces **replacement**: the tool destroys the old resource and creates a new one. For a stateless server that may be fine. For a volume, a database or a DNS zone it can be a disaster. When you read a plan, look first for any resource that is both destroyed and created. Then ask what lives inside it that the new one will not have.

### Blast radius

**Blast radius** is how much breaks if a change goes wrong. A change to one DNS record affects one name. A change to a shared module affects every environment that uses it. A change to where the state file is stored affects every resource. Before you approve, ask three questions: what is the worst case, how many users does it reach, and can we undo it?

Some practical limits keep the blast radius small:

- Apply to staging first, from the same module, and wait for smoke tests to pass before production.
- Keep stateful resources (volumes, databases, backup storage) in a separate description from stateless ones, so a routine server change cannot touch them in the same plan.
- Prefer several small applies over one large one, for the same reasons you prefer small pull requests; see [Trunk-based development, merge queues and monorepos](09-trunk-based-development-and-monorepos.md).

### Protect stateful resources

Most tools let you mark a resource so that any plan that would destroy it fails. Use that on anything holding data you cannot rebuild. For Hoist, that means the volume with `hoist.db` and the off-site backup storage. Pair it with a snapshot before any change to the volume, so even an allowed change has a way back. The sketch above does both with `protect_from_delete` and `snapshot_before_change`.

Protection also sends a signal to reviewers. A diff that removes that flag should get a careful review and a clear reason in the pull request description.

## Secrets and IaC

IaC files are committed, so they must never contain secrets. Reference a secret by name and let the tool fetch it from a secret store at apply time. [Secrets, keys and configuration](../04-systems/10-secrets-keys-and-configuration.md) covers where secrets live and how to rotate them.

The trap is the state file. To compute plans, many tools store every attribute of every resource, and that can include a database password, a generated API key or the private key for a certificate, in plain text. So:

- Treat the state file as a secret. Store it encrypted, limit who can read it, and never commit it.
- Prefer resources that reference a secret by name over resources that generate one and keep it in state.
- When you rotate a secret, check whether the old value is still in older versions of the state file, and expire those versions too.

Hoist today has almost no runtime secrets. Passwords are hashed with argon2id, and session ids and reset tokens are stored as SHA-256 hashes (`DECISIONS.md`, milestone 6). The first real secret will arrive with a mail provider or a billing provider (`lib/billing/provider.ts`). That is the moment to decide where IaC fetches secrets from, before anyone pastes one into a variables file.

## Drift detection and importing existing resources

### Detecting drift

Run a plan on a schedule, for example every night, against every environment, without applying it. If the plan is not empty, something changed outside the tool. Send the result to the team as a ticket, not a page. Drift is rarely an emergency, but it should never sit unnoticed for weeks.

When you find drift, decide which side is right. If someone fixed a real problem by hand during an incident, copy the fix into the description and open a pull request, so the next apply keeps it. If the change was a mistake, apply the description to undo it. Either way, the description and reality agree again, and the fix now has a reviewer and a history. This ties into [Incident response and postmortems](05-incident-response-and-postmortems.md): a manual change during an incident is fine, but "copy the change into IaC" belongs in the postmortem's actions.

### Importing what already exists

Most teams adopt IaC after the infrastructure exists. You do not have to rebuild it. Most tools can **import** an existing resource: you write the description, tell the tool which real resource it matches, and the tool records the link in its state without changing anything.

The safe order:

1. Write the description for one resource, as close to reality as you can.
2. Import it.
3. Run a plan. The goal is an empty plan. Any line in it is a place where your description and reality disagree.
4. Change the description, not the resource, until the plan is empty.
5. Commit, and move to the next resource.

Start with the resources that are hardest to rebuild by hand and least likely to change: DNS and the volume. Leave the server for last. It is the easiest to replace once everything around it is described.

## Policy as code

**Policy as code** means writing rules about infrastructure as automated checks that run on every plan, instead of as sentences in a document. A policy check reads the plan and fails the build if a rule is broken, the way a linter fails on a forbidden pattern.

Hoist's documents already contain several rules that would make good policies:

| Rule in prose today | Source | Policy check |
|---|---|---|
| Never set the harness flags publicly | README; `DECISIONS.md`, milestone 6 | Fail if any production resource sets `HOIST_DEV_HARNESS` or `NEXT_PUBLIC_HOIST_DEV_HARNESS` |
| Set `HOIST_PUBLIC_URL` in production | README; `DECISIONS.md`, milestone 6 | Fail if production lacks it, or it does not start with `https://` |
| The proxy must overwrite `X-Forwarded-For` | `DECISIONS.md`, milestone 6 | Fail if the proxy's header rule is anything other than overwrite, or if `HOIST_TRUST_PROXY` differs from the number of proxies in the description |
| One instance while the limiter is in memory | `DECISIONS.md`, milestone 6 | Fail if `instances` is greater than 1 |
| Never lose the database | [Operating what you ship](08-operating-what-you-ship.md) | Fail if the database volume is not protected, or if any plan destroys it |

*Illustrative sketch of one rule. The plan shape is invented for this example; real policy tools have their own languages and data formats.*

```ts
// policy/no-dev-harness.ts (illustrative sketch)
type PlannedResource = { name: string; environment: string; env?: Record<string, string> };

const FORBIDDEN = ["HOIST_DEV_HARNESS", "NEXT_PUBLIC_HOIST_DEV_HARNESS"];

export function check(resources: PlannedResource[]): string[] {
  return resources
    .filter((r) => r.environment === "production")
    .flatMap((r) =>
      FORBIDDEN.filter((key) => r.env && key in r.env).map(
        (key) => `${r.name}: ${key} must never be set in production (README, environment variables)`,
      ),
    );
}
```

Notice that the error message names the source of the rule. Someone who hits it learns why, not only what. A policy is only as good as the rule behind it, so keep the list short and tied to real harm. A hundred style rules nobody understands will be switched off within a month.

## Testing infrastructure code

You can test infrastructure code at several levels, from cheapest to most realistic.

**Static checks and plans in CI.** On every pull request that touches infrastructure files, run the tool's format and validate commands, run the policy checks, and produce a plan against staging and production. Post the plan on the pull request so the reviewer reads it next to the diff. This catches syntax errors, broken references, policy breaks and surprise replacements before anything is applied. It is the same idea as Hoist's `ci` job, which runs lint, typecheck, unit tests and content validation (`npm run ci`) before anything slower.

**Short-lived environments.** Create a complete environment from the module, run checks against it, and destroy it, all inside one pipeline run. Hoist's CI already does a small version of this for the database: the `e2e` job creates `data/ci.db`, runs the suite, and `npm run clean:data` removes it whatever the outcome. Doing the same for a whole server proves the module can build an environment from nothing, which is exactly what you need on the day production is lost. It costs money and minutes, so many teams run it nightly or before a release rather than on every pull request.

**Smoke tests after apply.** A **smoke test** is a short check that the most important things work at all. After every apply, point a few checks at the environment. Hoist already has the parts. `playwright.config.ts` does not start a server when `PLAYWRIGHT_BASE_URL` is set, and the README says `HOIST_E2E_PRODUCTION` makes `security-headers.spec.ts` assert the production header values, including HSTS. A smoke run after apply could load the home page, confirm the production headers, sign up a test account, and confirm that the rate limiter sees the real client address rather than one the client made up. That last check tests the proxy rule directly.

| Test level | What it catches | Rough cost | When to run |
|---|---|---|---|
| Format, validate, policy | Typos, broken references, rule breaks | Seconds | Every pull request |
| Plan against each environment | Surprise destroys, unexpected changes, drift | About a minute | Every pull request, and nightly for drift |
| Short-lived environment | A module that cannot build from nothing | Minutes, plus hosting cost | Nightly or before a release |
| Smoke tests after apply | Wrong headers, missing proxy rule, app not starting | A minute or two | After every apply |

## Ownership, and when IaC is not worth it

### App team and platform team

In larger organisations a **platform team** builds shared infrastructure, such as networks, clusters, state storage and policy checks, and offers it to app teams as modules. The app team then owns the description of its own service: server size, environment variables, volume and DNS name. The split works when the boundary is clear:

- The platform team owns the modules, the policies and the pipeline that applies them. It promises that a module behaves as documented.
- The app team owns the inputs and every decision that depends on the app. Only the Hoist team can know that `instances` must stay at 1 until the rate limiter has a shared store, or that `HOIST_PUBLIC_URL` must be set.
- Both review changes that cross the boundary. A platform change to a proxy module should get a review from every team whose app depends on a header rule.

In a team of Hoist's size there is no platform team. The app engineers are the platform team. That makes it more important, not less, that the infrastructure lives in files, because there is nobody else who will remember it.

### When it is not worth it

IaC has costs: a tool to learn, a state file to protect, plans to read. It is not always worth paying them.

- **A short experiment.** A prototype you will delete on Friday does not need a module. Write down what you created so you can delete all of it.
- **A fully managed host whose settings are already a file.** If your host reads one configuration file from the repository and manages everything else, that file already is your IaC. Do not wrap it in a second layer.
- **A one-time setting with nothing stateful behind it.** A domain verification record you will add once and never change may be cheaper to record in a runbook than to import.

The test is not the size of the system. It is the cost of losing it. Hoist is one server, but that server holds every learner's account. If rebuilding it would take a day of archaeology and put data at risk, a few hundred lines of description and a nightly plan are cheap insurance. For Hoist I would start small: describe the volume, DNS and backup job first, add the policy checks from the table above, and leave the server for the second pass.

## Further reading

- *Infrastructure as Code* by Kief Morris
- *Site Reliability Engineering*, edited by Betsy Beyer, Chris Jones, Jennifer Petoff and Niall Richard Murphy
- *Continuous Delivery* by Jez Humble and David Farley

## Key takeaways

- Infrastructure changed by hand has no history, no review and no reliable copy; describing it in versioned files brings app engineering habits to the parts that fail worst.
- Declarative tools compare desired state with reality and print a plan; read the plan, not only the diff, and look first for any resource that will be destroyed and recreated.
- Hoist already keeps its pipeline, schema, headers, test setup, build steps and pricing as code; its server, volume, DNS, TLS, backups and proxy rule are still prose, and losing the proxy rule would go unnoticed.
- Keep environments alike by building them from one module with a short variables file each, so every difference fits on one screen and staging tests what production runs.
- Protect stateful resources from deletion, treat state files as secrets, run plans nightly to catch drift, and turn rules from documents into policy checks that name their source.

## Try it

In a scratch file outside the repository, write a declarative description of Hoist's production environment in any format you like, including the made-up one above. Use only facts you can cite: the Node version from `.nvmrc`, the database volume at `HOIST_DB_PATH` (`lib/db/client.ts`), `HOIST_PUBLIC_URL` and the harness rules from the README's environment variables table, the proxy rule and the single-instance limit from the "Request checks" entry in `DECISIONS.md`, the `HOIST_TRUST_PROXY` hop count read by `lib/auth/request.ts`, and a backup job using the command in [CI/CD and release discipline](02-ci-cd-and-release-discipline.md). Put a comment beside every value naming the file it came from. Then, below the description, list every manual step it would replace (for example "log in and edit the proxy configuration" or "copy the database before a migration"), and mark which of those steps would fail silently if someone forgot them. Finish with one policy rule, in plain words, that would have caught the worst silent failure on your list. Allow about 45 minutes.

## Senior signals

- They read the plan before every apply, look first for destroy-and-recreate on anything stateful, and protect the database volume and backup storage so that no plan can delete them by accident.
- They turn rules that live only in documents, such as "the proxy must overwrite `X-Forwarded-For`" or "never set the harness flag publicly", into policy checks or smoke tests whose error messages give the reason.
- They keep every difference between staging and production in one short, reviewed variables file, and they can explain why each difference is acceptable.

---

Next: [Communicating technical ideas](../06-people/01-communicating-technical-ideas.md)
