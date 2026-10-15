"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { STUDIO_MODES, isStudioMode, studioHref } from "@/lib/studio/modes";
import { useStudio } from "@/lib/studio/store";
import type { ModeRating, StudioAttempt, StudioConcept, StudioModeId } from "@/lib/studio/types";
import { BuildActivity, ExplainActivity } from "./activities/Apply";
import {
  AnnotateActivity,
  CounterexampleActivity,
  DebugJournalActivity,
  DecisionActivity,
  ReasonOrderActivity,
  StepMatchActivity,
  SummaryActivity,
  TestCaseActivity,
} from "./activities/NewModes";
import {
  ClozeActivity,
  ConnectionsActivity,
  SocraticActivity,
  TransferActivity,
} from "./activities/MoreModes";
import {
  ChoiceActivity,
  OrderActivity,
  PredictActivity,
  RecallActivity,
} from "./activities/Practice";
import {
  AnalogyActivity,
  CompareActivity,
  VisualActivity,
  WalkthroughActivity,
} from "./activities/Understand";
import { inputClass, type ActivityProps } from "./activities/shared";
import {
  ConfidenceCheckActivity,
  EliminationActivity,
  HintLadderActivity,
  OutputRebuildActivity,
  QuestionDuelActivity,
  QuizDebugRelayActivity,
} from "./activities/Wave4Checks";
import {
  CodeSpotlightActivity,
  PeerReviewActivity,
  ReadAloudActivity,
  RubricScoreActivity,
  SpacedRecallActivity,
  SpokenRehearsalActivity,
} from "./activities/Wave4Guided";
import { Wave4CanvasActivity } from "./activities/Wave4Canvas";

interface ConceptPlayerProps {
  concept: StudioConcept;
  initialMode?: StudioModeId;
  nextConcept?: Pick<StudioConcept, "id" | "title">;
  embedded?: boolean;
  onModeChange?: (modeId: StudioModeId) => void;
  onActivityResult?: (modeId: StudioModeId, outcome: StudioAttempt["outcome"]) => void;
}

export function StudioActivity({ mode, ...props }: ActivityProps & { mode: StudioModeId }) {
  switch (mode) {
    case "walkthrough":
      return <WalkthroughActivity {...props} />;
    case "analogy":
      return <AnalogyActivity {...props} />;
    case "visual":
      return <VisualActivity {...props} />;
    case "predict":
      return <PredictActivity {...props} />;
    case "quiz":
      return <ChoiceActivity {...props} />;
    case "debug":
      return <ChoiceActivity {...props} debug />;
    case "order":
      return <OrderActivity {...props} />;
    case "recall":
      return <RecallActivity {...props} />;
    case "teach":
      return <ExplainActivity {...props} />;
    case "interview":
      return <ExplainActivity {...props} interview />;
    case "compare":
      return <CompareActivity {...props} />;
    case "build":
      return <BuildActivity {...props} />;
    case "cloze":
      return <ClozeActivity {...props} />;
    case "socratic":
      return <SocraticActivity {...props} />;
    case "connections":
      return <ConnectionsActivity {...props} />;
    case "transfer":
      return <TransferActivity {...props} />;
    case "stepmatch":
      return <StepMatchActivity {...props} />;
    case "reasonorder":
      return <ReasonOrderActivity {...props} />;
    case "summary":
      return <SummaryActivity {...props} />;
    case "annotate":
      return <AnnotateActivity {...props} />;
    case "counterexample":
      return <CounterexampleActivity {...props} />;
    case "testcase":
      return <TestCaseActivity {...props} />;
    case "debugjournal":
      return <DebugJournalActivity {...props} />;
    case "decision":
      return <DecisionActivity {...props} />;
    case "elimination":
      return <EliminationActivity {...props} />;
    case "quizdebugrelay":
      return <QuizDebugRelayActivity {...props} />;
    case "outputrebuild":
      return <OutputRebuildActivity {...props} />;
    case "confidencecheck":
      return <ConfidenceCheckActivity {...props} />;
    case "questionduel":
      return <QuestionDuelActivity {...props} />;
    case "hintladder":
      return <HintLadderActivity {...props} />;
    case "readaloud":
      return <ReadAloudActivity {...props} />;
    case "codespotlight":
      return <CodeSpotlightActivity {...props} />;
    case "spacedrecall":
      return <SpacedRecallActivity {...props} />;
    case "spokenrehearsal":
      return <SpokenRehearsalActivity {...props} />;
    case "peerreview":
      return <PeerReviewActivity {...props} />;
    case "rubricscore":
      return <RubricScoreActivity {...props} />;
    case "requirements":
    case "tradeoffmatrix":
    case "decisionmemo":
    case "invariants":
    case "contracts":
    case "changeexplain":
    case "storyboard":
    case "pseudocode":
    case "fading":
    case "teachyounger":
    case "postmortem":
    case "mutationplan":
      return <Wave4CanvasActivity mode={mode} {...props} />;
  }
}

