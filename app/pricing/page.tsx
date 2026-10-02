import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Pricing",
  description: "One plan that unlocks every Hoist lesson, project and challenge.",
};

export default function Page() {
  return <PageStub title="Pricing" milestone={11} />;
}
