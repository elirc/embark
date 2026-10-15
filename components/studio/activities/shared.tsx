import { useState } from "react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import type { StudioAttempt, StudioConcept, StudioDraft } from "@/lib/studio/types";

export interface ActivityProps {
  concept: StudioConcept;
  onResult: (outcome: StudioAttempt["outcome"]) => void;
  draft?: StudioDraft;
  onDraftChange?: (draft: StudioDraft) => void;
}

export const inputClass =
  "w-full rounded-control border border-control-border bg-background p-3 text-foreground placeholder:text-muted";

export function useActivityDraft({
  draft,
  onDraftChange,
}: Pick<ActivityProps, "draft" | "onDraftChange">) {
  const [current, setCurrent] = useState<StudioDraft>(() => draft ?? { text: "", checks: [] });
  const [previousDraft, setPreviousDraft] = useState(draft);
  // Local input updates immediately; a later storage hydration can still restore its draft.
  if (previousDraft !== draft) {
    setPreviousDraft(draft);
    setCurrent(draft ?? { text: "", checks: [] });
  }
  function update(next: StudioDraft) {
    setCurrent(next);
    onDraftChange?.(next);
  }
  return { current, update };
}

export function CodePanel({ code, label = "Worked example" }: { code: string; label?: string }) {
  return (
    <figure className="min-w-0 overflow-hidden rounded-card border border-border bg-background">
      <figcaption className="border-b border-border px-4 py-2 text-xs font-medium uppercase tracking-wider text-muted">
        {label}
      </figcaption>
      <pre
        tabIndex={0}
        aria-label={label}
        className="max-h-[32rem] overflow-auto p-4 font-mono text-code leading-7"
      >
        <code>{code}</code>
      </pre>
    </figure>
  );
}

export function Feedback({ correct, children }: { correct?: boolean; children: ReactNode }) {
  return (
    <div
      role="status"
      className={`rounded-card border p-4 leading-relaxed ${correct === false ? "border-error/40 bg-error/5" : "border-success/40 bg-success/5"}`}
    >
      {children}
    </div>
  );
}

export function CompleteButton({
  onResult,
  label = "Mark as studied",
}: {
  onResult: ActivityProps["onResult"];
  label?: string;
}) {
  const [done, setDone] = useState(false);
  return (
    <div className="space-y-3">
      <Button
        disabled={done}
        onClick={() => {
          setDone(true);
          onResult("completed");
        }}
      >
        {done ? "Session recorded" : label}
      </Button>
      {done && (
        <Feedback>
          Recorded as a self-assessed completion. Keep experimenting with how you learn.
        </Feedback>
      )}
    </div>
  );
}

export function Checklist({
  items,
  checked,
  onChange,
  label,
}: {
  items: string[];
  checked: number[];
  onChange: (next: number[]) => void;
  label: string;
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-3 font-medium">{label}</legend>
      {items.map((item, index) => (
        <label
          key={index}
          className="flex cursor-pointer items-start gap-3 rounded-card border border-border p-3 text-sm leading-relaxed"
        >
          <input
            type="checkbox"
            checked={checked.includes(index)}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...checked, index]
                  : checked.filter((value) => value !== index),
              )
            }
            className="mt-1 h-4 w-4 shrink-0 accent-accent"
          />
          <span>{item}</span>
        </label>
      ))}
    </fieldset>
  );
}