/** A fresh concept gets fresh transient answers, but keeps the notebook. */
export function ConceptPlayer(props: ConceptPlayerProps) {
  return <PlayerContent key={props.concept.id} {...props} />;
}

function PlayerContent({
  concept,
  initialMode = "walkthrough",
  nextConcept,
  embedded = false,
  onModeChange,
  onActivityResult,
}: ConceptPlayerProps) {
  const router = useRouter();
  const studio = useStudio();
  const { ready, visit } = studio;
  const [modeId, setModeId] = useState<StudioModeId>(initialMode);
  const [previousInitialMode, setPreviousInitialMode] = useState(initialMode);
  const [restart, setRestart] = useState(0);
  // Synchronize route/back navigation without replacing the focused mode selector.
  if (previousInitialMode !== initialMode) {
    setPreviousInitialMode(initialMode);
    setModeId(initialMode);
  }
  const mode = STUDIO_MODES.find((item) => item.id === modeId)!;
  const bookmarked = studio.data.bookmarks.includes(concept.id);
  const attempts = studio.data.attempts.filter((attempt) => attempt.conceptId === concept.id);
  const modesTried = new Set(attempts.map((attempt) => attempt.modeId)).size;
  const ConceptHeading = embedded ? "h2" : "h1";

  useEffect(() => {
    if (ready) visit(concept.id, modeId);
  }, [concept.id, modeId, ready, visit]);

  function switchMode(value: string) {
    if (!isStudioMode(value)) return;
    setModeId(value);
    studio.setPreferredMode(value);
    onModeChange?.(value);
    if (!embedded) router.replace(studioHref(concept.id, value), { scroll: false });
  }

  return (
    <div
      className={embedded ? "space-y-6" : "mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 sm:py-12"}
    >
      {!embedded && (
        <Link
          href="/studio"
          className="inline-flex text-sm font-medium text-muted hover:text-foreground"
        >
          ← Learning Studio
        </Link>
      )}
      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
        <div className="max-w-3xl">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted">
            <span className="text-accent-text">{concept.track}</span>
            <span aria-hidden="true">/</span>
            <span>{concept.level}</span>
          </div>
          <ConceptHeading className="font-heading text-3xl leading-tight sm:text-4xl">
            {concept.title}
          </ConceptHeading>
          <p className="mt-3 text-lg leading-relaxed text-muted">{concept.summary}</p>
        </div>
        <Button
          variant="secondary"
          className="self-start"
          disabled={!studio.ready}
          aria-pressed={bookmarked}
          onClick={() => studio.toggleBookmark(concept.id)}
        >
          {bookmarked ? "★ Saved" : "☆ Save concept"}
        </Button>
      </header>
      {studio.storageError && (
        <p role="status" className="rounded-card border border-error/40 p-4 text-sm">
          Your browser could not save studio progress. Keep this tab open and copy any notes you
          want to keep.
        </p>
      )}
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <section
          className="min-w-0 overflow-hidden rounded-card border border-border bg-surface"
          aria-label="Learning activity"
        >
          <div className="space-y-5 border-b border-border p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium uppercase tracking-widest text-accent-text">
                {mode.category} · about {mode.minutes} min
              </span>
              <Button variant="ghost" size="sm" onClick={() => setRestart(restart + 1)}>
                Start again
              </Button>
            </div>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="font-heading text-2xl">{mode.title}</h2>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">
                  {mode.description}
                </p>
              </div>
              <label className="block shrink-0 space-y-2 text-sm">
                <span className="block font-medium">Try another mode</span>
                <select
                  value={modeId}
                  onChange={(event) => switchMode(event.target.value)}
                  className="min-h-11 w-full rounded-control border border-control-border bg-background px-3 text-foreground sm:w-52"
                >
                  {["Understand", "Practice", "Apply"].map((category) => (
                    <optgroup key={category} label={category}>
                      {STUDIO_MODES.filter((item) => item.category === category).map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <div className="p-5 sm:p-7">
            <StudioActivity
              key={`${concept.id}:${modeId}:${restart}`}
              mode={modeId}
              concept={concept}
              draft={studio.data.drafts[`${concept.id}:${modeId}`]}
              onDraftChange={(draft) => studio.setDraft(concept.id, modeId, draft)}
              onResult={(outcome) => {
                studio.recordAttempt(concept.id, modeId, outcome);
                onActivityResult?.(modeId, outcome);
              }}
            />
          </div>
        </section>
        <aside className="min-w-0 space-y-5" aria-label="Your learning tools">
          <section className="rounded-card border border-border bg-surface p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-heading text-lg">Your notebook</h2>
              <span className="text-xs text-muted">
                {studio.ready ? "On this device" : "Loading…"}
              </span>
            </div>
            <label className="block space-y-2">
              <span className="text-sm text-muted">
                Connections, questions, and useful examples
              </span>
              <textarea
                rows={7}
                className={`${inputClass} text-sm`}
                disabled={!studio.ready}
                value={studio.data.notes[concept.id] ?? ""}
                maxLength={10000}
                onChange={(event) => studio.setNote(concept.id, event.target.value)}
                placeholder="The idea clicked when…"
              />
            </label>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Notes stay with this concept across all {STUDIO_MODES.length} modes. {modesTried}{" "}
              modes tried so far.
            </p>
          </section>
          <section className="rounded-card border border-border bg-surface p-5">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-accent-text">
              Refine your learning
            </p>
            <h2 className="font-heading text-lg">How was {mode.title.toLowerCase()}?</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Keep what helps. Your ratings and feedback build a shortlist in the studio.
            </p>
            <div
              className="my-4 flex flex-wrap gap-2"
              role="group"
              aria-label={`Rate ${mode.title}`}
            >
              {(
                [
                  ["keep", "Keep"],
                  ["tune", "Needs work"],
                  ["hide", "Hide"],
                ] as [ModeRating, string][]
              ).map(([rating, label]) => (
                <Button
                  key={rating}
                  size="sm"
                  variant={studio.data.ratings[modeId] === rating ? "primary" : "secondary"}
                  aria-pressed={studio.data.ratings[modeId] === rating}
                  disabled={!studio.ready}
                  onClick={() => studio.setRating(modeId, rating)}
                >
                  {label}
                </Button>
              ))}
            </div>
            <label className="block space-y-2">
              <span className="text-sm font-medium">What would make this mode better?</span>
              <textarea
                className={`${inputClass} text-sm`}
                rows={3}
                disabled={!studio.ready}
                maxLength={3000}
                value={studio.data.feedback[modeId] ?? ""}
                onChange={(event) => studio.setFeedback(modeId, event.target.value)}
                placeholder="More examples, fewer hints…"
              />
            </label>
          </section>
          <Link
            href={concept.lessonHref}
            className="block rounded-card border border-border p-5 transition-colors hover:bg-surface"
          >
            <span className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted">
              Go deeper
            </span>
            <span className="font-heading text-lg">Open the guided lesson →</span>
          </Link>
        </aside>
      </div>
      {!embedded && (
        <footer className="flex flex-col justify-between gap-4 border-t border-border pt-6 sm:flex-row sm:items-center">
          <p className="text-sm text-muted">Same idea. A different way to make it click.</p>
          {nextConcept ? (
            <Button
              asChild
              variant="secondary"
              className="max-w-full whitespace-normal text-center"
            >
              <Link href={studioHref(nextConcept.id, modeId)}>Next: {nextConcept.title} →</Link>
            </Button>
          ) : (
            <Button asChild variant="secondary">
              <Link href="/studio">Choose another concept →</Link>
            </Button>
          )}
        </footer>
      )}
    </div>
  );
}
