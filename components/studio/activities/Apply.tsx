import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  Checklist,
  CompleteButton,
  inputClass,
  useActivityDraft,
  type ActivityProps,
} from "./shared";

export function ExplainActivity({
  concept,
  onResult,
  draft,
  onDraftChange,
  interview = false,
}: ActivityProps & { interview?: boolean }) {
  const material = interview ? concept.interview : concept.teach;
  const { current, update } = useActivityDraft({ draft, onDraftChange });
  const [review, setReview] = useState(false);
  return (
    <div className="space-y-6">
      <p className="font-heading text-xl leading-relaxed">{material.prompt}</p>
      <p className="text-sm leading-relaxed text-muted">
        {interview
          ? "Think out loud: state your approach, give an example, then discuss the tradeoffs."
          : "Imagine you are explaining this to a friend. Use your own words and one concrete example."}
      </p>
      <label className="block space-y-2">
        <span className="font-medium">
          {interview ? "Your interview answer" : "Your explanation"}
        </span>
        <textarea
          className={inputClass}
          rows={7}
          maxLength={10000}
          value={current.text}
          onChange={(event) => update({ ...current, text: event.target.value })}
          placeholder="Start with the main idea…"
        />
      </label>
      <p className="text-xs text-muted">
        Your draft saves on this device. You can also copy it into your concept notebook.
      </p>
      <Button variant="secondary" disabled={!current.text.trim()} onClick={() => setReview(true)}>
        Review against the checklist
      </Button>
      {review && (
        <div className="space-y-6">
          <Checklist
            items={material.rubric}
            checked={current.checks}
            onChange={(checks) => update({ ...current, checks })}
            label="Check the ideas your answer covers"
          />
          <p className="text-sm text-muted">
            {current.checks.length} of {material.rubric.length} ideas covered in your
            self-assessment. Revise your answer as needed; no automated writing score is assigned.
          </p>
          {interview && (
            <div className="rounded-card border border-accent/40 bg-accent/5 p-5">
              <h3 className="mb-2 font-medium">Follow-up question</h3>
              <p className="leading-relaxed">{concept.interview.followUp}</p>
              <label className="mt-4 block space-y-2">
                <span className="text-sm">Your follow-up response (optional)</span>
                <textarea rows={3} className={inputClass} />
              </label>
            </div>
          )}
          <CompleteButton onResult={onResult} label="Record my self-assessment" />
        </div>
      )}
    </div>
  );
}

export function BuildActivity({ concept, onResult, draft, onDraftChange }: ActivityProps) {
  const { current, update } = useActivityDraft({ draft, onDraftChange });
  return (
    <div className="space-y-6">
      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-widest text-accent-text">
          Your next small build
        </p>
        <h3 className="font-heading text-2xl">{concept.build.title}</h3>
      </div>
      <p className="text-lg leading-relaxed">{concept.build.brief}</p>
      <Button asChild>
        <Link href="/playground" target="_blank" rel="noopener noreferrer">
          Open playground ↗
        </Link>
      </Button>
      <p className="text-sm text-muted">
        Opens an empty playground in a new tab so you can keep this brief beside your code.
      </p>
      <Checklist
        items={concept.build.checklist}
        checked={current.checks}
        onChange={(checks) => update({ ...current, checks })}
        label="Acceptance checklist"
      />
      <div className="rounded-card border border-border bg-background p-5">
        <h4 className="mb-2 font-medium">Stretch the idea</h4>
        <p className="leading-relaxed text-muted">{concept.build.extension}</p>
      </div>
      {current.checks.length === concept.build.checklist.length ? (
        <CompleteButton onResult={onResult} label="Record my completed build" />
      ) : (
        <p className="text-sm text-muted">
          Check each requirement when you have verified it in your build. Completion is
          self-assessed.
        </p>
      )}
    </div>
  );
}
