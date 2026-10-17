/**
 * Dashboard widgets (SPEC 5.15). Presentational only: the numbers come from
 * `dashboardModel` (lib/progress/dashboard.ts).
 */
import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClasses } from "@/components/ui/Button";
import type {
  ContinueTarget,
  DashboardModel,
  GridCell,
  TrackProgressRow,
} from "@/lib/progress/dashboard";
import { MAX_FREEZES } from "@/lib/progress/streaks";
import { AchievementIcon } from "./AchievementIcon";

export function Card({
  title,
  children,
  className = "",
  testId,
}: {
  title: string;
  children: ReactNode;
  className?: string;
  testId?: string;
}) {
  return (
    <section
      aria-label={title}
      data-testid={testId}
      className={`rounded-card border border-border bg-surface p-4 sm:p-5 ${className}`}
    >
      <h2 className="font-heading text-lg font-bold">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

const plural = (n: number, word: string) =>
  `${n.toLocaleString("en")} ${word}${n === 1 ? "" : "s"}`;

function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      className="h-2 w-full overflow-hidden rounded-pill bg-background"
    >
      <div className="h-full rounded-pill bg-accent" style={{ width: `${percent}%` }} />
    </div>
  );
}

export function ContinueCard({ target }: { target: ContinueTarget | null }) {
  const kind = { lesson: "Lesson", project: "Project", challenge: "Challenge" };
  return (
    <Card title="Continue" testId="continue-card" className="sm:col-span-2">
      {target ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted">{kind[target.kind]}</p>
            <p className="font-heading text-xl font-bold">{target.title}</p>
          </div>
          <Link href={target.href} className={buttonClasses("primary", "md")}>
            {target.action === "Continue" ? "Continue" : "Start"}
            <span className="sr-only"> {target.title}</span>
          </Link>
        </div>
      ) : (
        <p className="text-muted">
          You have finished everything available. Try a{" "}
          <Link href="/challenges" className="underline">
            challenge
          </Link>{" "}
          or the{" "}
          <Link href="/playground" className="underline">
            playground
          </Link>
          .
        </p>
      )}
    </Card>
  );
}

/** What makes a day count (lib/progress/local.ts `STREAK_ITEM_TYPES`), in words. */
export const STREAK_ACTIVITIES =
  "a task, exercise, quiz answer, challenge, review card, lesson or project";

export function StreakCard({
  streak,
  className,
}: {
  streak: DashboardModel["streak"];
  className?: string;
}) {
  return (
    <Card title="Streak" testId="streak-card" className={className}>
      <p className="font-heading text-3xl font-bold" data-testid="streak-days">
        {plural(streak.current, "day")}
      </p>
      <p className="mt-1 text-sm text-muted">
        {streak.activeToday
          ? "Today counts. Come back tomorrow to keep it going."
          : streak.current > 0
            ? `Finish ${STREAK_ACTIVITIES} today to keep it going.`
            : `Finish ${STREAK_ACTIVITIES} to start a streak.`}
      </p>
      <p className="mt-3 flex items-center gap-2 text-sm" data-testid="streak-freezes">
        <span aria-hidden className="flex gap-1">
          {Array.from({ length: MAX_FREEZES }, (_, i) => (
            <span
              key={i}
              className={`inline-block h-3 w-3 rounded-pill border border-control-border ${i < streak.freezes ? "bg-accent" : "bg-background"}`}
            />
          ))}
        </span>
        {plural(streak.freezes, "streak freeze")} of {MAX_FREEZES}
      </p>
      <p className="mt-1 text-xs text-muted">
        Every 7 days in a row earns a freeze, which covers one missed day. Longest:{" "}
        {plural(streak.longest, "day")}.
      </p>
    </Card>
  );
}

export function LevelCard({ xp, level }: Pick<DashboardModel, "xp" | "level">) {
  return (
    <Card title="XP and level" testId="level-card">
      <p className="font-heading text-3xl font-bold">
        Level {level.level}
        <span className="ml-2 text-body font-normal text-muted" data-testid="xp-total">
          {xp.toLocaleString("en")} XP
        </span>
      </p>
      <div className="mt-3">
        <ProgressBar
          value={level.intoLevel}
          max={level.span}
          label={`Progress to level ${level.level + 1}`}
        />
      </div>
      <p className="mt-2 text-sm text-muted">
        {level.toNext.toLocaleString("en")} XP to level {level.level + 1}
      </p>
    </Card>
  );
}

