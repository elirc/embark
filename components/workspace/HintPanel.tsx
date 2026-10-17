"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { HighlightedCode } from "@/lib/mdx/highlight-client";
import { looksLikeCode, renderInline } from "@/lib/mdx/inline";
import { getAssistantProvider, type AssistantContext } from "@/lib/workspace/assistant";

/**
 * Three hints revealed one at a time, free (SPEC 5.8), and "Show solution", which halves the
 * XP of the item and is recorded by the caller. After three failed attempts the hint button is
 * outlined in the accent colour and a line suggests it (SPEC 5.7).
 *
 * The AI-tutor extension point lives here: when an `AssistantProvider` other than the no-op is
 * registered, an "Ask the assistant" button appears. With the default no-op nothing renders.
 */
export function HintPanel({
  hints,
  failedAttempts,
  solutionShown,
  onShowSolution,
  solutionLabel = "Show solution",
  confirmSolution = true,
  assistantContext,
  resetKey,
}: {
  hints: readonly string[];
  failedAttempts: number;
  solutionShown: boolean;
  onShowSolution?: () => void;
  solutionLabel?: string;
  /**
   * False when the caller asks for confirmation itself (the project workspace: its toolbar and
   * this button share one "Reveal the solution?" dialog, review pass).
   */
  confirmSolution?: boolean;
  assistantContext?: () => AssistantContext;
  /** Change to start over (another task or exercise). */
  resetKey: string;
}) {
  const [shownFor, setShownFor] = useState({ key: resetKey, count: 0 });
  const shown = shownFor.key === resetKey ? shownFor.count : 0;
  const [confirming, setConfirming] = useState(false);
  const headingId = useId();
  const stuck = failedAttempts >= 3 && shown < hints.length;

  return (
    <section aria-labelledby={headingId} className="space-y-3" data-testid="hint-panel">
      <h3 id={headingId} className="text-base font-bold">
        Hints
      </h3>
      <ol className="space-y-2" aria-live="polite" data-testid="hint-list">
        {hints.slice(0, shown).map((hint, i) => (
          <li
            key={i}
            className="rounded-card border border-border bg-surface p-3 text-sm"
            data-testid="hint"
          >
            <p className="mb-1 font-medium text-muted">Hint {i + 1}</p>
            {looksLikeCode(hint) ? (
              <HighlightedCode code={hint} className="!p-2" />
            ) : (
              <p>{renderInline(hint)}</p>
            )}
          </li>
        ))}
      </ol>
      {stuck ? (
        <p className="text-sm" role="status">
          Stuck? Hints are free, and they never cost XP.
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {shown < hints.length ? (
          <Button
            variant="secondary"
            size="sm"
            className={stuck ? "ring-2 ring-accent ring-offset-2 ring-offset-background" : ""}
            data-prominent={stuck ? "true" : "false"}
            onClick={() => setShownFor({ key: resetKey, count: shown + 1 })}
          >
            {shown === 0 ? "Show a hint" : "Show the next hint"}
            <span className="text-muted">
              ({shown + 1} of {hints.length})
            </span>
          </Button>
        ) : null}
        {onShowSolution && !solutionShown ? (
          <Button
            variant="ghost"
            size="sm"
            // Alone (every hint shown), the label lines up with the hint cards above.
            className={shown < hints.length ? "" : "-ml-3"}
            onClick={() => (confirmSolution ? setConfirming(true) : onShowSolution())}
          >
            {solutionLabel}
          </Button>
        ) : null}
      </div>
      {onShowSolution && confirmSolution ? (
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title="Show the solution?"
          description="You can still finish it afterwards, but it will earn half the XP. Hints stay free."
          confirmLabel={solutionLabel}
          onConfirm={onShowSolution}
        />
      ) : null}
      {assistantContext ? <AssistantHint context={assistantContext} resetKey={resetKey} /> : null}
    </section>
  );
}

/** The off-by-default AI tutor slot (SPEC 3, 5.8): renders nothing with the no-op provider. */
function AssistantHint({
  context,
  resetKey,
}: {
  context: () => AssistantContext;
  resetKey: string;
}) {
  const provider = getAssistantProvider();
  const [answer, setAnswer] = useState<{ key: string; text: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  if (provider.id === "noop") return null;
  return (
    <div className="space-y-2">
      <Button
        variant="ghost"
        size="sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            setAnswer({ key: resetKey, text: await provider.suggestHint(context()) });
          } finally {
            setBusy(false);
          }
        }}
      >
        Ask the assistant
      </Button>
      {answer?.text && answer.key === resetKey ? (
        <p className="text-sm" aria-live="polite">
          {answer.text}
        </p>
      ) : null}
    </div>
  );
}
