import type { Metadata } from "next";
import { PageStub } from "@/components/layout/PageStub";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Your progress: continue where you left off, streak, XP, daily goal and reviews due.",
};

export default function Page() {
  return <PageStub title="Dashboard" milestone={6} />;
}
