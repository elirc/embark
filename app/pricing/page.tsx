import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CheckoutButton } from "@/components/access/CheckoutButton";
import { TEXT_LINK } from "@/components/ui/text-link";
import { billingEnabled } from "@/lib/access/server";
import { formatPrice, pricing } from "@/lib/billing/config";
import { contactEmail, SETTINGS_DATA_HREF } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Pricing",
  description: "One plan that unlocks every Hoist lesson, project and challenge.",
};

function Check() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="mt-0.5 h-5 w-5 shrink-0 text-success-text"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export default async function Page() {
  const billing = await billingEnabled();
  const { plan, freeTier } = pricing;
  const days = plan.guarantee.refundDays;
  const email = contactEmail();

  // While billing is off everything is free (the notice above says so); the configured free tier
  // is what stays free once paid plans start.
  const freeAnswer = billing
    ? freeTier
    : `Everything, for now. Once paid plans start, ${freeTier[0]!.toLowerCase()}${freeTier.slice(1)}`;

  const faq: { q: string; a: ReactNode }[] = [
    { q: "What can I use for free?", a: freeAnswer },
    {
      q: "Can I get my money back?",
      a: (
        <>
          Yes. Ask within {days} days of paying and you get the full amount back, whatever the
          reason. After {days} days, payments are not refunded, but you can cancel so the plan does
          not renew. The details are in the{" "}
          <Link href="/terms" className={TEXT_LINK}>
            terms
          </Link>
          .
        </>
      ),
    },
    {
      q: "How do I cancel?",
      a: (
        <>
          From the Plan section of Settings: Manage subscription opens the payment provider&apos;s
          page, where you can cancel. Cancelling stops the next renewal; Pro stays on until the end
          of the year you paid for.{" "}
          {email ? (
            <>
              If that button is not available yet, email{" "}
              <a href={`mailto:${email}`} className={TEXT_LINK} data-testid="contact-email">
                {email}
              </a>{" "}
              and we will cancel for you.
            </>
          ) : (
            <>
              If that button is not available yet, use the tools in{" "}
              <Link href={SETTINGS_DATA_HREF} className={TEXT_LINK}>
                Settings
              </Link>{" "}
              instead: export your data, then delete your account, which ends Pro at once along with
              everything Hoist stores for you.
            </>
          )}
        </>
      ),
    },
    {
      q: "What happens to my work if I stop paying?",
      a: "Nothing is deleted. Your progress, saved code and certificates stay with your account, and Pro lessons, projects and challenges lock again until you renew.",
    },
    {
      q: "Do I need an account?",
      a: "To buy Pro, yes: the plan belongs to your account, so it follows you to every device you log in on. Guests can use everything that is free without signing up.",
    },
    {
      q: "Does Hoist store my card details?",
      a: (
        <>
          No. Checkout happens on the payment provider&apos;s page; Hoist keeps only which plan your
          account is on. See the{" "}
          <Link href="/privacy" className={TEXT_LINK}>
            privacy page
          </Link>{" "}
          for everything Hoist stores.
        </>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:py-14">
      <header className="max-w-prose">
        <h1 className="text-3xl font-bold sm:text-4xl">Pricing</h1>
        <p className="mt-3 text-lg text-muted">{plan.tagline}</p>
      </header>

      {billing ? null : (
        <div
          className="mt-6 rounded-card border border-success bg-surface p-4 sm:p-5"
          data-testid="pricing-free-note"
        >
          <p className="font-semibold">Everything is free right now.</p>
          <p className="mt-1 text-sm text-muted">
            Hoist is not charging for anything yet: every lesson, project and challenge is open to
            everyone, with or without an account. The plan below is what Pro will cost once paid
            plans start.
          </p>
        </div>
      )}

      <section
        aria-labelledby="plan-heading"
        className="mt-8 rounded-card border-2 border-accent bg-surface p-5 sm:p-8"
        data-testid="pricing-plan"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="plan-heading" className="text-2xl font-bold">
              {plan.name}
            </h2>
            <p className="mt-1 text-sm text-muted">One plan. Every track. No tiers.</p>
          </div>
          <p data-testid="pricing-price">
            <span className="font-heading text-4xl font-bold">{formatPrice(plan.price)}</span>
            <span className="text-muted">
              {" "}
              a {plan.price.interval} ({plan.price.currency})
            </span>
          </p>
        </div>
        <h3 className="mt-6 font-semibold">What Pro unlocks</h3>
        <ul className="mt-3 space-y-2" data-testid="pricing-includes">
          {plan.includes.map((item) => (
            <li key={item} className="flex gap-2">
              <Check />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <p className="mt-6 rounded-card bg-background p-3 text-sm" data-testid="pricing-guarantee">
          <span className="font-semibold">{days}-day guarantee.</span> {plan.guarantee.summary}
        </p>
        {billing ? (
          <div className="mt-6">
            <CheckoutButton planName={plan.name} />
          </div>
        ) : null}
      </section>

      <section aria-labelledby="faq-heading" className="mt-12">
        <h2 id="faq-heading" className="text-2xl font-bold">
          Questions
        </h2>
        <dl className="mt-4 divide-y divide-border">
          {faq.map(({ q, a }) => (
            <div key={q} className="py-4">
              <dt className="font-semibold">{q}</dt>
              <dd className="mt-1 max-w-prose text-muted">{a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <p className="mt-8 text-sm text-muted">
        Read the{" "}
        <Link href="/terms" className={TEXT_LINK}>
          terms
        </Link>{" "}
        and the{" "}
        <Link href="/privacy" className={TEXT_LINK}>
          privacy page
        </Link>{" "}
        before you buy.
      </p>
    </div>
  );
}
