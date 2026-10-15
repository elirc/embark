import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { stableShuffle } from "@/lib/studio/shuffle";
import {
  Checklist,
  CodePanel,
  Feedback,
  inputClass,
  useActivityDraft,
  type ActivityProps,
} from "./shared";

function Review({ onResult, points }: { onResult: ActivityProps["onResult"]; points: string[] }) {
  const [checked, setChecked] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  return (
    <div className="space-y-4">
      <fieldset disabled={done}>
        <Checklist
          items={points}
          checked={checked}
          onChange={setChecked}
          label="Self-assessment: review your draft"
        />
      </fieldset>
      <p className="text-sm text-muted">
        Your writing is not automatically graded. These checks are your own assessment.
      </p>
      <Button
        disabled={done}
        onClick={() => {
          setDone(true);
          onResult(checked.length === points.length ? "completed" : "revisit");
        }}
      >
        Record my self-assessment
      </Button>
      {done && (
        <Feedback>
          {checked.length === points.length
            ? "Self-assessed completion recorded."
            : "Marked for another look."}
        </Feedback>
      )}
    </div>
  );
}

function DraftField({
  label,
  value,
  onChange,
  rows = 5,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  rows?: number;
}) {
  return (
    <label className="block space-y-2">
      <span className="font-medium">{label}</span>
      <textarea
        className={inputClass}
        rows={rows}
        maxLength={10000}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

/** Checked matching is based only on authored titles and details. */
export function StepMatchActivity({ concept, onResult }: ActivityProps) {
  const [answers, setAnswers] = useState<number[]>(() => concept.steps.map(() => -1));
  const [result, setResult] = useState<boolean | null>(null);
  const [revealed, setRevealed] = useState(false);
  const choices = stableShuffle(
    concept.steps.map((step, index) => ({ ...step, index })),
    `${concept.id}:stepmatch`,
  );
  return (
    <div className="space-y-5">
      <p className="text-muted">
        Match each named step to what it does. Choose from the shuffled detail list.
      </p>
      {concept.steps.map((step, index) => (
        <label key={index} className="block space-y-2 rounded-card border border-border p-3">
          <span className="font-medium">
            {index + 1}. {step.title}
          </span>
          <select
            aria-label={`Detail for ${step.title}`}
            className={inputClass}
            value={answers[index]}
            disabled={revealed || result === true}
            onChange={(event) => {
              const next = [...answers];
              next[index] = Number(event.target.value);
              setAnswers(next);
              setResult(null);
            }}
          >
            <option value={-1}>Choose a detail</option>
            {choices.map((choice) => (
              <option key={choice.index} value={choice.index}>
                {choice.detail}
              </option>
            ))}
          </select>
        </label>
      ))}
      <div className="flex flex-wrap gap-3">
        <Button
          disabled={answers.includes(-1) || revealed || result === true}
          onClick={() => {
            const correct = answers.every((answer, index) => answer === index);
            setResult(correct);
            onResult(correct ? "correct" : "incorrect");
          }}
        >
          Check matches
        </Button>
        <Button variant="secondary" disabled={revealed} onClick={() => setRevealed(true)}>
          Reveal step mapping
        </Button>
      </div>
      {result !== null && (
        <Feedback correct={result}>
          {result
            ? "Every step matches its authored detail."
            : "Some details are paired with the wrong step. Adjust the choices and try again."}
        </Feedback>
      )}
      {revealed && (
        <div className="rounded-card border border-border p-4">
          <ol className="list-decimal space-y-2 pl-5">
            {concept.steps.map((step, index) => (
              <li key={index}>
                <strong>{step.title}:</strong> {step.detail}
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-muted">
            Revealing the mapping does not earn a correct attempt.
          </p>
        </div>
      )}
    </div>
  );
}

export function ReasonOrderActivity({ concept, onResult }: ActivityProps) {
  const [items, setItems] = useState(() =>
    stableShuffle(
      concept.steps.map((step, id) => ({ ...step, id })),
      `${concept.id}:reasonorder`,
    ),
  );
  const [result, setResult] = useState<boolean | null>(null);
  const [revealed, setRevealed] = useState(false);
  function move(index: number, offset: number) {
    const next = [...items];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    setItems(next);
    setResult(null);
  }
  return (
    <div className="space-y-5">
      <p className="text-muted">
        Put the authored reasoning steps in sequence. Use the up and down buttons with a pointer or
        keyboard.
      </p>
      <ol className="space-y-2">
        {items.map((item, index) => (
          <li
            key={item.id}
            className="flex items-center gap-3 rounded-card border border-border p-3"
          >
            <span className="min-w-0 flex-1">
              <strong>{item.title}</strong>
              <span className="block text-sm text-muted">{item.detail}</span>
            </span>
            <div className="flex shrink-0 gap-1">
              <Button
                variant="secondary"
                size="sm"
                aria-label={`Move reasoning step ${index + 1} up`}
                disabled={index === 0 || revealed || result === true}
                onClick={() => move(index, -1)}
              >
                ↑
              </Button>
              <Button
                variant="secondary"
                size="sm"
                aria-label={`Move reasoning step ${index + 1} down`}
                disabled={index === items.length - 1 || revealed || result === true}
                onClick={() => move(index, 1)}
              >
                ↓
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-3">
        <Button
          disabled={revealed || result === true}
          onClick={() => {
            const correct = items.every((item, index) => item.id === index);
            setResult(correct);
            onResult(correct ? "correct" : "incorrect");
          }}
        >
          Check reasoning order
        </Button>
        <Button variant="secondary" disabled={revealed} onClick={() => setRevealed(true)}>
          Reveal reasoning order
        </Button>
      </div>
      {result !== null && (
        <Feedback correct={result}>
          {result
            ? "The sequence matches the authored reasoning."
            : "The sequence differs. Move a step and try again."}
        </Feedback>
      )}
      {revealed && (
        <div className="rounded-card border border-border p-4">
          <ol className="list-decimal pl-5">
            {concept.steps.map((step, index) => (
              <li key={index}>{step.title}</li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-muted">
            Revealing the sequence does not earn a correct attempt.
          </p>
        </div>
      )}
    </div>
  );
}

export function SummaryActivity({ concept, onResult, draft, onDraftChange }: ActivityProps) {
  const { current, update } = useActivityDraft({ draft, onDraftChange });
  const [revealed, setRevealed] = useState(false);
  return (
    <div className="space-y-5">
      <p className="text-muted">
        Close the source and explain “{concept.title}” from memory. Include a use case and a limit.
      </p>
      <DraftField
        label="Your closed-book summary"
        value={current.text}
        onChange={(text) => update({ ...current, text })}
      />
      <Button variant="secondary" disabled={!current.text.trim()} onClick={() => setRevealed(true)}>
        Compare with source
      </Button>
      {revealed && (
        <div className="space-y-4">
          <div className="rounded-card border border-border p-4">
            <h3 className="font-medium">Source explanation</h3>
            {concept.explanation.map((part, index) => (
              <p className="mt-2" key={index}>
                {part}
              </p>
            ))}
            <p className="mt-3 text-sm text-muted">Boundary: {concept.analogy.boundary}</p>
          </div>
          <Review
            onResult={onResult}
            points={[
              "I explained the main idea in my own words.",
              "I gave a concrete use case.",
              "I named a limit or exception.",
            ]}
          />
        </div>
      )}
    </div>
  );
}

export function AnnotateActivity({ concept, onResult, draft, onDraftChange }: ActivityProps) {
  const { current, update } = useActivityDraft({ draft, onDraftChange });
  const lines = concept.code
    .split("\n")
    .map((text, index) => ({ text, number: index + 1 }))
    .filter(({ text }) => text.trim().length > 0);
  const [line, setLine] = useState(() => lines[0]?.number ?? 1);
  const [review, setReview] = useState(false);
  return (
    <div className="space-y-5">
      <p className="text-muted">
        Select a line. Explain its role and how it changes the result. Include its line number in
        your saved annotation.
      </p>
      <fieldset className="space-y-2">
        <legend className="font-medium">Line to annotate</legend>
        {lines.map(({ text, number }) => (
          <label key={number} className="flex gap-3 rounded-card border border-border p-3">
            <input
              type="radio"
              name="annotation-line"
              checked={line === number}
              onChange={() => setLine(number)}
            />
            <code className="min-w-0 overflow-x-auto whitespace-pre text-sm">
              {number}. {text}
            </code>
          </label>
        ))}
      </fieldset>
      <DraftField
        label="Annotation"
        value={current.text}
        onChange={(text) => update({ ...current, text })}
      />
      <Button variant="secondary" disabled={!current.text.trim()} onClick={() => setReview(true)}>
        Review the example
      </Button>
      {review && (
        <div className="space-y-4">
          <CodePanel code={concept.code} />
          <p className="rounded-card border border-border p-4">
            Expected output: <code>{concept.output}</code>
          </p>
          <Review
            onResult={onResult}
            points={[
              "I named the chosen line in my annotation.",
              "I explained its effect on a value or control flow.",
              "I connected it to the expected output.",
            ]}
          />
        </div>
      )}
    </div>
  );
}

export function CounterexampleActivity({ concept, onResult, draft, onDraftChange }: ActivityProps) {
  const { current, update } = useActivityDraft({ draft, onDraftChange });
  const [phase, setPhase] = useState(0);
  return (
    <div className="space-y-5">
      <blockquote className="border-l-4 border-accent pl-4">{concept.analogy.story}</blockquote>
      <p>Challenge this explanation with a case where it might mislead someone.</p>
      <DraftField
        label="Counterexample and your revised rule"
        value={current.text}
        onChange={(text) => update({ ...current, text })}
        rows={7}
      />
      {phase === 0 && (
        <Button disabled={!current.text.trim()} onClick={() => setPhase(1)}>
          Inspect the boundary
        </Button>
      )}
      {phase === 1 && (
        <div className="space-y-4">
          <p className="rounded-card border border-border p-4">
            <strong>Authored boundary:</strong> {concept.analogy.boundary}
          </p>
          <p className="text-sm text-muted">
            Revise your draft if this boundary changes your rule.
          </p>
          <Button onClick={() => setPhase(2)}>Compare my revised rule</Button>
        </div>
      )}
      {phase === 2 && (
        <Review
          onResult={onResult}
          points={[
            "I described a concrete counterexample.",
            "I explained why the original rule fails there.",
            "I revised the rule to handle that case.",
          ]}
        />
      )}
    </div>
  );
}

export function TestCaseActivity({ concept, onResult, draft, onDraftChange }: ActivityProps) {
  const { current, update } = useActivityDraft({ draft, onDraftChange });
  const [review, setReview] = useState(false);
  return (
    <div className="space-y-5">
      <div className="rounded-card border border-border p-4">
        <h3 className="font-medium">Build under test: {concept.build.title}</h3>
        <p className="mt-2">{concept.build.brief}</p>
        <ul className="mt-3 list-disc pl-5">
          {concept.build.checklist.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      </div>
      <p className="text-sm text-muted">
        Write each test with its setup, action, and expected result. Keep all three cases in the
        saved draft.
      </p>
      <DraftField
        label="Normal case, boundary case, and surprising case"
        value={current.text}
        onChange={(text) => update({ ...current, text })}
        rows={9}
      />
      <Button variant="secondary" disabled={!current.text.trim()} onClick={() => setReview(true)}>
        Review test coverage
      </Button>
      {review && (
        <Review
          onResult={onResult}
          points={[
            "I included a normal case with an expected result.",
            "I included a boundary case.",
            "I included a surprising or failure case.",
            "My tests check the build criteria.",
          ]}
        />
      )}
    </div>
  );
}

export function DebugJournalActivity({ concept, onResult, draft, onDraftChange }: ActivityProps) {
  const { current, update } = useActivityDraft({ draft, onDraftChange });
  const [stage, setStage] = useState(0);
  const prompts = [
    "1. Symptom: what happens, and what did you expect?",
    "2. Hypothesis: which assumption is likely wrong?",
    "3. Repair: what would you change?",
    "4. Verification: how would you know the fix works?",
  ];
  return (
    <div className="space-y-5">
      <CodePanel code={concept.bug.code} label="Buggy example" />
      <p>{concept.bug.prompt}</p>
      <p className="text-sm font-medium">{prompts[stage]}</p>
      <DraftField
        label="Debugging journal (keep all four stages here)"
        value={current.text}
        onChange={(text) => update({ ...current, text })}
        rows={8}
      />
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" disabled={stage === 0} onClick={() => setStage(stage - 1)}>
          Previous stage
        </Button>
        <Button
          disabled={stage === prompts.length - 1 || !current.text.trim()}
          onClick={() => setStage(stage + 1)}
        >
          Next stage
        </Button>
      </div>
      {stage === prompts.length - 1 && current.text.trim() && (
        <div className="space-y-4">
          <details className="rounded-card border border-border p-4">
            <summary className="cursor-pointer font-medium">Open authored diagnosis</summary>
            <p className="mt-3">{concept.bug.explanation}</p>
          </details>
          <Review
            onResult={onResult}
            points={[
              "I recorded the symptom and expected behavior.",
              "I stated a testable hypothesis.",
              "I proposed a repair.",
              "I described a verification test.",
            ]}
          />
        </div>
      )}
    </div>
  );
}

export function DecisionActivity({ concept, onResult, draft, onDraftChange }: ActivityProps) {
  const { current, update } = useActivityDraft({ draft, onDraftChange });
  const [choice, setChoice] = useState<"original" | "alternative">("original");
  const [review, setReview] = useState(false);
  return (
    <div className="space-y-5">
      <p className="text-muted">
        Choose an approach for this brief and defend the tradeoff: {concept.build.brief}
      </p>
      <fieldset className="space-y-3">
        <legend className="font-medium">Candidate approaches</legend>
        <label className="flex gap-3 rounded-card border border-border p-3">
          <input
            type="radio"
            name="decision-approach"
            checked={choice === "original"}
            onChange={() => setChoice("original")}
          />
          Worked approach
        </label>
        <CodePanel code={concept.code} label="Worked approach" />
        <label className="flex gap-3 rounded-card border border-border p-3">
          <input
            type="radio"
            name="decision-approach"
            checked={choice === "alternative"}
            onChange={() => setChoice("alternative")}
          />
          Alternative: {concept.compare.title}
        </label>
        <CodePanel code={concept.compare.code} label="Alternative approach" />
      </fieldset>
      <DraftField
        label={`Decision rationale for ${choice === "original" ? "worked approach" : concept.compare.title}`}
        value={current.text}
        onChange={(text) => update({ ...current, text })}
        rows={7}
      />
      <Button variant="secondary" disabled={!current.text.trim()} onClick={() => setReview(true)}>
        Inspect tradeoff
      </Button>
      {review && (
        <div className="space-y-4">
          <p className="rounded-card border border-border p-4">{concept.compare.explanation}</p>
          <Review
            onResult={onResult}
            points={[
              "I stated which approach I chose in my saved rationale.",
              "I tied the choice to the brief.",
              "I described a tradeoff or condition that would change my choice.",
            ]}
          />
        </div>
      )}
    </div>
  );
}
