# Linting, formatting and types as a team contract

> **Reading time:** 12 minutes
> **Prerequisites:** [TypeScript at scale](../01-foundations/05-typescript-at-scale.md), [Code review](05-code-review.md)
> **Summary:** Let tools settle formatting, catch real bugs and enforce project invariants automatically, so people spend review time on design and correctness instead of style.

## Why tools, not opinions

Every team has rules, written or not. Two-space indentation. No `any`. Components do not import runner internals. The sandbox iframe never gets `allow-same-origin`. Unwritten rules get enforced by whoever happens to review, inconsistently, and at the worst possible time: after the code is written.

Formatters, linters and the type checker turn those rules into a contract that a machine checks on every change. The contract is between modules (this function accepts this shape), between people (content authors and engineers agree on what a lesson file contains), and between the team and its future self. When the machine enforces the boring rules, review time goes to the questions only people can answer, which is the point of [code review](05-code-review.md).

## Formatting is not a discussion

Formatting debates have no right answer and unlimited cost. Settle them once by picking a formatter and accepting its output. Hoist's stack in `SPEC.md` uses Prettier.

- **Format on save** in every editor, so nobody ever formats by hand.
- **Check formatting in CI** with `prettier --check`, so unformatted code cannot merge.
- **Keep configuration minimal.** A few options at most. Every option is a future debate.
- **Format the whole repository in one dedicated commit** when you adopt the tool or change its version, and list that commit in a `.git-blame-ignore-revs` file so `git blame` skips it.

Once this is in place, a formatting comment in review is always a sign that the tooling is not set up on someone's machine, never a sign that the code needs discussion.

```sh
npx prettier --check .
npx prettier --write .
```

## Linting is for bugs, not taste

A linter reads your code and reports patterns. Many lint rules are about style, and with a formatter in place most of those are noise. The rules worth enabling catch real mistakes. Good examples for a TypeScript and React codebase:

| Rule | What it catches | Hoist example |
|---|---|---|
| `@typescript-eslint/no-floating-promises` | A promise whose rejection nobody handles | `codeStore.save(files)` without `await`; a failed save disappears silently |
| `@typescript-eslint/no-misused-promises` | Passing an async function where a sync callback is expected | An async `onClick` whose errors never reach an error boundary |
| `@typescript-eslint/switch-exhaustiveness-check` | A `switch` over a union that misses a case | A new message type in the sandbox protocol that the host never handles |
| `eqeqeq` | `==` and `!=` with their coercion rules | `box == "1"` quietly true; Hoist's own lessons teach strict equality throughout |
| `react-hooks/exhaustive-deps` | Effects and callbacks that read stale values | A debounced preview effect that keeps running the old files |
| `jsx-a11y` rules | Missing labels, click handlers on non-interactive elements, bad ARIA | A hint toggle built from a `div` with `onClick` and no role or keyboard support |

The first three need type information, which typescript-eslint provides by reading your `tsconfig`. Type-aware linting is slower, but these rules catch bugs the type checker alone does not report.

## Custom rules for project invariants

Generic rules catch generic bugs. Your project also has invariants: rules that are true only here and that a newcomer cannot guess. Encode the important ones as lint rules, so the tool teaches newcomers at the moment they break the rule. ESLint's built-in `no-restricted-imports` and `no-restricted-syntax` rules cover a surprising amount without writing a plugin. Here is a flat config sketch for three Hoist invariants:

*Illustrative sketch, not code from the repository.*

```js
// eslint.config.js
import tseslint from "typescript-eslint";

const noSameOrigin = "The sandbox must never get allow-same-origin. See the sandbox threat model.";

export default [
  ...tseslint.configs.recommendedTypeChecked,
  { languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } } },
  { rules: {
      eqeqeq: ["error", "always"],
      "@typescript-eslint/no-floating-promises": "error",
      "no-restricted-syntax": ["error",
        { selector: "Literal[value=/allow-same-origin/]", message: noSameOrigin },
        { selector: "TemplateElement[value.raw=/allow-same-origin/]", message: noSameOrigin },
      ],
  } },
  { files: ["components/**/*.{ts,tsx}", "app/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", { patterns: [{
      group: ["@/lib/runner/*"], message: "Import from @/lib/runner only; its internals are private.",
    }] }] } },
  { files: ["lib/**/*.ts"], rules: { "@typescript-eslint/no-explicit-any": "error" } },
];
```

