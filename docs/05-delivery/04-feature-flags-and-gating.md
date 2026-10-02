# Feature flags and gating

> **Reading time:** 14 minutes
> **Prerequisites:** [CI/CD and release discipline](02-ci-cd-and-release-discipline.md), [Writing testable code](../03-quality/03-writing-testable-code.md)
> **Summary:** Tell the different kinds of flag apart, design an entitlement gate that is decided in one place and enforced on the server, and keep flags from rotting.

A feature flag is a value, read at runtime or startup, that changes what the software does without changing its code. That one definition covers several very different tools. Some flags live for a week and exist so you can merge unfinished work. Some live forever and decide who may see paid content. Treating them as the same thing is how teams end up with security checks that only run in the browser, or with a "temporary" flag still in the code years later.

This chapter sorts flags into kinds, then walks through Hoist's access gate in detail: where the decision lives, where it must be enforced, how to test every combination, and how to keep the codebase clean as flags come and go.

## Four kinds of flag

| Kind | Purpose | Lifetime | Who changes it | Example |
|---|---|---|---|---|
| Release flag | Hide unfinished work so it can merge to `main` early | Days to weeks, then deleted | The team building the feature | A half-built event loop view in the visualizer, hidden until milestone 7 is done |
| Experiment flag | Show variants to different users and compare outcomes | Until the experiment concludes | Product and engineering together | Two wordings of the mini tutorial's first task |
| Ops kill switch | Turn off a risky or expensive behavior quickly during trouble | Long-lived, rarely flipped | Whoever is on call | Disable signed-in sync if it is corrupting data, so progress stays local |
| Permission or entitlement gate | Decide who may use what | Permanent, part of the product | Business rules, through code and data | Pro content behind a plan |

The kinds differ in ways that matter for design:

- **Release and experiment flags are temporary.** Their code should be easy to delete. Nobody should depend on them for safety.
- **Kill switches must be fast to flip.** If changing one needs a rebuild and deploy, it is not much of a switch.
- **Entitlement gates are security-relevant.** They decide whether someone gets something they have not paid for. They must be enforced where the user cannot tamper with them.

## Hoist's gate is an entitlement gate with a global switch

SPEC.md section 5.17 describes three pieces:

1. Every lesson, project and challenge has `access: "free" | "pro"`.
2. A `plan` field on the user decides entitlement.
3. `BILLING_ENABLED`, false by default, is a global switch. When false, all content is open and Pro badges are hidden. When true, Pro items show a badge and a lock screen pointing to `/pricing`.

It is tempting to call `BILLING_ENABLED` a release flag, because it starts off and might be turned on "when billing launches". That framing is wrong, and acting on it causes bugs.

- **It is not temporary.** Even after billing launches, a self-hosted copy of Hoist may want everything open. The switch is a permanent configuration option, documented in the README as the spec requires ("how to enable billing later").
- **The rule it switches is an entitlement rule.** With the switch on, `access` and `plan` together decide what a person may see. That is a permission check, and it needs server-side enforcement and thorough tests.
- **Deleting it is not the cleanup step.** For a release flag, the final step is "remove the flag and the old path". For this switch, there is no old path to remove.

So the right mental model is: an entitlement gate (item access plus user plan) with a global override that opens everything. Design and test it like a permission system.

## One function decides

If the rule lives in many places (a component here, a route handler there, a query somewhere else) the copies will drift. One will forget that guests have no plan; another will forget the global switch. Put the decision in a single pure function and call it from every place that needs an answer.

*Illustrative sketch, not code from the repository.*

```ts
export type Access = "free" | "pro";
export type Plan = "free" | "pro";

export interface Viewer {
  plan: Plan;
}

export interface GateConfig {
  billingEnabled: boolean;
}

export type AccessDecision =
  | { allowed: true }
  | { allowed: false; reason: "requires-pro" };

export function canAccess(
  viewer: Viewer | null, // null means guest
  item: { access: Access },
  config: GateConfig,
): AccessDecision {
  if (!config.billingEnabled) return { allowed: true };
  if (item.access === "free") return { allowed: true };
  if (viewer?.plan === "pro") return { allowed: true };
  return { allowed: false, reason: "requires-pro" };
}
```

A few deliberate choices here:

