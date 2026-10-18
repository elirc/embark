import { useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  Checklist,
  CodePanel,
  Feedback,
  inputClass,
  useActivityDraft,
  type ActivityProps,
} from "./shared";

interface ClozeSlot {
  start: number;
  end: number;
  answer: string;
}

/** Pick actual code tokens, skipping comments and quoted text. No learner code is executed. */
export function makeClozeSlots(code: string): ClozeSlot[] {
  const candidates: (ClozeSlot & { score: number })[] = [];
  const tokens = code.matchAll(
    /\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|[A-Za-z_$][\w$]*|\d+(?:\.\d+)?/g,
  );
  for (const match of tokens) {
    const answer = match[0];
    if (/^(\/\/|\/\*|["'`])/.test(answer) || answer === "console") continue;
    const start = match.index ?? 0;
    const before = code.slice(0, start);
    const declaration = /\b(?:const|let|var|function|class)\s+$/.test(before);
    const keyword = /^(?:const|let|var|if|else|for|while|return|await|async|new|throw)$/.test(
      answer,
    );
    const property = /\.\s*$/.test(before);
    const score = declaration ? 100 : keyword ? 85 : property ? 65 : /^\d/.test(answer) ? 35 : 50;
    candidates.push({ start, end: start + answer.length, answer, score });
  }
  const selected: typeof candidates = [];
  for (const item of candidates.sort((a, b) => b.score - a.score || a.start - b.start)) {
    if (selected.some((slot) => slot.answer === item.answer)) continue;
    selected.push(item);
    if (selected.length === 2) break;
  }
  return selected
    .sort((a, b) => a.start - b.start)
    .map(({ start, end, answer }) => ({
      start,
      end,
      answer,
    }));
}

export function ClozeActivity({ concept, onResult }: ActivityProps) {
  const slots = makeClozeSlots(concept.code);
  const [answers, setAnswers] = useState<string[]>(() => slots.map(() => ""));
  const [result, setResult] = useState<boolean | null>(null);
  const [revealed, setRevealed] = useState(false);
  if (slots.length === 0) {
    return <p className="text-muted">This example has no code tokens to restore.</p>;
  }
  const codeParts = [];
  let cursor = 0;
  for (const [index, slot] of slots.entries()) {
    codeParts.push(concept.code.slice(cursor, slot.start));
    codeParts.push(
      <input
        key={slot.start}
        aria-label={`Missing code token ${index + 1} of ${slots.length}`}
        aria-invalid={result === false && answers[index].trim() !== slot.answer}
        autoCapitalize="off"
        autoComplete="off"
        spellCheck={false}
        value={answers[index]}
        disabled={result === true || revealed}
        onChange={(event) => {
          const next = [...answers];
          next[index] = event.target.value;
          setAnswers(next);
          setResult(null);
        }}
        style={{ width: `${Math.min(Math.max(slot.answer.length + 2, 7), 20)}ch` }}
        className="mx-1 inline-block rounded-control border border-control-border bg-surface px-1 py-0.5 font-mono text-code text-foreground focus:outline-2 focus:outline-accent"
      />,
    );
    cursor = slot.end;
  }
  codeParts.push(concept.code.slice(cursor));
  return (
    <div className="space-y-6">
      <p className="leading-relaxed text-muted">
        Restore the missing tokens from the worked example. This checks an exact reference match;
        other valid code may use different names. Use Tab to reach each blank.
      </p>
      <figure className="min-w-0 overflow-hidden rounded-card border border-border bg-background">
        <figcaption className="border-b border-border px-4 py-2 text-xs font-medium uppercase tracking-wider text-muted">
          Complete the example
        </figcaption>
        <pre
          tabIndex={0}
          aria-label="Code with missing tokens"
          className="max-h-[32rem] overflow-auto p-4 font-mono text-code leading-8"
        >
          <code>{codeParts}</code>
        </pre>
      </figure>
      <div className="flex flex-wrap gap-3">
        <Button
          disabled={answers.some((answer) => !answer.trim()) || result === true || revealed}
          onClick={() => {
            const correct = slots.every((slot, index) => answers[index].trim() === slot.answer);
            setResult(correct);
            onResult(correct ? "correct" : "incorrect");
          }}
        >
          Check missing tokens
        </Button>
        <Button variant="secondary" disabled={revealed} onClick={() => setRevealed(true)}>
          Reveal reference
        </Button>
      </div>
      {result !== null && (
        <Feedback correct={result}>
          {result
            ? "All missing tokens match the reference example."
            : "Some tokens differ from the reference. Revisit the declaration and how the value is used, then try again."}
        </Feedback>
      )}
      {revealed && (
        <div className="space-y-2">
          <CodePanel code={concept.code} label="Reference answer" />
          <p className="text-sm text-muted">
            Revealing the reference does not earn a correct attempt.
          </p>
        </div>
      )}
    </div>
  );
}

function SelfReview({
  draft,
  onDraftChange,
  onResult,
  items,
  label,
}: Pick<ActivityProps, "draft" | "onDraftChange" | "onResult"> & {
  items: string[];
  label: string;
}) {
  const { current, update } = useActivityDraft({ draft, onDraftChange });
  const [recorded, setRecorded] = useState(false);
  const allCovered = items.every((_, index) => current.checks.includes(index));
  return (
    <div className="space-y-4">
      <Checklist
        items={items}
        checked={current.checks}
        onChange={(checks) => update({ ...current, checks })}
        label={label}
      />
      <p className="text-sm text-muted">
        {current.checks.length} of {items.length} points covered by your own assessment. Your
        writing is not automatically graded.
      </p>
      <Button
        disabled={recorded}
        onClick={() => {
          setRecorded(true);
          onResult(allCovered ? "completed" : "revisit");
        }}
      >
        Record my self-assessment
      </Button>
      {recorded && (
        <Feedback>
          {allCovered
            ? "Recorded as a self-assessed completion."
            : "Marked for another look. Revise your draft when you return."}
        </Feedback>
      )}
    </div>
  );
}

/**
 * The Socratic mode's second question names the concept's first step. Step titles are
 * imperatives ("Identify the input") with their own capitals ("Match ID"), so the title is quoted
 * whole instead of lowercased into the sentence ("why does identify the input matter").
 */
export function socraticStep(concept: { steps: readonly { title: string }[] }): string {
  const title = concept.steps[0]?.title.trim();
  return title ? `the step “${title}”` : "the first step";
}

export function SocraticActivity({ concept, onResult, draft, onDraftChange }: ActivityProps) {
  const { current, update } = useActivityDraft({ draft, onDraftChange });
  const [stage, setStage] = useState(0);
  const prompts = [
    `Predict: what will this example output? What in the code led you there?`,
    `Explain: why does ${socraticStep(concept)} matter to the result? Trace one value through the code.`,
    `Probe: what small change or edge case might alter the result? What would you expect then?`,
  ];
  return (
    <div className="space-y-6">
      <CodePanel code={concept.code} label="Reason through this example" />
      <p className="text-xs font-medium uppercase tracking-wider text-accent-text">
        Question {stage + 1} of {prompts.length}
      </p>
      <h3 className="font-heading text-xl">{prompts[stage]}</h3>
      <label className="block space-y-2">
        <span className="font-medium">Your running explanation</span>
        <textarea
          className={inputClass}
          rows={7}
          maxLength={10000}
          value={current.text}
          onChange={(event) => update({ ...current, text: event.target.value })}
          placeholder="Write the prediction, then add your reason and an edge case as the questions appear."
        />
      </label>
      <p className="text-sm text-muted">
        Keep all three answers in this draft. It saves on this device.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" disabled={stage === 0} onClick={() => setStage(stage - 1)}>
          Previous question
        </Button>
        <Button
          disabled={stage === prompts.length - 1 || !current.text.trim()}
          onClick={() => setStage(stage + 1)}
        >
          Next question
        </Button>
      </div>
      {stage === prompts.length - 1 && current.text.trim() && (
        <div className="space-y-5">
          <details className="rounded-card border border-border p-4">
            <summary className="cursor-pointer font-medium">
              Compare with the worked reasoning
            </summary>
            <p className="mt-3 leading-relaxed">{concept.question.explanation}</p>
            <p className="mt-2 text-sm text-muted">Expected output: {concept.output}</p>
          </details>
          <SelfReview
            draft={current}
            onDraftChange={update}
            onResult={onResult}
            items={[
              "I predicted the original result before opening the worked reasoning.",
              "I explained the steps that lead to that result.",
              "I described a changed input or edge case and its expected effect.",
            ]}
            label="Review your three answers"
          />
        </div>
      )}
    </div>
  );
}

export function ConnectionsActivity({ concept, onResult, draft, onDraftChange }: ActivityProps) {
  const { current, update } = useActivityDraft({ draft, onDraftChange });
  const [review, setReview] = useState(false);
  return (
    <div className="space-y-6">
      <CodePanel code={concept.code} />
      <blockquote className="border-l-4 border-accent pl-5 text-lg leading-relaxed">
        {concept.analogy.story}
      </blockquote>
      <label className="block space-y-2">
        <span className="font-medium">
          Map the analogy to two pieces of code. Where does it stop fitting?
        </span>
        <textarea
          className={inputClass}
          rows={7}
          maxLength={10000}
          value={current.text}
          onChange={(event) => update({ ...current, text: event.target.value })}
          placeholder="In the story, ... corresponds to ... in the code. This analogy breaks when ..."
        />
      </label>
      <Button variant="secondary" disabled={!current.text.trim()} onClick={() => setReview(true)}>
        Inspect the reference mapping
      </Button>
      {review && (
        <div className="space-y-5">
          <ul className="list-disc space-y-2 pl-6 text-sm leading-relaxed">
            {concept.analogy.mapping.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
          <p className="rounded-card border border-border p-4 text-sm leading-relaxed">
            <strong>Boundary: </strong>
            {concept.analogy.boundary}
          </p>
          <SelfReview
            draft={current}
            onDraftChange={update}
            onResult={onResult}
            items={[
              "I connected an element of the story to a specific part of the code.",
              "I identified a second useful connection or concept.",
              "I explained a case where the analogy is misleading.",
            ]}
            label="Check your concept map"
          />
        </div>
      )}
    </div>
  );
}

export function TransferActivity({ concept, onResult, draft, onDraftChange }: ActivityProps) {
  const { current, update } = useActivityDraft({ draft, onDraftChange });
  const [review, setReview] = useState(false);
  return (
    <div className="space-y-6">
      <div className="rounded-card border border-border bg-background p-5">
        <p className="text-xs font-medium uppercase tracking-wider text-accent-text">
          Original brief
        </p>
        <h3 className="mt-2 font-heading text-xl">{concept.build.title}</h3>
        <p className="mt-2 leading-relaxed">{concept.build.brief}</p>
      </div>
      <div className="rounded-card border border-accent/40 bg-accent/5 p-5">
        <p className="text-xs font-medium uppercase tracking-wider text-accent-text">
          Changed requirement
        </p>
        <p className="mt-2 text-lg leading-relaxed">{concept.build.extension}</p>
      </div>
      <label className="block space-y-2">
        <span className="font-medium">Plan the change and write two test cases</span>
        <span className="block text-sm text-muted">
          Describe what you would change, one ordinary input and expected result, and one edge case.
        </span>
        <textarea
          className={inputClass}
          rows={9}
          maxLength={10000}
          value={current.text}
          onChange={(event) => update({ ...current, text: event.target.value })}
          placeholder={
            "Plan:\n\nOrdinary test (input → expected):\n\nEdge test (input → expected):"
          }
        />
      </label>
      <Button variant="secondary" disabled={!current.text.trim()} onClick={() => setReview(true)}>
        Review the transfer plan
      </Button>
      {review && (
        <div className="space-y-5">
          <p className="text-sm text-muted">
            Compare your plan with the original acceptance criteria, then judge your own tests. This
            activity does not run or grade your code.
          </p>
          <ul className="list-disc space-y-2 pl-6 text-sm leading-relaxed">
            {concept.build.checklist.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
          <SelfReview
            draft={current}
            onDraftChange={update}
            onResult={onResult}
            items={[
              "My plan preserves the original requirements and explains the new change.",
              "My ordinary test names an input and the result I expect.",
              "My edge test covers a boundary or failure case with an expected result.",
            ]}
            label="Check your plan and tests"
          />
        </div>
      )}
    </div>
  );
}
