import Link from "next/link";
import { buttonClasses } from "@/components/ui/Button";
import { formatPlanPrice, pricing } from "@/lib/billing/config";

export type LockedKind = "lesson" | "project" | "challenge";

export function LockIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/**
 * What Pro unlocks and how to get it (SPEC 5.17), shown wherever a Pro item is locked: on the
 * lock screen and in place of the project overview's Start button. Guests also get a log-in
 * link that comes back to `path`; a signed-in learner on the free plan is told which account
 * they are using, so "I already paid" has an obvious next step.
 */
export function UpgradeCard({
  kind,
  path,
  user,
  headingLevel = 2,
}: {
  kind: LockedKind;
  path: string;
  user: { displayName: string } | null;
  headingLevel?: 2 | 3;
}) {
  const { plan } = pricing;
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <section
      aria-labelledby="upgrade-heading"
      className="rounded-card border border-accent bg-surface p-5 sm:p-6"
      data-testid="upgrade-card"
    >
      <Heading id="upgrade-heading" className="flex items-center gap-2 text-xl font-bold">
        <LockIcon className="h-5 w-5 shrink-0 text-accent-text" />
        This {kind} is part of {plan.name}
      </Heading>
      <p className="mt-2 text-muted">
        {plan.name} is {formatPlanPrice(plan.price)} and unlocks:
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        {plan.includes.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">{plan.guarantee.summary}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Link
          href="/pricing"
          className={buttonClasses("primary", "md")}
          data-testid="upgrade-pricing-link"
        >
          See {plan.name}
        </Link>
        {user ? null : (
          <Link
            href={`/login?redirect=${encodeURIComponent(path)}`}
            className={buttonClasses("secondary", "md")}
            data-testid="upgrade-login-link"
          >
            Already on Pro? Log in
          </Link>
        )}
      </div>
      {user ? (
        <p className="mt-3 text-sm text-muted" data-testid="upgrade-signed-in">
          You are signed in as {user.displayName} on the Free plan.
        </p>
      ) : null}
      <p className="mt-3 text-sm text-muted">
        {pricing.freeTier}{" "}
        <Link href="/learn" className="font-medium text-foreground underline underline-offset-4">
          Browse the tracks
        </Link>
        .
      </p>
    </section>
  );
}
