"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { selectCards, type CardFocus } from "@/lib/studio/cards";
import { RECALL_LABELS } from "@/lib/studio/modes";
import { useStudio } from "@/lib/studio/store";
import type { ConceptSummary } from "@/lib/studio/planner";
import type { StudioConcept } from "@/lib/studio/types";
import { CodePanel } from "./activities/shared";
import { BackLink } from "./BackLink";

/** Only the fields a deck renders: the page sends this for all concepts in its first load. */
export type FlashCard = Pick<ConceptSummary, "id" | "title" | "track"> &
  Pick<StudioConcept, "recall" | "code" | "output"> & {
    bug: Pick<StudioConcept["bug"], "code" | "prompt" | "explanation">;
  };
type Card = FlashCard;
const control =
  "mt-2 min-h-11 w-full rounded-control border border-control-border bg-surface px-3 py-2";

export function FlashcardDeck({
  concepts,
  tracks,
}: {
  concepts: Card[];
  tracks: { id: string; title: string }[];
}) {
  const studio = useStudio();
  const [topic, setTopic] = useState("all");
  const [focus, setFocus] = useState<CardFocus>("all");
  const [kind, setKind] = useState<"recall" | "predict" | "debug">("recall");
  const [count, setCount] = useState(6);
  const [seed, setSeed] = useState(0);
  const [queue, setQueue] = useState<{ card: Card; retry: boolean }[] | null>(null);
  const [position, setPosition] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [remembered, setRemembered] = useState(0);
  const [again, setAgain] = useState(0);
  const chosen = selectCards(concepts, studio.data, { topic, focus, count, seed });
  const current = queue?.[position];
  const active = !!current;
  const cardHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    cardHeading.current?.focus();
  }, [position, active, revealed]);
  function assess(recalled: boolean) {
    if (!current || !revealed) return;
    studio.recordAttempt(current.card.id, "recall", recalled ? "completed" : "revisit");
    if (recalled) setRemembered((v) => v + 1);
    else {
      setAgain((v) => v + 1);
      if (!current.retry) setQueue((value) => [...value!, { card: current.card, retry: true }]);
    }
    setPosition((v) => v + 1);
    setRevealed(false);
  }
  useEffect(() => {
    if (!current) return;
    const listener = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        target?.closest("input, textarea, select, button, a, [contenteditable=true]")
      )
        return;
      if (event.code === "Space") {
        event.preventDefault();
        setRevealed(true);
      }
      if (revealed && (event.key === "1" || event.key === "2")) {
        event.preventDefault();
        assess(event.key === "2");
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  });
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <BackLink href="/studio?tab=workshop">Study workshop</BackLink>
      <header>
        <p className="text-sm font-medium text-accent-text">Recall across ideas</p>
        <h1 className="mt-2 text-3xl font-bold">Flashcard decks</h1>
        <p className="mt-3 text-muted">
          Build a deck, retrieve the answer, then assess your recall. Cards marked “
          {RECALL_LABELS.again}” return once at the end. Results save as self-assessed recall; a
          reload starts a new deck.
        </p>
      </header>
      {studio.storageError && (
        <p role="alert">
          Your recall results could not be saved to this browser. Export a backup from My notebook.
        </p>
      )}
      {!queue ? (
        <section className="space-y-5 rounded-card border border-border bg-surface p-5">
          <h2 className="text-xl font-bold">Build your deck</h2>
          <fieldset disabled={!studio.ready} className="grid gap-4 sm:grid-cols-2">
            <legend className="sr-only">Deck options</legend>
            <label className="text-sm">
              Deck topic
              <select className={control} value={topic} onChange={(e) => setTopic(e.target.value)}>
                <option value="all">All topics</option>
                {tracks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              Deck focus
              <select
                className={control}
                value={focus}
                onChange={(e) => setFocus(e.target.value as CardFocus)}
              >
                <option value="all">Any concepts</option>
                <option value="new">Not tried yet</option>
                <option value="bookmarked">Bookmarked</option>
                <option value="revisit">Needs another look</option>
              </select>
            </label>
            <label className="text-sm">
              Card style
              <select
                className={control}
                value={kind}
                onChange={(e) => setKind(e.target.value as typeof kind)}
              >
                <option value="recall">Explain the concept</option>
                <option value="predict">Recall the output</option>
                <option value="debug">Explain the bug</option>
              </select>
            </label>
            <label className="text-sm">
              Cards per deck
              <select
                className={control}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
              >
                {[6, 12, 20].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          </fieldset>
          <p className="text-sm text-muted">{chosen.length} cards match your choices.</p>
          <div className="flex flex-wrap gap-3">
            <Button
              disabled={!studio.ready || !chosen.length}
              onClick={() => {
                setQueue(chosen.map((card) => ({ card, retry: false })));
                setPosition(0);
                setRevealed(false);
                setRemembered(0);
                setAgain(0);
              }}
            >
              Start deck
            </Button>
            <Button
              variant="secondary"
              disabled={!studio.ready}
              onClick={() => setSeed((v) => v + 1)}
            >
              Shuffle deck
            </Button>
          </div>
        </section>
      ) : current ? (
        <section
          className="space-y-5 rounded-card border border-border bg-surface p-5 sm:p-8"
          aria-label="Current flashcard"
        >
          <p className="text-sm text-muted" role="status">
            Card {position + 1} of {queue.length}
            {current.retry ? " · Second look" : ""}
          </p>
          <h2 ref={cardHeading} tabIndex={-1} className="text-2xl font-bold">
            {current.card.title}
          </h2>
          <p className="text-lg">
            {kind === "recall"
              ? current.card.recall.prompt
              : kind === "predict"
                ? "What does this program print?"
                : current.card.bug.prompt}
          </p>
          {kind !== "recall" && (
            <CodePanel
              code={kind === "predict" ? current.card.code : current.card.bug.code}
              label={kind === "predict" ? "Prediction card" : "Bug card"}
            />
          )}
          {!revealed ? (
            <>
              <p className="text-sm text-muted">Form an answer before turning the card.</p>
              <Button onClick={() => setRevealed(true)}>Reveal answer</Button>
            </>
          ) : (
            <>
              <div
                className="whitespace-pre-wrap rounded-card border border-border bg-background p-5"
                aria-label="Reference answer"
              >
                {kind === "recall"
                  ? current.card.recall.answer
                  : kind === "predict"
                    ? current.card.output
                    : current.card.bug.explanation}
              </div>
              <p className="text-sm text-muted">
                Self-assessment: did your answer capture the idea? This does not earn a
                checked-correct result.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button variant="secondary" onClick={() => assess(false)}>
                  {RECALL_LABELS.again} (1)
                </Button>
                <Button onClick={() => assess(true)}>{RECALL_LABELS.recalled} (2)</Button>
              </div>
            </>
          )}
          <p className="text-xs text-muted">
            Keyboard: Space reveals the answer, 1 marks {RECALL_LABELS.again}, 2 marks
            {RECALL_LABELS.recalled}. Shortcuts are inactive while a control has focus.
          </p>
          <Button variant="ghost" onClick={() => setQueue(null)}>
            End deck
          </Button>
        </section>
      ) : (
        <section className="space-y-4 rounded-card border border-border bg-surface p-6">
          <h2 className="text-2xl font-bold">Deck complete</h2>
          <p>
            {remembered} self-assessed recalls · {again} requests for another look across{" "}
            {queue.length} presentations.
          </p>
          <p className="text-sm text-muted">
            Revisit requests remain in your review history. A repeated card may appear in both
            counts.
          </p>
          <Button onClick={() => setQueue(null)}>Build another deck</Button>
          <Link href="/studio?tab=workshop&tool=mistakes" className="ml-4 inline-block underline">
            Reflect on tricky ideas
          </Link>
        </section>
      )}
    </div>
  );
}
