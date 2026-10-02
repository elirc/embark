import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Challenge",
  description:
    "Solve a JavaScript challenge against visible and hidden tests, then compare approaches.",
};

export default function Page() {
  return <PageStub title="Challenge" milestone={8} />;
}
