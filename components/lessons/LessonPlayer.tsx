"use client";

/**
 * The lesson player (SPEC 5.4): sections one at a time, prose on the left and the interactive
 * part on the right (tabs "Read" and "Try" below 900 px), unlocking in order. Completed
 * sections stay reachable. A progress bar counts finished sections; the quiz and the recap card
 * close the lesson, which completes (50 XP) once every section and quiz question is done.
 *
 * Progress lives in the guest store (lib/progress); exercise code autosaves per exercise.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { EXERCISE_LABELS, ExerciseView } from "@/components/exercises/ExerciseView";
import { ExampleRunner } from "@/components/workspace/ExampleRunner";
import { PaneLayout } from "@/components/workspace/PaneLayout";
import type { Exercise, Files, Question, RunMode } from "@/lib/content/schemas";
import { itemKey, useProgress, type ProgressState } from "@/lib/progress/store";
import { XP } from "@/lib/progress/xp";
import { useActivityMinutes } from "@/lib/progress/activity";
import { localDay } from "@/lib/progress/local";
import { addCardsForLesson } from "@/lib/progress/review";
import { lessonCards } from "@/components/review/session";
import { useReducedMotionAttribute } from "@/lib/settings/use-settings";
import { useCheckSandboxes } from "@/lib/workspace/use-runner";
import { QuizView } from "./QuizView";
import { RecapCard, type RecapLink } from "./RecapCard";
import { VisualizeButton } from "./VisualizeButton";

export type PlayerSection =
  | {
      kind: "explain";
      body: ReactNode;
      example?: { files: Files; mode: RunMode; visualize?: boolean };
    }
  | { kind: "exercise"; exercise: Exercise; prompt: ReactNode; questionPrompt?: ReactNode };

export interface LessonPlayerProps {
  lesson: {
    ref: string;
    title: string;
    summary: string;
    minutes: number;
    concepts: string[];
    /** Display titles by concept slug (from the content registry); missing ones use the slug. */
    conceptTitles?: Record<string, string>;
    terms: { slug: string; title: string }[];
  };
  track: RecapLink;
  sections: PlayerSection[];
  quiz: { question: Question; prompt: ReactNode }[];
  next: RecapLink | null;
  project: RecapLink | null;
}

const sectionItem = (ref: string, section: PlayerSection, index: number) =>
  section.kind === "explain"
    ? itemKey("section", `${ref}#${index}`)
    : itemKey("exercise", `${ref}/${section.exercise.id}`);

/** Index of the first unfinished step: sections, then the quiz, then the recap. */
export function firstIncomplete(
  completions: ProgressState["completions"],
  ref: string,
  sections: PlayerSection[],
  quiz: { question: Question }[],
): number {
  const open = sections.findIndex((s, i) => !completions[sectionItem(ref, s, i)]);
  if (open >= 0) return open;
  const quizDone = quiz.every((q) => completions[itemKey("quiz", `${ref}/${q.question.id}`)]);
  return quizDone ? sections.length + 1 : sections.length;
}

function sectionLabel(section: PlayerSection) {
  return section.kind === "explain" ? "Read and try" : EXERCISE_LABELS[section.exercise.type];
}

