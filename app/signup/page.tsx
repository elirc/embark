import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create a free Hoist account to keep the progress and code saved on this device.",
};

export default function Page() {
  return <PageStub title="Sign up" milestone={6} />;
}
