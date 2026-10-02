import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Terms",
  description: "The terms for using Hoist.",
};

export default function Page() {
  return <PageStub title="Terms" milestone={11} />;
}
