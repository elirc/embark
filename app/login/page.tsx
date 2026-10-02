import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to Hoist to keep your progress and code in sync across devices.",
};

export default function Page() {
  return <PageStub title="Log in" milestone={6} />;
}
