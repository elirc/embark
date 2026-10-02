# Dependency management and upgrades

> **Reading time:** 14 minutes
> **Prerequisites:** [CI/CD and release discipline](02-ci-cd-and-release-discipline.md), [Designing for change](../02-design/01-designing-for-change.md)
> **Summary:** Decide carefully what to depend on, keep installs reproducible and safe, upgrade in small steps, and isolate the dependencies you might one day replace.

Every package you install is code you did not write but are now responsible for. It runs in your build, on your server, or in your users' browsers. It has its own bugs, its own release schedule and its own maintainers, who owe you nothing. None of that is a reason to avoid dependencies; writing your own editor or ORM would be a far bigger risk. It is a reason to choose them deliberately and manage them as an ongoing job rather than a one-time `npm install`.

This chapter uses Hoist's dependency list from SPEC.md as a case study, then covers versioning, lockfiles, security, upgrades, and wrapping the dependencies you might swap.

## Before you add a dependency

Run through these questions before the `npm install`. They take a few minutes and can save weeks.

| Question | What to look at |
|---|---|
| Do we need it at all? | Could the platform do it? Could you write and test it yourself in a day? |
| Is it maintained? | Recent releases, how issues and security reports are handled, more than one active maintainer |
| What does it cost to ship? | For browser code, the added bundle size after tree shaking; for server code, install size and startup cost |
| What is the licence? | Permissive licences (MIT, BSD, Apache 2.0) are simple; copyleft licences (GPL, AGPL) carry obligations your organization must review |
| What comes with it? | The transitive tree: `npm ls <name>` after a trial install, and `npm explain <name>` to see why something is present |
| Does it run code at install? | `preinstall`, `install` or `postinstall` scripts, and whether it compiles native code |
| Does it fit our stack? | TypeScript types included, ES module support, works in the runtime you need (browser, Node, worker) |

The "write it yourself in a day" test is useful in both directions. A helper to deep-compare two plain objects for the `value` check? You can write and test that in an afternoon and own it forever. Accessible dialog, tab and menu behavior with correct focus management and ARIA? That is far harder than it looks, which is exactly why Hoist uses Radix.

## Hoist's dependencies as a case study

SPEC.md fixes the stack. Here is how each choice holds up against the questions above, and what each one asks of you over time.

| Dependency | Why it earns its place | What to watch |
|---|---|---|
| Next.js, React | Routing, server rendering, static generation, API routes in one app | Large surface; major upgrades change behavior and need their migration guides |
| CodeMirror 6 | A real code editor with language packs, accessibility work and extensibility | Split into many `@codemirror/*` packages; keep them on compatible versions, because two copies of `@codemirror/state` in one bundle break extensions |
| acorn, acorn-walk, astring | Parse, walk and print JavaScript for structure checks, the loop guard and the tracer | Small and focused; the parser's `ecmaVersion` option decides which syntax learners can use |
| Zod | Runtime validation of content, API bodies and sandbox messages, with inferred types | Major versions have changed APIs; schemas are everywhere, so upgrades touch many files |
| Drizzle ORM | Typed queries and migrations over SQLite | Check its version line: under semver, a 0.x release may break in a minor bump |
| better-sqlite3 | Fast, synchronous SQLite access from Node | Native module (see below) |
| argon2 | argon2id password hashing, as the spec requires | Native module (see below) |
| idb-keyval | A tiny promise wrapper over IndexedDB for guest progress | Small enough that you could replace it if needed |
| MiniSearch | Client-side full-text search with an index built at build time | Index format may change between versions; rebuild it on upgrade |
| Radix UI | Accessible primitives for dialogs, tabs, tooltips, menus | Many small packages; upgrade them together |
| Zustand | Minimal state store for the workspace | Small API; low upgrade risk |
| Vitest, Testing Library | Unit and component tests | Dev-only, but coverage and config options change between majors |
| Playwright | End-to-end tests and the headless browser for content validation | The npm package and its browser builds are versioned together; upgrade both at once |
| @fontsource | Self-hosted fonts, so no runtime calls to third-party hosts | Supports the spec's privacy and offline goals; low risk |

### Native modules deserve extra care

better-sqlite3 and argon2 include C or C++ code compiled into a binary add-on for a specific operating system, CPU architecture and Node.js version. At install time, such packages usually try to download a prebuilt binary that matches your platform. If none exists (a brand-new Node.js major, an unusual architecture, a locked-down network), they fall back to compiling from source, which needs Python and a C++ toolchain: Visual Studio Build Tools on Windows, the Xcode Command Line Tools on macOS, and a compiler package such as `build-essential` on Linux.

This matters for Hoist in three places:

