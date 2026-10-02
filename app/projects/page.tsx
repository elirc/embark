import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Projects",
  description:
    "Guided JavaScript projects that build something you can see, one checked task at a time.",
};

export default function Page() {
  return <PageStub title="Projects" milestone={5} />;
}
