import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Playground",
  description:
    "A free-form JavaScript editor with console, page and canvas modes, shareable by link.",
};

export default function Page() {
  return <PageStub title="Playground" milestone={8} />;
}