- **It is pure.** Viewer, item and config come in as arguments. It does not read environment variables or the database. That makes it trivial to test and safe to call on server and client.
- **It returns a reason, not just a boolean.** The lock screen can say why, and a future reason (such as "requires account") can be added without changing every caller's logic.
- **It denies by default.** The last line is a denial. Only explicit conditions grant access. If someone adds a third plan value later and forgets this function, the new plan gets no Pro access rather than accidental access.
- **The `plan` values are a decision.** The spec says entitlement reads a `plan` field but does not list its values. Choosing `"free" | "pro"` is exactly the kind of gap the spec asks you to fill simply and record in `DECISIONS.md`.

## Enforce on the server, not just in the browser

Showing a lock screen in the browser is a user experience. It is not security. If the server sends a Pro lesson's prose, exercises and reference solutions to the browser and a component then hides them, anyone can read them in the network panel or the page's serialized data. Enforcement has to happen before the content leaves the server.

In Hoist that means `canAccess` is called in at least these places:

- **Server components and route handlers that load content.** The lesson player, project workspace and challenge solver check access before loading MDX bodies, starter files, solutions and hidden tests. If denied, they render the lock screen without the content.
- **API routes that accept writes for an item.** `PUT /api/code/[scope]/[id]` and `POST /api/progress/sync` should reject completions and saved code for items the user cannot access, with a typed JSON error. Otherwise a crafted request could earn XP and certificates for locked content.
- **Static generation.** Pages generated at build time cannot know who is viewing. Pro content must not be baked into public static output when billing is on. Watch one subtle case: the spec asks for project overview pages to be statically generated with a preview "rendered live from the solution files". For a Pro project, that ships the solution to every visitor. Either accept that overview previews are public and say so, or render the preview from something other than the full solution. Make the choice consciously and record it.

The client still calls `canAccess` too, for badges and to avoid a flash of content before a lock screen. Calling the same function on both sides keeps them consistent; only the server's call is trusted. [Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md) develops this principle further.

## Extension points that are "off" by implementation

Hoist has three places where the spec asks for a capability to exist but do nothing yet:

- **`BillingProvider`**, whose default implementation tells the user that billing is not configured when they press the checkout button on `/pricing`.
- **`AssistantProvider`**, a no-op default in the hint panel, the off-by-default extension point for a future AI tutor.
- **`Mailer`**, which in development logs the password reset link to the server console.

None of these needs a flag. Each is an interface with a harmless default implementation, sometimes called the null object pattern. Calling code always calls the interface; it never asks "is the assistant enabled?". Turning the feature on later means supplying a different implementation at one wiring point, not adding `if` statements across the UI. This is cleaner than a flag because there is no second code path to keep in sync. [Designing for change](../02-design/01-designing-for-change.md) covers seams like these.

## The seed script

With billing off, nobody needs a Pro plan. With billing on and no checkout, nobody can get one. The spec's seed script, which grants Pro to a named user, closes that gap for development, manual testing and demos. Treat it as an operational tool: it should refuse to run without an explicit target user, print what it changed, and be safe to run twice. It is also the easiest way to reproduce a "Pro user cannot open a Pro lesson" bug report locally.

## Testing the whole matrix

Three inputs, each with a few values, give a small and complete matrix: the switch (off or on), the item (free or Pro) and the viewer (guest, free user or Pro user). That is twelve cases, few enough to list every one.

| Billing | Item | Guest | Free user | Pro user |
|---|---|---|---|---|
| Off | Free | Allowed | Allowed | Allowed |
| Off | Pro | Allowed | Allowed | Allowed |
| On | Free | Allowed | Allowed | Allowed |
| On | Pro | Denied | Denied | Allowed |

A table-driven unit test turns that table directly into code:

*Illustrative sketch, not code from the repository.*

```ts
import { describe, expect, it } from "vitest";
import { canAccess, type Access, type Viewer } from "./can-access";

const free: Viewer = { plan: "free" };
const pro: Viewer = { plan: "pro" };

type Row = [billing: boolean, access: Access, who: string, viewer: Viewer | null, allowed: boolean];

const rows: Row[] = [
  [false, "free", "guest", null, true],
  [false, "free", "free user", free, true],
  [false, "free", "pro user", pro, true],
  [false, "pro", "guest", null, true],
  [false, "pro", "free user", free, true],
  [false, "pro", "pro user", pro, true],
  [true, "free", "guest", null, true],
  [true, "free", "free user", free, true],
  [true, "free", "pro user", pro, true],
  [true, "pro", "guest", null, false],
  [true, "pro", "free user", free, false],
  [true, "pro", "pro user", pro, true],
];

describe("canAccess", () => {
  it.each(rows)("billing=%s, %s item, %s", (billing, access, _who, viewer, allowed) => {
    const decision = canAccess(viewer, { access }, { billingEnabled: billing });
    expect(decision.allowed).toBe(allowed);
  });
});
```

