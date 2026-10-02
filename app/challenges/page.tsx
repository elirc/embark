import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Challenges",
  description:
    "Standalone JavaScript problems by track, concept and difficulty, plus a daily challenge.",
};

export default function Page() {
  return <PageStub title="Challenges" milestone={8} />;
}