export function GoalRing({
  goal,
  className,
}: {
  goal: DashboardModel["goal"];
  className?: string;
}) {
  const r = 34;
  const circumference = 2 * Math.PI * r;
  return (
    <Card title="Daily goal" testId="goal-card" className={className}>
      <div className="flex items-center gap-4">
        <div
          role="progressbar"
          aria-label="Active minutes today"
          aria-valuemin={0}
          aria-valuemax={goal.goal}
          aria-valuenow={Math.min(goal.minutes, goal.goal)}
          aria-valuetext={`${goal.minutes} of ${goal.goal} minutes`}
          className="relative h-20 w-20 shrink-0"
        >
          <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90" aria-hidden>
            <circle
              cx="40"
              cy="40"
              r={r}
              fill="none"
              stroke="var(--hoist-border)"
              strokeWidth="8"
            />
            {/* No arc at 0%: a round cap on a zero-length dash still draws a dot. */}
            {goal.ratio > 0 ? (
              <circle
                cx="40"
                cy="40"
                r={r}
                fill="none"
                stroke="var(--hoist-accent)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={`${goal.ratio * circumference} ${circumference}`}
                data-testid="goal-arc"
              />
            ) : null}
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-sm font-bold">
            {Math.round(goal.ratio * 100)}%
          </span>
        </div>
        <div>
          <p className="font-medium">
            {goal.minutes} of {goal.goal} minutes
          </p>
          <p className="text-sm text-muted">
            {goal.met ? "Goal met for today." : "Active minutes in lessons and projects count."}{" "}
            <Link href="/settings" className="underline">
              Change goal
            </Link>
          </p>
        </div>
      </div>
    </Card>
  );
}

export function ReviewsCard({ due }: { due: number }) {
  return (
    <Card title="Review" testId="reviews-card">
      <p className="font-heading text-3xl font-bold" data-testid="reviews-due">
        {plural(due, "card")}
      </p>
      <p className="mt-1 text-sm text-muted">
        {due > 0
          ? "Due today. A few minutes of review keeps what you learned."
          : "Nothing due. Finished lessons add their quiz and prediction cards here."}
      </p>
      {due > 0 ? (
        <Link href="/review" className={`${buttonClasses("secondary", "sm")} mt-3`}>
          Start review
        </Link>
      ) : (
        <Link href="/review" className="mt-3 inline-block text-sm underline">
          Open review
        </Link>
      )}
    </Card>
  );
}

export function TracksCard({ tracks }: { tracks: TrackProgressRow[] }) {
  return (
    <Card title="Tracks" testId="tracks-card" className="sm:col-span-2">
      {tracks.length === 0 ? (
        <p className="text-muted">Tracks appear here as they are published.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {tracks.map((t) => (
            <li key={t.slug}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <Link
                  href={`/tracks/${t.slug}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {t.title}
                </Link>
                <span className="text-muted">
                  {t.done} of {t.total}
                </span>
              </div>
              <div className="mt-1">
                <ProgressBar value={t.done} max={t.total} label={`${t.title} progress`} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const LEVEL_CLASSES = [
  "bg-background",
  "bg-accent/25",
  "bg-accent/50",
  "bg-accent/75",
  "bg-accent",
];

const dayLabel = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

function cellLabel(cell: GridCell): string {
  if (cell.future) return `${dayLabel(cell.day)}: upcoming`;
  if (cell.level === 0) return `${dayLabel(cell.day)}: no activity`;
  return `${dayLabel(cell.day)}: ${plural(cell.minutes, "active minute")}, ${cell.xp} XP`;
}

/** Size of one activity square (the dashboard skeleton reserves the grid it makes). */
export const ACTIVITY_CELL = "h-5 w-5";

export function ActivityGrid({ grid }: { grid: GridCell[][] }) {
  return (
    <Card title="Activity, last 12 weeks" testId="activity-card">
      <div className="overflow-x-auto">
        <ol
          aria-label="Activity by day, oldest first"
          className="grid w-max grid-flow-col grid-rows-7 gap-1"
        >
          {grid.flat().map((cell) => (
            <li key={cell.day} className="list-none">
              <span
                role="img"
                aria-label={cellLabel(cell)}
                title={cellLabel(cell)}
                data-level={cell.level}
                className={`block ${ACTIVITY_CELL} rounded-sm border border-border ${cell.future ? "opacity-30" : ""} ${LEVEL_CLASSES[cell.level]}`}
              />
            </li>
          ))}
        </ol>
      </div>
      {/* Theme-neutral: the scale ends in bright yellow in dark mode, so not "darker". */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted">
        <p>Each square is a day; a stronger colour means more practice.</p>
        <p aria-hidden className="flex items-center gap-1" data-testid="activity-legend">
          Less
          {LEVEL_CLASSES.map((level) => (
            <span
              key={level}
              className={`inline-block h-3 w-3 rounded-sm border border-border ${level}`}
            />
          ))}
          More
        </p>
      </div>
    </Card>
  );
}

export function AchievementsCard({
  recent,
  total,
  earned,
  className,
}: {
  recent: DashboardModel["recent"];
  total: number;
  earned: number;
  className?: string;
}) {
  return (
    <Card title="Achievements" testId="achievements-card" className={className}>
      <p className="text-sm text-muted">
        {earned} of {total} earned
      </p>
      {recent.length === 0 ? (
        <p className="mt-2 text-muted">Finish your first task or exercise to earn one.</p>
      ) : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {recent.map((a) => (
            <li key={a.id} className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-pill bg-background text-accent-text">
                <AchievementIcon name={a.icon} />
              </span>
              <span>
                <span className="block font-medium">{a.title}</span>
                <span className="block text-sm text-muted">{a.description}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