- **Onboarding.** The spec promises that `npm install && npm run dev` works on a fresh clone. On a supported platform with prebuilt binaries, it does. Document what to install if the fallback build is needed.
- **Node.js upgrades.** Check that prebuilt binaries exist for the new Node.js version before you upgrade the runtime.
- **Deployment.** Build the artifact on the same platform as the server, as described in [CI/CD and release discipline](02-ci-cd-and-release-discipline.md).

## Semver: what it promises and what it does not

Semantic versioning (semver) gives a version three numbers: `MAJOR.MINOR.PATCH`. A major bump signals breaking changes, a minor bump signals new features that should be backward compatible, and a patch bump signals backward-compatible fixes. Versions below `1.0.0` are a special case: anything may change at any time, and in practice a 0.x minor bump is often treated as a major.

The ranges in `package.json` build on this:

- `^2.4.1` (caret) accepts anything from `2.4.1` up to but not including `3.0.0`.
- `^0.4.1` accepts `0.4.x` only, because of the 0.x rule.
- `~2.4.1` (tilde) accepts `2.4.x` only.
- `2.4.1` with no prefix is an exact pin.

What semver does not promise:

- **That the maintainer judged correctly.** "Breaking" is a human decision. A patch that fixes a bug you depended on breaks you. The more users a package has, the more likely someone relies on any observable behavior.
- **That types are stable.** A minor release can tighten a TypeScript type and fail your `typecheck`.
- **Anything about transitive dependencies.** Your direct dependency's range for its own dependencies can pull in new code you never reviewed.

Treat semver as a useful signal about intent, not as a guarantee.

## Lockfiles, `npm ci` and overrides

`package.json` states ranges. `package-lock.json` records the exact version, download location and integrity hash of every package in the tree, direct and transitive. Commit it. Then:

- `npm ci` installs exactly what the lockfile says, removes any existing `node_modules` first, and fails if the lockfile and `package.json` disagree. Use it in CI, in deploy builds, and whenever you want "the same as everyone else".
- `npm install` resolves ranges and may update the lockfile. Use it when you mean to change dependencies, and review the lockfile diff as part of the change.

Sometimes a transitive dependency has a problem and the direct dependency that pulls it in has not released a fix. npm's `overrides` field forces a version anywhere in the tree:

```json
{
  "overrides": {
    "nested-parser": "2.4.1"
  }
}
```

An override is a temporary patch over someone else's decision. JSON has no comments, so record why it exists and when to remove it in `DECISIONS.md`, and check on it at every upgrade.

## Security: audits and the supply chain

### `npm audit`: signal and noise

`npm audit` compares your tree against a database of known vulnerabilities. It is worth running, but its output needs triage. For each finding, ask:

1. **Is the package shipped or dev-only?** `npm audit --omit=dev` shows only what reaches production. A regular-expression denial-of-service bug in a build-time tool is rarely urgent.
2. **Is the vulnerable code reachable?** If the flaw is in a function you never call, the risk is lower, though not zero.
3. **Does untrusted input reach it?** In Hoist, learner code and API request bodies are untrusted. A parsing flaw in something that touches them is serious.

Fix the real ones quickly, record why you are deferring the rest, and do not let a wall of low-risk warnings train the team to stop reading the report.

### Supply-chain risk

The npm ecosystem has seen several kinds of attack:

- **Install scripts.** Any package in the tree can run arbitrary code on your machine during install.
- **Typosquatting.** A malicious package with a name one character away from a popular one.
- **Maintainer compromise.** A real, trusted package publishes a malicious release after an account takeover.
- **Dependency confusion.** A public package with the same name as one of your private ones gets installed instead.

Mitigations that work together:

- Keep the dependency count low; each one is a door.
- Install with `npm ci` from a committed lockfile, which checks integrity hashes.
- Review new dependencies in code review like any other code: name spelling, publisher, download history, install scripts.
- Restrict install scripts to packages that need them. Hoist's two native modules do; most packages do not. Package managers differ in how they let you allow scripts per package, so pick one approach and document it.
- Run `npm audit signatures` to verify registry signatures and provenance where packages publish them.
- Avoid adopting a release in the first hours or days after it is published; many malicious releases are found and pulled quickly. Update bots can enforce a minimum release age.

[Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md) puts these in the wider context of Hoist's threat surface.

## Upgrading: small, often, one at a time

Dependencies left alone for a year become a project. Dependencies updated regularly stay a chore. The habits:

1. **Upgrade on a branch**, never directly on `main`.
2. **One major at a time.** If Next.js and Zod both have major releases, do two separate pull requests. When something breaks, you know which one did it.
3. **Read the changelog and the migration guide** before you change the version, not after the tests fail.
4. **Run the whole suite**, not just unit tests. For Hoist, `npm run validate:content` is an excellent regression test for parser and runner dependencies: it runs every reference solution in the real sandbox. An acorn upgrade that changes how a construct parses will show up there.
5. **Keep the lockfile diff reviewable.** Mention in the pull request which transitive packages moved and why.
6. **Batch patches, separate majors.** Grouping all patch updates for dev tools into one weekly pull request is fine. Majors get their own.

