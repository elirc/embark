import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Reference",
  description:
    "A searchable JavaScript glossary with runnable examples, and a cheat sheet for every track.",
};

export default function Page() {
  return <PageStub title="Reference" milestone={8} />;
}
