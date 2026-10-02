import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Track",
  description:
    "A track's lessons, projects and challenges in order, with time estimates and your progress.",
};

export default function Page() {
  return <PageStub title="Track overview" milestone={5} />;
}