### Automation as a concept

Tools such as Renovate and Dependabot watch your dependencies and open pull requests when new versions appear. The concepts matter more than the tool:

- **Schedule** updates so they arrive in batches rather than as constant noise.
- **Group** related packages (all `@codemirror/*`, all Radix, Playwright with its browsers) so they move together.
- **Auto-merge** only low-risk updates, such as dev-only patches, and only when required checks pass.
- **Label and assign** so update pull requests have an owner rather than piling up.

Automation does not remove the need for judgment. It removes the need to remember.

### Pinning versus ranges

For an application like Hoist, the lockfile already pins everything, so ranges in `package.json` mainly decide what `npm install` and update bots will consider. Exact versions make intent explicit and make every change visible as a pull request. Ranges reduce churn. Either can work if the lockfile is committed and installs use `npm ci`.

For a library that other projects install, use ranges. Exact pins in a library force duplicate copies into your consumers' trees.

## Wrap what you might swap

Some dependencies are so central that wrapping them is pointless. You will not hide React or Next.js behind an interface. But where a dependency sits behind a narrow, well-defined job and replacing it is plausible, a thin wrapper of your own keeps the rest of the code ignorant of the choice.

Hoist has two good candidates:

- **The SQLite driver.** Drizzle already sits between application code and better-sqlite3, which keeps most code driver-agnostic. Keep it that way: create the database connection in one module under `lib/db/`, and do not import better-sqlite3 anywhere else. If a built-in or different driver becomes the better choice, the change touches one file. [Exercise 7: Write an ADR for the SQLite driver](../07-practice/07-adr-sqlite-driver.md) asks you to make and record that decision.
- **The password hashing library.** Native argon2 bindings are the obvious choice today, but WebAssembly and other implementations exist with different trade-offs in speed and installation. Put hashing behind a small interface.

*Illustrative sketch, not code from the repository.*

```ts
import argon2 from "argon2";

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(storedHash: string, password: string): Promise<boolean>;
}

export const argon2Hasher: PasswordHasher = {
  hash: (password) => argon2.hash(password, { type: argon2.argon2id }),
  verify: async (storedHash, password) => {
    try {
      return await argon2.verify(storedHash, password);
    } catch {
      return false;
    }
  },
};
```

The stored hash string records the algorithm and its parameters, so a future implementation can verify old hashes and rehash on the next successful login. Auth code depends on `PasswordHasher`, and tests can use a fast fake. The wider idea, putting seams where change is likely, is the subject of [Designing for change](../02-design/01-designing-for-change.md); recording the choice belongs in an ADR ([Writing design docs and ADRs](../02-design/06-design-docs-and-adrs.md)).

## Key takeaways

- Evaluate a dependency before adding it: need, maintenance, size, licence, transitive tree, install scripts, and whether you could write and own it yourself in a day.
- Native modules such as better-sqlite3 and argon2 tie your install and your build artifact to a platform and Node.js version, so check prebuilt binaries and build on a matching platform.
- Semver signals intent, not a guarantee; commit the lockfile, install with `npm ci`, and treat `overrides` as temporary patches with a recorded reason.
- Triage `npm audit` by reachability and untrusted input, and reduce supply-chain risk with fewer dependencies, reviewed additions, restricted install scripts and a delay before adopting fresh releases.
- Upgrade small and often, one major at a time, on a branch, with the changelog read and the whole suite run, and wrap the dependencies you might plausibly swap behind your own narrow interface.

## Try it

Take any project you work on and list its direct dependencies. For each, write one line: what it does for you, whether you could replace it in a day, and whether it runs install scripts or ships native code (check `npm ls` and the package's `package.json`). Pick the one with the narrowest job and the most plausible replacement, and sketch the interface you would wrap it in. Then do [Exercise 7: Write an ADR for the SQLite driver](../07-practice/07-adr-sqlite-driver.md), using the [Template: architecture decision record](../templates/adr.md).

## Senior signals

- Their pull requests that add a dependency include a short justification covering maintenance, size, licence and alternatives, and they sometimes close the pull request after writing the code themselves instead.
- They split upgrades into one major per pull request, link the migration guide in the description, and run content validation and end-to-end tests rather than relying on unit tests.
- They triage `npm audit` findings into "fix now", "defer with reason" and "not reachable", record the reasoning, and remove `overrides` once upstream fixes land.

---

Next: [Feature flags and gating](04-feature-flags-and-gating.md)
