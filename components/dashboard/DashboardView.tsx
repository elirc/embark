"use client";

/**
 * `/dashboard` (SPEC 5.15): continue card, streak with freezes, XP and level, daily goal ring,
 * reviews due, track progress, a 12-week activity grid and recent achievements. Reads the
 * device's store, so it works the same for guests and signed-in learners (whose store is kept
 * in sync with the account). Opening it also awards any achievement the progress qualifies for.
 */
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CertificatesCard } from "@/components/certificates/CertificatesCard";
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
import { getDueCount } from "@/lib/progress/review";
import { useProgress } from "@/lib/progress/store";
import type { ProgressData } from "@/lib/progress/types";
import { useSettings } from "@/lib/settings/use-settings";
import {
  AchievementsCard,
  ActivityGrid,
  Card,
  ContinueCard,
  GoalRing,
  LevelCard,
  ReviewsCard,
  StreakCard,
  TracksCard,
} from "./Widgets";

interface Loaded {
  data: ProgressData;
  due: number;
  today: string;
}

export function DashboardView({ index }: { index: ContentIndex }) {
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
      const fresh = newAchievements(data, index, {
        today,
        dailyGoalMinutes: settings.dailyGoalMinutes,
      });
      for (const id of fresh) await recordAchievement(id);
      if (fresh.length > 0) data = { ...data, achievements: await listAchievements() };
      const due = await getDueCount(today);
      if (cancelled) return;
      setLoaded({ data, due, today });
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
        ? dashboardModel(loaded.data, index, {
            today: loaded.today,
            dailyGoalMinutes: settings.dailyGoalMinutes,
            dueReviews: loaded.due,
          })
        : null,
    [loaded, index, settings.dailyGoalMinutes],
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
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-card border border-border bg-surface"
            />
          ))}
        </div>
      </div>
    );
  }

  if (model.empty) {
    return (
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
            <p className="text-sm text-muted">
              A day counts when you finish at least one task, exercise or review card. Seven days in
              a row earn a streak freeze that covers a missed day.
            </p>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div data-testid="dashboard" data-ready="true" data-empty="false">
      {guestLine}
      <Notice message={notice} tone="success" className="mt-2" timeoutMs={8000} />
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ContinueCard target={model.continueTarget} />
        <LevelCard xp={model.xp} level={model.level} />
        <StreakCard streak={model.streak} />
        <GoalRing goal={model.goal} />
        <ReviewsCard due={model.dueReviews} />
        <TracksCard tracks={model.tracks} />
        <ActivityGrid grid={model.grid} />
        <AchievementsCard
          recent={model.recent}
          total={ACHIEVEMENTS.length}
          earned={loaded?.data.achievements.length ?? 0}
        />
        <CertificatesCard />
      </div>
    </div>
  );
}