What each one protects:

- **No runner internals from UI code.** Components and routes may only use the runner's public entry point. That keeps the worker host, linker and loop guard free to change, and it keeps the runner's security-sensitive pieces behind one reviewed surface.
- **No `allow-same-origin` string anywhere.** A sandboxed iframe with both `allow-scripts` and `allow-same-origin` can remove its own sandbox, so the whole containment model depends on this one attribute never appearing. A lint rule cannot prove the sandbox is safe; the attack-style tests described in [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md) do that. But the rule stops the most likely accident before it reaches review.
- **No `any` in `lib/`.** The core libraries are the contract other code depends on. `any` there spreads silently to every caller. UI code can be a little looser where a third-party type is awkward; `unknown` plus a schema is almost always the better answer.

When a rule is wrong for one line, disable it for that line only, with a reason. The ESLint comments plugin (`@eslint-community/eslint-plugin-eslint-comments`) has a `require-description` rule that rejects disables without one, and ESLint's `reportUnusedDisableDirectives` option flags disables that no longer suppress anything. A sandbox security test that has to mention the forbidden attribute in order to assert its absence is a fair exception, as long as the comment says so.

## Types as contracts

Types are the most precise contract you have between modules and between people. Three Hoist examples show the range.

**Content authors and engineers.** The spec defines lesson, project, step, task and check types as Zod schemas in `lib/content/schemas.ts`, with TypeScript types inferred from them. That gives one source of truth with two uses: the content validator rejects a malformed lesson with a clear path to the bad field, and engineers get types that can never drift from what the validator accepts.

*Illustrative sketch, not code from the repository.*

```ts
import { z } from "zod";
import { CheckSchema } from "./checks";

export const TaskSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  checks: z.array(CheckSchema).min(1),
  hints: z.tuple([z.string(), z.string(), z.string()]),
});

export type Task = z.infer<typeof TaskSchema>;
```

If someone adds a field to the schema, every place that constructs a `Task` gets a type error until it is handled. If someone writes the type by hand next to the schema, the two will drift; that is worth a review comment every time.

**Host and sandbox.** The `postMessage` protocol is typed and versioned, and every message is validated. The type tells the host's code what it may do with a message; the runtime schema makes sure the message actually has that shape, because the sandbox runs learner code and its messages are untrusted. Types alone are a promise; types plus runtime validation at a trust boundary are a guarantee. [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md) covers the versioning rules.

**Client and server.** Every API body is validated with Zod and errors are typed JSON. Sharing the schema between the route handler and the client means a field renamed on one side fails to compile on the other.

[TypeScript at scale](../01-foundations/05-typescript-at-scale.md) goes deeper on strictness flags, discriminated unions and keeping type-check times reasonable.

## Strictness ratchets

You rarely get to turn on a strict rule in a clean codebase. More often a rule would report hundreds of existing violations. Turning it on as a warning is the usual mistake: warnings are ignored, then multiply, then the rule is removed. Use a ratchet instead. A ratchet is a mechanism that allows the current level of violations but never more.

1. **Record a baseline.** List the existing violations per file. Recent ESLint versions have built-in support for bulk suppressions that does this; on older setups, a small script that counts violations per file and stores the counts works too.
2. **Make the rule an error** for everything not in the baseline. New code must comply.
3. **Shrink the baseline** as files are touched. Fail CI if a file's count goes up; update the baseline automatically when it goes down.
4. **Delete the baseline** when it is empty.

The same idea works for TypeScript flags. Hoist starts in strict mode, but flags such as `noUncheckedIndexedAccess` or `exactOptionalPropertyTypes` are not part of `strict`. You can enable one in a separate config for `lib/` first, where the payoff is highest, then widen it.

