"use client";

/**
 * `/dashboard` (SPEC 5.15): continue card, streak with freezes, XP and level, daily goal ring,
 * reviews due, track progress, a 12-week activity grid and recent achievements. Reads the
 * device's store, so it works the same for guests and signed-in learners (whose store is kept
 * in sync with the account). Opening it also awards any achievement the progress qualifies for.
 *
 * The page sends the tracks only (perf follow-up P4); the challenges and practice families the
 * learner has touched are looked up through `lookupChallenges` (app/dashboard/actions.ts).
 */
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { lookupChallenges } from "@/app/dashboard/actions";
import { CertificatesCard } from "@/components/certificates/CertificatesCard";
import { HandbookDashboardCard } from "@/components/handbook/HandbookDashboardCard";
import { buttonClasses } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { useAuth } from "@/lib/auth/client";
import { ACHIEVEMENTS, ACHIEVEMENTS_BY_ID, newAchievements } from "@/lib/progress/achievements";
import type { ContentIndex } from "@/lib/progress/content-index";
import { dashboardModel } from "@/lib/progress/dashboard";
import {
  exportSnapshot,
  listAchievements,
  localDay,
  recordAchievement,
} from "@/lib/progress/local";
import { progressOf } from "@/lib/progress/merge";
import { practiceIdParts } from "@/lib/progress/practice-ids";
import { getDueCount } from "@/lib/progress/review";
import { useProgress } from "@/lib/progress/store";
import type { ProgressData } from "@/lib/progress/types";
import { useSettings } from "@/lib/settings/use-settings";
import { SkeletonBar } from "./Skeleton";
import {
  ACTIVITY_CELL,
  AchievementsCard,
  ActivityGrid,
  Card,
  ContinueCard,
  GoalRing,
  LevelCard,
  ReviewsCard,
  STREAK_ACTIVITIES,
  StreakCard,
  TracksCard,
} from "./Widgets";

interface Loaded {
  data: ProgressData;
  /** The page's index plus the challenges and practice families this learner has touched. */
  index: ContentIndex;
  due: number;
  today: string;
}

/** Challenge details already fetched on this page, by id (shared across re-reads). */
const known: Required<Pick<ContentIndex, "challenges" | "practiceFamilies">> = {
  challenges: {},
  practiceFamilies: {},
};
const asked = new Set<string>();

/**
 * The index with the challenges and practice families in `data` filled in. Offline (or on any
 * failure) the index stays as it is: the continue card then says "Your challenge" and the
 * hard-challenge achievement waits for the next online visit.
 */
async function withChallenges(index: ContentIndex, data: ProgressData): Promise<ContentIndex> {
  // One lookup at a time, so overlapping re-reads (a store reload, Strict Mode) ask once.
  const run = lookups.then(() => fetchMissing(data));
  lookups = run;
  await run;
  return {
    ...index,
    challenges: { ...index.challenges, ...known.challenges },
    practiceFamilies: { ...index.practiceFamilies, ...known.practiceFamilies },
  };
}

let lookups: Promise<void> = Promise.resolve();

async function fetchMissing(data: ProgressData): Promise<void> {
  const ids = new Set<string>();
  for (const c of data.completions) if (c.itemType === "challenge") ids.add(c.itemId);
  for (const code of data.savedCode) if (code.scope === "challenge") ids.add(code.scopeId);
  const challengeIds: string[] = [];
  const familyIds = new Set<string>();
  for (const id of ids) {
    const practice = practiceIdParts(id);
    if (practice) {
      if (!asked.has(`family:${practice.familyId}`)) familyIds.add(practice.familyId);
    } else if (!asked.has(`challenge:${id}`)) challengeIds.push(id);
  }
  if (challengeIds.length > 0 || familyIds.size > 0) {
    try {
      const found = await lookupChallenges(challengeIds, [...familyIds]);
      Object.assign(known.challenges, found.challenges);
      Object.assign(known.practiceFamilies, found.practiceFamilies);
      for (const id of challengeIds) asked.add(`challenge:${id}`);
      for (const id of familyIds) asked.add(`family:${id}`);
    } catch {
      // Offline or the server is unreachable: show what the page already has.
    }
  }
}

