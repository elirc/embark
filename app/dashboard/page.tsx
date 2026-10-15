import type { Metadata } from "next";
import { DashboardView } from "@/components/dashboard/DashboardView";
import { StudioIntro } from "@/components/studio/StudioIntro";
import { getContentIndex } from "@/lib/progress/server-index";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Your progress: continue where you left off, streak, XP, daily goal and reviews due.",
};

export default function Page() {
  // The curriculum outline (titles, order, challenge difficulty) is baked in at build time;
  // the learner's progress is read in the browser.
  const index = getContentIndex();
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <h1 className="text-3xl font-bold sm:text-4xl">Dashboard</h1>
      <DashboardView index={index} />
      <StudioIntro />
    </div>
  );
}
