import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal/LegalPage";
import { formatPlanPrice, pricing } from "@/lib/billing/config";
import { contactEmail, SETTINGS_DATA_HREF } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Terms",
  description:
    "The terms for using Hoist: accounts, the free and Pro plans, refunds and your code.",
};

const link = "font-medium underline underline-offset-4";

export default function Page() {
  const { plan, freeTier } = pricing;
  const days = plan.guarantee.refundDays;
  const email = contactEmail();
  return (
    <LegalPage
      title="Terms"
      updated="2 October 2026"
      intro={
        <p>
          These terms cover using Hoist, the JavaScript course on this site. They are short on
          purpose. By using Hoist you agree to them.
        </p>
      }
    >
      <LegalSection title="Using Hoist">
        <p>
          You can learn as a guest, without an account, or create a free account so your progress
          and code follow you between devices. If you create one, give an email address you can
          read, keep your password to yourself, and use one account per person.
        </p>
      </LegalSection>

      <LegalSection title="Free and Pro">
        <p>{freeTier}</p>
        <p>
          {plan.name} unlocks everything else for {formatPlanPrice(plan.price)} (
          {plan.price.currency}), renewed each {plan.price.interval} until you cancel. The current
          price and what it includes are on the{" "}
          <Link href="/pricing" className={link}>
            pricing page
          </Link>
          . While paid plans are switched off, every lesson, project and challenge is open to
          everyone.
        </p>
        <p data-testid="terms-cancel">
          You can cancel at any time from the Plan section of Settings (Manage subscription)
          {email ? (
            <>
              , or by emailing{" "}
              <a href={`mailto:${email}`} className={link}>
                {email}
              </a>{" "}
              if that option is not yet available
            </>
          ) : null}
          . Pro then stays on until the end of the period you paid for and does not renew.
          {email ? null : (
            <>
              {" "}
              If that option is not yet available, use the export and deletion tools in{" "}
              <Link href={SETTINGS_DATA_HREF} className={link}>
                Settings
              </Link>{" "}
              instead: deleting your account ends Pro at once.
            </>
          )}{" "}
          If you stop paying, nothing you made is deleted; Pro items lock again.
        </p>
      </LegalSection>

      <LegalSection title="Refunds">
        <p>
          If you ask within {days} days of a payment, you get the full amount of that payment back,
          for any reason, and Pro ends when the refund is made. After {days} days, payments are not
          refunded except where the law where you live requires it.
        </p>
      </LegalSection>

      <LegalSection title="Your code and your data">
        <p>
          The code you write is yours. You allow Hoist to store it and show it back to you, which is
          what saving and syncing do. A playground share link contains its code, so anyone you give
          the link to can read it. The{" "}
          <Link href="/privacy" className={link}>
            privacy page
          </Link>{" "}
          lists everything Hoist stores and how to export or delete it.
        </p>
      </LegalSection>

      <LegalSection title="Hoist's content">
        <p>
          The lessons, projects, challenges, explanations, helper libraries and artwork are
          Hoist&apos;s. Use them to learn, and share your own solutions and projects freely, but do
          not copy the course material to republish or sell it.
        </p>
      </LegalSection>

      <LegalSection title="Fair use">
        <ul>
          <li>
            Do not attack the service, try to get around the code sandbox to reach other people, or
            overload it with automated requests.
          </li>
          <li>Do not use the service to harm, harass or deceive anyone.</li>
          <li>
            Use your own name as your display name: certificates show it, and a certificate in
            someone else&apos;s name is not yours to claim.
          </li>
        </ul>
        <p>Accounts that break these rules may be suspended or closed.</p>
      </LegalSection>

      <LegalSection title="Certificates">
        <p>
          A certificate confirms that its holder completed every lesson and project in a Hoist
          track. It is not an accredited qualification.
        </p>
      </LegalSection>

      <LegalSection title="No guarantees">
        <p>
          Hoist is provided as it is. We work to keep it available and correct, but we cannot
          promise that it will never be down, lose data or contain mistakes. As far as the law
          allows, Hoist is not liable for indirect losses, and its total liability to you is limited
          to what you paid in the twelve months before the claim.
        </p>
      </LegalSection>

      <LegalSection title="Ending and changes">
        <p>
          You can delete your account at any time in Settings, which removes your data at once. If
          these terms change, the date at the top changes with them; a significant change to paid
          plans is announced before it applies.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
