import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Certificate",
  description: "A Hoist track completion certificate.",
};

export default function Page() {
  return <PageStub title="Certificate" milestone={11} />;
}
