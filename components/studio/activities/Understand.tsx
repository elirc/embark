import { useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  CodePanel,
  CompleteButton,
  inputClass,
  useActivityDraft,
  type ActivityProps,
} from "./shared";

export function WalkthroughActivity({ concept, onResult }: ActivityProps) {
  const [step, setStep] = useState(0);
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent/15 font-heading text-xl text-accent-text">
          {step + 1}
        </span>
        <p className="text-sm text-muted">
          One idea at a time · {step + 1} of {concept.explanation.length}
        </p>
      </div>
      <p className="min-h-24 text-lg leading-relaxed" aria-live="polite">
        {concept.explanation[step]}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>
          Previous idea
        </Button>
        <Button
          variant="secondary"
          disabled={step === concept.explanation.length - 1}
          onClick={() => setStep(step + 1)}
        >
          Next idea
        </Button>
      </div>
      <CodePanel code={concept.code} />
      <details className="rounded-card border border-border p-4">
        <summary className="cursor-pointer font-medium">See the expected output</summary>
        <pre className="mt-4 overflow-x-auto whitespace-pre-wrap font-mono text-sm">
          {concept.output}
        </pre>
      </details>
      {step === concept.explanation.length - 1 && <CompleteButton onResult={onResult} />}
    </div>
  );
}

export function AnalogyActivity({ concept, onResult }: ActivityProps) {
  const [mapped, setMapped] = useState(false);
  return (
    <div className="space-y-6">
      <blockquote className="border-l-4 border-accent pl-5 text-xl leading-relaxed">
        {concept.analogy.story}
      </blockquote>
      <Button variant="secondary" aria-expanded={mapped} onClick={() => setMapped(!mapped)}>
        {mapped ? "Hide the connection" : "Connect it to the code"}
      </Button>
      {mapped && (
        <div className="space-y-5">
          <ul className="space-y-3">
            {concept.analogy.mapping.map((mapping, index) => (
              <li key={index} className="flex gap-3 rounded-card bg-background p-4">
                <span className="font-mono text-accent-text">0{index + 1}</span>
                <span className="leading-relaxed">{mapping}</span>
              </li>
            ))}
          </ul>
          <div className="rounded-card border border-border p-4">
            <h3 className="mb-2 font-medium">Where the analogy stops</h3>
            <p className="text-sm leading-relaxed text-muted">{concept.analogy.boundary}</p>
          </div>
          <CodePanel code={concept.code} />
          <CompleteButton onResult={onResult} />
        </div>
      )}
    </div>
  );
}

export function VisualActivity({ concept, onResult }: ActivityProps) {
  const [step, setStep] = useState(0);
  return (
    <div className="space-y-6">
      <p className="text-muted">
        Select a step to inspect the sequence. Follow the idea from start to finish.
      </p>
      <ol className="grid gap-3 sm:grid-cols-2">
        {concept.steps.map((item, index) => (
          <li key={index}>
            <button
              type="button"
              aria-label={`Step ${index + 1}: ${item.title}`}
              aria-pressed={step === index}
              onClick={() => setStep(index)}
              className={`flex h-full w-full items-center gap-3 rounded-card border p-4 text-left ${step === index ? "border-accent bg-accent/10" : "border-border hover:bg-background"}`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-control-border font-mono text-sm">
                {index + 1}
              </span>
              <span className="font-medium">{item.title}</span>
            </button>
          </li>
        ))}
      </ol>
      <div aria-live="polite" className="rounded-card bg-background p-5">
        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-accent-text">
          Step {step + 1} / {concept.steps.length}
        </p>
        <h3 className="mb-3 font-heading text-xl">{concept.steps[step].title}</h3>
        <p className="leading-relaxed">{concept.steps[step].detail}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>
          Previous step
        </Button>
        <Button
          variant="secondary"
          disabled={step === concept.steps.length - 1}
          onClick={() => setStep(step + 1)}
        >
          Next step
        </Button>
      </div>
      <CodePanel code={concept.code} />
      {step === concept.steps.length - 1 && <CompleteButton onResult={onResult} />}
    </div>
  );
}

export function CompareActivity({ concept, onResult, draft, onDraftChange }: ActivityProps) {
  const { current, update } = useActivityDraft({ draft, onDraftChange });
  const [revealed, setRevealed] = useState(false);
  return (
    <div className="space-y-6">
      <h3 className="font-heading text-xl">{concept.compare.title}</h3>
      <div className="grid min-w-0 gap-4 xl:grid-cols-2">
        <CodePanel code={concept.code} label="Approach A" />
        <CodePanel code={concept.compare.code} label="Approach B" />
      </div>
      <label className="block space-y-2">
        <span className="font-medium">What changed, and why might you choose one approach?</span>
        <textarea
          rows={4}
          maxLength={10000}
          className={inputClass}
          value={current.text}
          onChange={(event) => update({ ...current, text: event.target.value })}
          placeholder="Think about the output, readability, and tradeoffs…"
        />
      </label>
      <Button variant="secondary" disabled={!current.text.trim()} onClick={() => setRevealed(true)}>
        Compare with the explanation
      </Button>
      {revealed && (
        <div className="space-y-5">
          <p className="rounded-card bg-background p-5 leading-relaxed">
            {concept.compare.explanation}
          </p>
          <CompleteButton onResult={onResult} label="I compared the approaches" />
        </div>
      )}
    </div>
  );
}