## The cost of noise

Every false positive costs more than the time to read it. It teaches people that the tool is sometimes wrong, so they stop reading it carefully, and then the true positive gets ignored too. A rule that fires constantly on correct code is worse than no rule.

Practical consequences:

- Use two levels only: error or off. A warning is a rule nobody has decided about.
- Remove rules that mostly produce disables. Count the disable comments for each rule now and then; a rule with many disables is telling you something.
- Keep messages specific. "Import from @/lib/runner only; its internals are private" teaches. A rule ID with no message makes people search.

## Pre-commit hooks versus CI

Both have a place, and they do different jobs.

| | Pre-commit hook | CI |
|---|---|---|
| Purpose | Fast feedback on the files you changed | The authoritative check on the merged result |
| Speed budget | A few seconds | Minutes are acceptable |
| Good fits | Format staged files, lint staged files | Full lint with types, type check, unit tests, content validator, e2e |
| Can be skipped | Yes, with `--no-verify` | No |

Keep hooks fast or people will skip them, and never rely on a hook for anything that matters, because hooks are optional on every machine. CI is the contract. [CI/CD and release discipline](../05-delivery/02-ci-cd-and-release-discipline.md) covers how Hoist's pipeline orders `lint`, `typecheck`, `test`, `validate:content` and `test:e2e`.

## Editor configuration

Shared editor settings remove a class of "works on my machine" differences.

- An `.editorconfig` file sets indentation, final newline and line endings for every editor.
- Line endings deserve attention on teams with Windows machines. Prettier defaults to LF; pair that with a `.gitattributes` rule so Git does not convert files to CRLF on checkout, or every file will appear changed.
- A shared editor settings file can turn on format on save and the ESLint integration, and a recommended extensions list helps new joiners get set up in minutes.

## Proposing a new rule

Adding a rule changes how everyone works, so treat it as a small proposal, not a quiet config edit.

1. **State the problem with evidence.** Link the bugs, incidents or review threads the rule would have prevented. "We shipped two unawaited saves last quarter" is a reason; "I prefer it" is not.
2. **Run it on the codebase** and report the number of violations and how many are real bugs versus noise.
3. **Propose the rollout:** autofix, baseline ratchet, or fix everything in one pull request.
4. **Choose error or off.** Not warning.
5. **Name an owner** who will handle questions and review the rule after a few weeks.

A short message in the team channel or a one-page proposal is usually enough. If the rule is controversial, the ideas in [Influence without authority](../06-people/02-influence-without-authority.md) apply.

## Key takeaways

- Formatting is settled by a tool on save and checked in CI; it should never appear in review.
- Enable lint rules that catch real bugs, such as floating promises, exhaustive deps, strict equality and accessibility, and drop rules that only enforce taste.
- Encode project invariants such as runner boundaries, no `allow-same-origin` and no `any` in `lib/` as lint rules with teaching messages.
- Zod schemas with inferred types make one contract for content authors, engineers, the sandbox protocol and the API.
- Introduce strictness through baselines and ratchets, keep only error or off, and treat noise as a real cost.

## Try it

Pick one invariant in a codebase you work on that currently lives only in people's heads, such as "UI code never imports from the database layer". Write it as an ESLint rule using `no-restricted-imports` or `no-restricted-syntax`, with a message that tells the reader what to do instead. Run it, count violations, and decide between fixing them all or adding a baseline. Then write a five-line proposal following the steps above and share it with your team. For a related exercise on enforcing a team contract in CI, see [Exercise 6: Enforce a performance budget in CI](../07-practice/06-performance-budget-in-ci.md).

## Senior signals

- They turn repeated review comments into lint rules or types with clear messages, so the same comment never needs writing twice.
- They introduce strict rules with a baseline and a ratchet instead of a wall of warnings, and they remove rules that mainly produce disable comments.
- They put runtime schema validation at every trust boundary and derive types from those schemas, and they flag hand-written duplicates in review.

---

Next: [Debugging production issues](07-debugging-production-issues.md)
