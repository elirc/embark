import type { Metadata } from "next";
import { isBillingEnabled } from "@/lib/access/flags";
import { SettingsView } from "./SettingsView";

export const metadata: Metadata = {
  title: "Settings",
  description:
    "Profile, password, theme, editor font size, tab width, key bindings, reduced motion, daily goal, data export and plan.",
};

export default function Page() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <h1 className="text-3xl font-bold sm:text-4xl">Settings</h1>
      <SettingsView billingEnabled={isBillingEnabled()} />
    </div>
  );
}
