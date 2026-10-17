import type { Metadata } from "next";
import { billingEnabled } from "@/lib/access/server";
import { getBillingProvider } from "@/lib/billing/provider";
import { contactEmail } from "@/lib/contact";
import { SettingsView } from "./SettingsView";

export const metadata: Metadata = {
  title: "Settings",
  description:
    "Profile, password, theme, editor font size, tab width, key bindings, reduced motion, daily goal, data export and plan.",
};

export default async function Page() {
  const billing = await billingEnabled();
  // Milestone 12: the Plan section offers "Manage subscription" only when the provider has a page.
  const manageSubscription = typeof getBillingProvider().manageSubscriptionUrl === "function";
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <h1 className="text-3xl font-bold sm:text-4xl">Settings</h1>
      <SettingsView
        billingEnabled={billing}
        manageSubscription={manageSubscription}
        contact={contactEmail()}
      />
    </div>
  );
}