The unit test proves the rule. It does not prove the rule is applied. Milestone 11's "done when" test asks for more: toggling `BILLING_ENABLED` locks and unlocks Pro items in tests. That is an end-to-end property. A sound approach is to run the app twice in the Playwright suite, once with the switch off and once on (Playwright can start more than one web server with different environment variables and ports), and for each run assert:

- A Pro lesson shows a lock screen and badge with billing on, and opens normally with billing off.
- With billing on, the Pro lesson's solution text does not appear anywhere in the HTML response.
- With billing on, a direct API write for a Pro item from a free account returns an error.
- After the seed script grants Pro, the same account can open the lesson.

The second and third assertions are the ones that catch "enforced only in the browser". See [Testing strategy and the pyramid](../03-quality/01-testing-strategy.md) for how unit and end-to-end layers share the work.

## Read configuration once, validate it, fail loudly

Environment variables are strings. A classic bug is coercing `"false"` to a boolean with JavaScript's truthiness, which yields `true` because any non-empty string is truthy. Zod's `z.coerce.boolean()` has the same trap, because it uses that same conversion. Parse the exact strings you accept, at startup, in one module.

*Illustrative sketch, not code from the repository.*

```ts
import { z } from "zod";

const EnvSchema = z.object({
  BILLING_ENABLED: z.enum(["true", "false"]).default("false"),
});

const env = EnvSchema.parse(process.env); // throws at startup on "ture" or "1"

export const gateConfig = Object.freeze({
  billingEnabled: env.BILLING_ENABLED === "true",
});
```

A typo now stops the server with a clear error instead of silently picking a side. The rest of the code imports `gateConfig` and passes it to `canAccess`; nothing else reads `process.env` for this. Because the value is read once, changing it needs a restart. That is fine for a global billing switch that changes rarely. It would not be fine for a kill switch, which needs a runtime source such as a value in the database checked on each request.

"Fail safe" depends on the flag. For this switch, the spec makes "open" the documented default, so a missing value means open. For a kill switch, the safe default is usually normal operation. For an entitlement rule, the safe default inside the rule is denial. Decide per flag and write it down; [Error handling as design](../02-design/05-error-handling-as-design.md) covers the same idea for failures in general.

## Flag hygiene

Flags are cheap to add and expensive to keep. Each one doubles the number of states the code can be in, and states nobody tests eventually break.

- **Keep a registry.** One file listing every flag with its kind, owner, creation date and, for temporary flags, an expiry date. Review it regularly.
- **Delete release flags promptly.** When a feature is fully on, remove the flag, the old code path and the tests for the old path in one pull request.
- **Avoid flags that depend on flags.** If behavior depends on two flags at once, you have four states to reason about. Keep flags independent and test the combinations you actually ship.
- **Never hide security behind a release flag.** If turning a flag off removes a check, the check is in the wrong place.
- **Log which flags were active.** When a bug report arrives, knowing the configuration it ran under saves time ([Observability for frontend engineers](../04-systems/06-observability.md)).

## Key takeaways

- Release flags, experiment flags, kill switches and entitlement gates have different lifetimes, owners and safety requirements; name which kind you are building.
- `BILLING_ENABLED` with `access` and `plan` is a permanent entitlement gate with a global override, so it needs permission-system rigor, not release-flag thinking.
- Put the decision in one pure `canAccess(viewer, item, config)` function that denies by default, and call it everywhere, but trust only the server's call.
- Test the full matrix of switch, item access and viewer with a table-driven unit test, then prove enforcement end to end, including that locked content never reaches the browser.
- Read and validate configuration once at startup with exact string matching, and keep flags few, owned, dated and deleted when done; prefer no-op implementations like `AssistantProvider` over flags for "off" extension points.

## Try it

Extend the `canAccess` sketch with a new rule: guests may open the first lesson of any Pro track as a preview when billing is on. Add the rows this creates to the table-driven test before you change the function, watch them fail, then make them pass. Finally, list every server-side place in Hoist's design that would need to respect the new rule, and write one Playwright assertion that would catch the rule being enforced only in the browser.

## Senior signals

- When someone proposes a new flag, they ask what kind it is, who owns it and when it will be removed, and they add it to the registry in the same pull request.
- They review access-control changes by checking server components, route handlers, static generation and sync endpoints, not just the component that renders the lock screen.
- They express permission rules as a full decision table in tests, and they add the end-to-end assertion that locked content is absent from the server response.

---

Next: [Incident response and postmortems](05-incident-response-and-postmortems.md)
