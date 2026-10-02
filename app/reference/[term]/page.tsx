import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Reference term",
  description:
    "A JavaScript term explained, with a runnable example, common mistakes and the lessons that teach it.",
};

export default function Page() {
  return <PageStub title="Reference term" milestone={8} />;
}
