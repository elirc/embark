import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Project",
  description:
    "What you will build, every step of the way there, and the concepts you will practise.",
};

export default function Page() {
  return <PageStub title="Project overview" milestone={5} />;
}
