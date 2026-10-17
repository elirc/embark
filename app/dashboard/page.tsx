import type { Metadata } from "next";
import { DashboardView } from "@/components/dashboard/DashboardView";
import { StudioIntro } from "@/components/studio/StudioIntro";
import type { ContentIndex } from "@/lib/progress/content-index";
import { getContentIndex } from "@/lib/progress/server-index";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Your progress: continue where you left off, streak, XP, daily goal and reviews due.",
};

export default function Page() {
  // The curriculum outline (track, lesson and project titles in order) is baked in at build
  // time; the learner's progress is read in the browser. Challenges and practice families are
  // left out (perf follow-up P4: about 52 KB of RSC payload): the client looks up the few the
  // learner has touched with `lookupChallenges` (./actions.ts).
  const index: ContentIndex = { tracks: getContentIndex().tracks, challenges: {} };
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <h1 className="text-3xl font-bold sm:text-4xl">Dashboard</h1>
      {/* The Studio promo shows once the dashboard has loaded, so the skeleton (shaped like a full
          dashboard) never pushes it around (audit progress-1). */}
      <DashboardView index={index} after={<StudioIntro />} />
    </div>
  );
}