export function LessonPlayer({ lesson, track, sections, quiz, next, project }: LessonPlayerProps) {
  useReducedMotionAttribute();
  useActivityMinutes();
  const completions = useProgress((s) => s.completions);
  const loaded = useProgress((s) => s.loaded);
  const complete = useProgress((s) => s.complete);
  const checkSandbox = useCheckSandboxes();
  const [chosen, setChosen] = useState<number | null>(null);
  const [tab, setTab] = useState("read");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const [navFade, setNavFade] = useState({ start: false, end: false });
  const ref = lesson.ref;

  // Load progress, then open the first unfinished section (resume).
  useEffect(() => {
    let cancelled = false;
    void useProgress
      .getState()
      .load()
      .then(() => {
        if (cancelled) return;
        const state = useProgress.getState();
        setChosen((c) => c ?? firstIncomplete(state.completions, ref, sections, quiz));
      });
    return () => {
      cancelled = true;
    };
  }, [ref, sections, quiz]);

  const isDone = (i: number) => !!completions[sectionItem(ref, sections[i]!, i)];
  const quizDone = quiz.every((q) => completions[itemKey("quiz", `${ref}/${q.question.id}`)]);
  const doneCount = sections.filter((_, i) => isDone(i)).length + (quizDone ? 1 : 0);
  const total = sections.length + 1;
  const reachable = loaded ? firstIncomplete(completions, ref, sections, quiz) : 0;
  const current = chosen ?? 0;
  const lessonDone = doneCount === total;
  const lessonCompletion = completions[itemKey("lesson", ref)];
  const lessonXp = Object.values(completions)
    .filter(
      (c) => c.itemId === ref || c.itemId.startsWith(`${ref}/`) || c.itemId.startsWith(`${ref}#`),
    )
    .reduce((sum, c) => sum + c.xp, 0);

  // Complete the lesson once everything in it is done (idempotent in the store).
  useEffect(() => {
    if (loaded && lessonDone && !lessonCompletion) {
      void complete({ itemType: "lesson", itemId: ref, xp: XP.lesson }).then(() =>
        // Spaced review (SPEC 5.13, milestone 8): the quiz and predict exercises join the deck.
        addCardsForLesson(
          ref,
          lessonCards(
            ref,
            quiz.map((q) => q.question.id),
            sections.flatMap((s) =>
              s.kind === "exercise" && s.exercise.type === "predict" ? [s.exercise.id] : [],
            ),
          ),
          localDay(),
        ),
      );
    }
  }, [loaded, lessonDone, lessonCompletion, complete, ref, quiz, sections]);

  // Section pills overflow sideways on phones: fade the edge that has more pills, and keep the
  // current pill in view (scrollLeft only, so the page itself never jumps).
  const updateNavFade = useCallback(() => {
    const nav = navRef.current;
    if (!nav) return;
    const start = nav.scrollLeft > 1;
    const end = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1;
    setNavFade((f) => (f.start === start && f.end === end ? f : { start, end }));
  }, []);
  useEffect(() => {
    const nav = navRef.current;
    const pill = nav?.querySelector<HTMLElement>("[aria-current=step]");
    if (nav && pill) {
      const n = nav.getBoundingClientRect();
      const p = pill.getBoundingClientRect();
      const margin = 32;
      if (p.left < n.left) nav.scrollLeft -= n.left - p.left + margin;
      else if (p.right > n.right) nav.scrollLeft += p.right - n.right + margin;
    }
    updateNavFade();
  }, [chosen, loaded, updateNavFade]);
  useEffect(() => {
    window.addEventListener("resize", updateNavFade);
    return () => window.removeEventListener("resize", updateNavFade);
  }, [updateNavFade]);

  const goTo = (index: number) => {
    setChosen(index);
    setTab("read");
    requestAnimationFrame(() => {
      headingRef.current?.focus({ preventScroll: true });
      headingRef.current?.scrollIntoView({ block: "start" });
    });
  };

  const onContinue = async () => {
    const section = sections[current];
    if (section?.kind === "explain" && !isDone(current)) {
      await complete({ itemType: "section", itemId: `${ref}#${current}`, xp: 0 });
    }
    goTo(current + 1);
  };

  const onExerciseCompleted = () => {
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (!active || active === document.body) continueRef.current?.focus();
    });
  };

  const navItems = [
    ...sections.map((s, i) => ({ label: sectionLabel(s), index: i, done: isDone(i) })),
    { label: "Quiz", index: sections.length, done: quizDone },
    { label: "Recap", index: sections.length + 1, done: !!lessonCompletion },
  ];

  const section = sections[current];
  const onQuiz = current === sections.length;
  const onRecap = current === sections.length + 1;
  const currentLabel = onQuiz ? "Quiz" : onRecap ? "Recap" : sectionLabel(section!);

  let body: ReactNode;
  if (section) {
    const sectionDone = isDone(current);
    const interactive =
      section.kind === "exercise" ? (
        <ExerciseView
          key={section.exercise.id}
          exercise={section.exercise}
          itemId={`${ref}/${section.exercise.id}`}
          checkSandbox={checkSandbox}
          onCompleted={onExerciseCompleted}
          questionPrompt={section.questionPrompt}
        />
      ) : section.example ? (
        <ExampleRunner
          key={`example-${current}`}
          files={section.example.files}
          mode={section.example.mode}
          extraActions={
            section.example.visualize
              ? (files) => <VisualizeButton files={files} mode={section.example!.mode} />
              : undefined
          }
        />
      ) : null;
    const prose = (
      <div className="max-w-prose" data-testid="section-prose">
        {section.kind === "exercise" ? (
          <p className="mb-2 text-sm font-medium text-muted">
            Exercise: {EXERCISE_LABELS[section.exercise.type]}
          </p>
        ) : null}
        {section.kind === "explain" ? section.body : section.prompt}
      </div>
    );
    const canContinue = section.kind === "explain" || sectionDone;
    const footer = (
      <div className="flex flex-wrap items-center gap-3 border-t border-border bg-background py-3">
        {current > 0 ? (
          <Button variant="ghost" onClick={() => goTo(current - 1)}>
            Previous
          </Button>
        ) : null}
        <Button
          ref={continueRef}
          variant={canContinue ? "primary" : "secondary"}
          disabled={!canContinue}
          onClick={() => void onContinue()}
          data-testid="continue"
        >
          Continue
        </Button>
        {!canContinue ? <p className="text-sm text-muted">Pass the exercise to continue.</p> : null}
      </div>
    );
    body = (
      <>
        {interactive ? (
          <PaneLayout
            key={current}
            tabsLabel="Section"
            activeTab={tab}
            onTabChange={setTab}
            defaultSizes={[45, 55]}
            panes={[
              { id: "read", label: "Read", content: prose, className: "py-2 min-[900px]:pr-6" },
              { id: "try", label: "Try", content: interactive, className: "py-2 min-[900px]:pl-6" },
            ]}
          />
        ) : (
          prose
        )}
        <div className="sticky bottom-0 z-10 mt-6">{footer}</div>
      </>
    );
  } else if (onQuiz) {
    body = <QuizView lessonRef={ref} items={quiz} onFinished={() => goTo(sections.length + 1)} />;
  } else {
    body = (
      <RecapCard
        complete={!!lessonCompletion}
        concepts={lesson.concepts.map((slug) => ({
          slug,
          title: lesson.conceptTitles?.[slug] ?? slug.replace(/-/g, " "),
        }))}
        terms={lesson.terms}
        next={next}
        project={project}
        track={track}
        xp={lessonXp}
      />
    );
  }

  return (
    <div
      className="mx-auto max-w-7xl px-4 py-6"
      data-testid="lesson-player"
      data-loaded={loaded ? "true" : "false"}
    >
      <header className="space-y-3">
        <p className="text-sm text-muted">
          <a href={track.href} className="underline underline-offset-2">
            {track.title}
          </a>{" "}
          · about {lesson.minutes} minutes
        </p>
        <h1 className="text-3xl font-bold sm:text-4xl">{lesson.title}</h1>
        <p className="max-w-prose text-muted">{lesson.summary}</p>
        <div className="flex items-center gap-3">
          <div
            role="progressbar"
            aria-label="Lesson progress"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={doneCount}
            aria-valuetext={`${doneCount} of ${total} parts done`}
            className="h-2 max-w-md flex-1 overflow-hidden rounded-pill bg-border"
            data-testid="lesson-progress"
          >
            <div
              className="h-full bg-accent transition-[width] duration-150"
              style={{ width: `${(doneCount / total) * 100}%` }}
            />
          </div>
          <p className="text-sm text-muted" aria-hidden>
            {doneCount} of {total} done
          </p>
        </div>
      </header>
      <nav
        ref={navRef}
        aria-label="Lesson sections"
        className="mt-4 overflow-x-auto"
        onScroll={updateNavFade}
        style={
          navFade.start || navFade.end
            ? {
                // An alpha mask (not a colour): the clipped edge fades out to hint at more pills.
                maskImage: `linear-gradient(to right, ${navFade.start ? "transparent, #000 2rem" : "#000"}, ${navFade.end ? "#000 calc(100% - 2rem), transparent" : "#000"})`,
              }
            : undefined
        }
        data-fade-start={navFade.start ? "true" : undefined}
        data-fade-end={navFade.end ? "true" : undefined}
      >
        <ol className="flex gap-1 pb-1">
          {navItems.map((item) => {
            const locked = item.index > reachable;
            const isCurrent = item.index === current;
            return (
              <li key={item.index}>
                <button
                  type="button"
                  disabled={locked}
                  aria-current={isCurrent ? "step" : undefined}
                  aria-label={`${item.index < sections.length ? `Section ${item.index + 1}: ` : ""}${item.label}${
                    item.done ? ", done" : locked ? ", locked" : ""
                  }`}
                  onClick={() => goTo(item.index)}
                  className={`flex h-9 min-w-9 items-center justify-center gap-1 rounded-control border px-2 text-sm ${
                    isCurrent
                      ? "border-accent bg-surface font-medium text-foreground"
                      : "border-border text-muted hover:text-foreground"
                  } disabled:cursor-not-allowed disabled:opacity-50`}
                  data-testid="section-nav"
                  data-done={item.done ? "true" : "false"}
                >
                  {item.done ? (
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      aria-hidden
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      className="text-success"
                    >
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  ) : null}
                  {item.index < sections.length ? item.index + 1 : item.label}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      <div className="mt-4">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="mb-4 text-xl font-bold focus:outline-none"
          data-testid="section-heading"
        >
          {section ? `Section ${current + 1} of ${sections.length}: ${currentLabel}` : currentLabel}
        </h2>
        {body}
      </div>
    </div>
  );
}
