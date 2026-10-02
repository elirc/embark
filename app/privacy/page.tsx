import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Hoist stores about you, where, and how to delete it.",
};

export default function Page() {
  return <PageStub title="Privacy" milestone={11} />;
}
