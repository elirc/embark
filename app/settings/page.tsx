import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Settings",
  description: "Profile, theme, editor preferences, daily goal, data export and plan.",
};

export default function Page() {
  return <PageStub title="Settings" milestone={6} />;
}
