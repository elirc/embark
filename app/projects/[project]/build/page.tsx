import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Project workspace",
  description:
    "Build the project step by step with instructions, a code editor and a live preview.",
};

export default function Page() {
  return <PageStub title="Project workspace" milestone={4} />;
}