/**
 * The loading state, laid out like the loaded dashboard (same grid, spans, card titles and
 * line heights) so nothing below it moves when the data arrives (audit progress-1).
 */
function DashboardSkeleton({ trackCount }: { trackCount: number }) {
  return (
    <>
      {/* Where the loaded view's notice line sits. */}
      <div className="mt-2 min-h-5" />
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card title="Continue" className="sm:col-span-2">
          <div className="flex items-center justify-between gap-3" aria-hidden>
            <div>
              <SkeletonBar className="h-4 w-16" />
              <SkeletonBar className="mt-2 h-6 w-48 max-w-full" />
            </div>
            <SkeletonBar className="h-11 w-28" />
          </div>
        </Card>
        <Card title="Daily goal" className="sm:col-span-2">
          <div className="flex items-center gap-4" aria-hidden>
            <div className="h-20 w-20 shrink-0 animate-pulse rounded-pill border-8 border-border" />
            <div className="flex-1">
              <SkeletonBar className="h-5 w-36" />
              <SkeletonBar className="mt-2 h-4 w-56 max-w-full" />
            </div>
          </div>
        </Card>
        <Card title="XP and level">
          <div aria-hidden>
            <SkeletonBar className="h-9 w-40 max-w-full" />
            <SkeletonBar className="mt-3 h-2 w-full" />
            <SkeletonBar className="mt-2 h-5 w-32" />
          </div>
        </Card>
        <Card title="Review">
          <div aria-hidden>
            <SkeletonBar className="h-9 w-24" />
            <SkeletonBar className="mt-2 h-4 w-full" />
            <SkeletonBar className="mt-2 h-4 w-2/3" />
            <SkeletonBar className="mt-4 h-9 w-28" />
          </div>
        </Card>
        <Card title="Streak" className="sm:col-span-2">
          <div aria-hidden>
            <SkeletonBar className="h-9 w-28" />
            <SkeletonBar className="mt-2 h-4 w-3/4" />
            <SkeletonBar className="mt-4 h-5 w-48" />
            <SkeletonBar className="mt-2 h-4 w-full" />
          </div>
        </Card>
        <Card title="Tracks" className="sm:col-span-2">
          <ul className="flex flex-col gap-3" aria-hidden>
            {Array.from({ length: Math.max(1, trackCount) }, (_, i) => (
              <li key={i}>
                <div className="flex h-5 items-center justify-between gap-3">
                  <SkeletonBar className="h-4 w-40" />
                  <SkeletonBar className="h-4 w-12" />
                </div>
                <SkeletonBar className="mt-1 h-2 w-full" />
              </li>
            ))}
          </ul>
        </Card>
        <div className="flex flex-col gap-4 sm:col-span-2">
          <Card title="Activity, last 12 weeks">
            <div aria-hidden>
              {/* 12 weeks of 7 squares: (12 x cell) + 11 gaps, 7 x cell + 6 gaps. */}
              <div className="grid w-max grid-flow-col grid-rows-7 gap-1">
                {Array.from({ length: 7 * 12 }, (_, i) => (
                  <div key={i} className={`${ACTIVITY_CELL} animate-pulse rounded-sm bg-border`} />
                ))}
              </div>
              <SkeletonBar className="mt-2 h-4 w-64 max-w-full" />
            </div>
          </Card>
          <Card title="Achievements" className="flex-1">
            <div aria-hidden>
              <SkeletonBar className="h-5 w-24" />
              <SkeletonBar className="mt-3 h-10 w-full" />
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

export function DashboardView({
  index,
  after,
}: {
  index: ContentIndex;
  /**
   * Shown below the dashboard once it has loaded (the Studio promo). Held back while the skeleton
   * shows: the skeleton has the full dashboard's height, and an empty dashboard is much shorter,
   * so anything below would jump up into view.
   */
  after?: ReactNode;
}) {
  const settings = useSettings();
  const { status } = useAuth();
  // Re-read whenever the progress store reloads (a log-in merge, a pull from the server).
  const completions = useProgress((s) => s.completions);
  const loadProgress = useProgress((s) => s.load);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [notice, setNotice] = useState<{ text: string; key: number } | null>(null);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const today = localDay();
      let data = progressOf(await exportSnapshot());
      const full = await withChallenges(index, data);
      const fresh = newAchievements(data, full, {
        today,
        dailyGoalMinutes: settings.dailyGoalMinutes,
      });
      for (const id of fresh) await recordAchievement(id);
      if (fresh.length > 0) data = { ...data, achievements: await listAchievements() };
      const due = await getDueCount(today);
      if (cancelled) return;
      setLoaded({ data, index: full, due, today });
      if (fresh.length > 0) {
        const titles = fresh.map((id) => ACHIEVEMENTS_BY_ID.get(id)?.title ?? id);
        setNotice({ text: `New achievement: ${titles.join(", ")}`, key: Date.now() });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [index, completions, settings.dailyGoalMinutes]);

  const model = useMemo(
    () =>
      loaded
        ? dashboardModel(loaded.data, loaded.index, {
            today: loaded.today,
            dailyGoalMinutes: settings.dailyGoalMinutes,
            dueReviews: loaded.due,
          })
        : null,
    [loaded, settings.dailyGoalMinutes],
  );

  const guestLine =
    status === "guest" ? (
      <p className="mt-2 text-sm text-muted" data-testid="guest-note">
        You are learning as a guest, so this lives on this device only.{" "}
        <Link href="/signup?redirect=/dashboard" className="font-medium text-foreground underline">
          Create a free account to keep this
        </Link>
        .
      </p>
    ) : null;

  if (!model) {
    return (
      <div aria-busy="true" data-testid="dashboard" data-ready="false">
        {guestLine}
        <DashboardSkeleton trackCount={index.tracks.length} />
      </div>
    );
  }

  if (model.empty) {
    return (
      <>
        <div data-testid="dashboard" data-ready="true" data-empty="true">
          {guestLine}
          <section
            aria-label="Your first step"
            className="mt-6 rounded-card border border-border bg-surface p-5 sm:p-6"
          >
            <h2 className="font-heading text-2xl font-bold">Start with your first lesson</h2>
            <p className="mt-2 max-w-prose text-muted">
              Lessons are short: read a little, then write code that runs right away. Finish a task
              and this page fills in with your streak, XP, daily goal and the cards to review.
            </p>
            {model.firstStep ? (
              <>
                <p className="mt-4 font-medium">First lesson: {model.firstStep.title}</p>
                <Link
                  href={model.firstStep.href}
                  className={`${buttonClasses("primary", "md")} mt-3`}
                >
                  Start the first lesson
                </Link>
              </>
            ) : (
              <Link href="/learn" className={`${buttonClasses("primary", "md")} mt-4`}>
                Browse the tracks
              </Link>
            )}
          </section>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <GoalRing goal={model.goal} />
            <Card title="How streaks work">
              <p className="text-sm text-muted" data-testid="streak-rule">
                A day counts when you finish {STREAK_ACTIVITIES}. Seven days in a row earn a streak
                freeze that covers a missed day.
              </p>
            </Card>
            <HandbookDashboardCard className="sm:col-span-2" />
          </div>
        </div>
        {after}
      </>
    );
  }

  // Layout (audit progress-2): rows of similar height, so no card is mostly empty. At lg:
  // Continue | Daily goal; Level | Review | Streak; Tracks | Activity over Achievements;
  // Certificates and the handbook card across the full width.
  return (
    <>
      <div data-testid="dashboard" data-ready="true" data-empty="false">
        {guestLine}
        <Notice message={notice} tone="success" className="mt-2" timeoutMs={8000} />
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ContinueCard target={model.continueTarget} />
          <GoalRing goal={model.goal} className="sm:col-span-2" />
          <LevelCard xp={model.xp} level={model.level} />
          <ReviewsCard due={model.dueReviews} />
          <StreakCard streak={model.streak} className="sm:col-span-2" />
          <TracksCard tracks={model.tracks} />
          <div className="flex flex-col gap-4 sm:col-span-2">
            <ActivityGrid grid={model.grid} />
            <AchievementsCard
              recent={model.recent}
              total={ACHIEVEMENTS.length}
              earned={loaded?.data.achievements.length ?? 0}
              className="flex-1"
            />
          </div>
          <CertificatesCard />
          {/* Browser-local handbook reading progress (components/handbook). */}
          <HandbookDashboardCard className="sm:col-span-2 lg:col-span-4" />
        </div>
      </div>
      {after}
    </>
  );
}
