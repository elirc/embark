import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { RECALL_LABELS } from "@/lib/studio/modes";
import { canReorder, reconstructionPieces, scrambledOrder } from "@/lib/studio/reconstruct";
import { CodePanel, Feedback, inputClass, type ActivityProps } from "./shared";

const normalizeOutput = (value: string) =>
  value
    .replace(/\r\n/g, "\n")
    .trim()
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n");

export function PredictActivity({ concept, onResult }: ActivityProps) {
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<boolean | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [hasRevealed, setHasRevealed] = useState(false);
  function check() {
    const correct = normalizeOutput(answer) === normalizeOutput(concept.output);
    setResult(correct);
    onResult(correct ? "correct" : "incorrect");
  }
  return (
    <div className="space-y-6">
      <CodePanel code={concept.code} label="Trace this program" />
      <label className="block space-y-2">
        <span className="font-medium">What appears in the console?</span>
        <span className="block text-sm text-muted">
          Use one line for each console message. Match the text; surrounding whitespace is ignored.
        </span>
        <textarea
          rows={4}
          spellCheck={false}
          className={`${inputClass} font-mono text-sm`}
          value={answer}
          onChange={(event) => {
            setAnswer(event.target.value);
            setResult(null);
          }}
          placeholder="Your predicted output"
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <Button disabled={result !== null || hasRevealed} onClick={check}>
          Check prediction
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setHasRevealed(true);
            setRevealed(!revealed);
          }}
        >
          {revealed ? "Hide answer" : "Reveal answer"}
        </Button>
      </div>
      {result !== null && (
        <Feedback correct={result}>
          {result
            ? "Correct. Your trace matches the expected output."
            : "Not quite. Trace each expression in order, then try again or reveal the answer."}
        </Feedback>
      )}
      {revealed && (
        <div className="space-y-3">
          <CodePanel code={concept.output} label="Expected output" />
          <p className="text-sm text-muted">An answer reveal does not record a correct attempt.</p>
        </div>
      )}
    </div>
  );
}

export function ChoiceActivity({
  concept,
  onResult,
  debug = false,
}: ActivityProps & { debug?: boolean }) {
  const question = debug ? concept.bug : concept.question;
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  return (
    <div className="space-y-6">
      {debug && <CodePanel code={concept.bug.code} label="Investigate this code" />}
      {!debug && concept.question.code && (
        <CodePanel code={concept.question.code} label="Question code" />
      )}
      <fieldset className="space-y-3">
        <legend className="mb-5 font-heading text-xl leading-relaxed">{question.prompt}</legend>
        {question.options.map((option, index) => (
          <label
            key={index}
            className={`flex cursor-pointer items-start gap-3 rounded-card border p-4 ${selected === index ? "border-accent bg-accent/10" : "border-control-border"}`}
          >
            <input
              type="radio"
              name={debug ? "debug-answer" : "quiz-answer"}
              checked={selected === index}
              disabled={submitted}
              onChange={() => setSelected(index)}
              className="mt-1 h-4 w-4 shrink-0 accent-accent"
            />
            <span className="leading-relaxed">{option}</span>
          </label>
        ))}
      </fieldset>
      <Button
        disabled={selected === null || submitted}
        onClick={() => {
          setSubmitted(true);
          onResult(selected === question.answer ? "correct" : "incorrect");
        }}
      >
        Check answer
      </Button>
      {submitted && (
        <Feedback correct={selected === question.answer}>
          <p className="mb-2 font-medium">
            {selected === question.answer ? "You got it." : "Let's unpack it."}
          </p>
          <p className="mb-2">Correct answer: {question.options[question.answer]}</p>
          <p>{question.explanation}</p>
        </Feedback>
      )}
    </div>
  );
}

export function OrderActivity({ concept, onResult }: ActivityProps) {
  const canonical = reconstructionPieces(concept.code);
  const [lines, setLines] = useState(() =>
    scrambledOrder(canonical.map((text, id) => ({ text, id }))),
  );
  const [result, setResult] = useState<boolean | null>(null);
  const [movement, setMovement] = useState("");
  function move(index: number, offset: number) {
    const next = [...lines];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    setLines(next);
    setResult(null);
    setMovement(`Moved line to position ${index + offset + 1} of ${lines.length}.`);
  }
  if (!canReorder(canonical)) {
    // A single statement starts in the solved order: offer no check, so no free success.
    return (
      <div className="space-y-5">
        <p className="leading-relaxed text-muted">
          This worked example is a single statement, so there is nothing to reorder. Read it, then
          try Fill the code or Predict the output for a checked activity on the same idea.
        </p>
        <CodePanel code={concept.code} />
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <p className="leading-relaxed text-muted">
        Reconstruct the worked example in its original order. This checks the reference sequence;
        other valid programs may use a different order. Use the up and down buttons with a keyboard
        or pointer.
      </p>
      <details className="rounded-card border border-border p-4">
        <summary className="mb-2 cursor-pointer font-medium">Open the reference example</summary>
        <CodePanel code={concept.code} />
      </details>
      <ol className="space-y-2">
        {lines.map((line, index) => (
          <li
            key={line.id}
            className="flex min-w-0 items-center gap-2 rounded-card border border-border bg-background p-2 sm:gap-3 sm:p-3"
          >
            <span className="w-5 shrink-0 text-center text-xs text-muted" aria-hidden="true">
              {index + 1}
            </span>
            <code className="min-w-0 flex-1 overflow-x-auto whitespace-pre font-mono text-xs sm:text-sm">
              {line.text}
            </code>
            <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
              <Button
                variant="secondary"
                size="sm"
                disabled={index === 0}
                aria-label={`Move line ${index + 1} up`}
                onClick={() => move(index, -1)}
              >
                ↑
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={index === lines.length - 1}
                aria-label={`Move line ${index + 1} down`}
                onClick={() => move(index, 1)}
              >
                ↓
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <p className="sr-only" role="status">
        {movement}
      </p>
      <Button
        disabled={result !== null}
        onClick={() => {
          const correct = lines.every((line, index) => line.text === canonical[index]);
          setResult(correct);
          onResult(correct ? "correct" : "incorrect");
        }}
      >
        Check reconstruction
      </Button>
      {result !== null && (
        <Feedback correct={result}>
          {result
            ? "Matched. You reconstructed the worked example."
            : "The order differs from the reference. Check declarations, dependencies, and closing braces, then move a line to try again."}
        </Feedback>
      )}
    </div>
  );
}

export function RecallActivity({ concept, onResult }: ActivityProps) {
  const [revealed, setRevealed] = useState(false);
  const [grade, setGrade] = useState<string | null>(null);
  const answerRef = useRef<HTMLParagraphElement>(null);
  // The reveal button disappears once used, so move focus to the answer it revealed.
  useEffect(() => {
    if (revealed) answerRef.current?.focus();
  }, [revealed]);
  return (
    <div className="space-y-6">
      <div className="flex min-h-52 flex-col justify-center rounded-card border border-border bg-background p-6 text-center">
        <span className="mb-4 text-xs font-medium uppercase tracking-widest text-accent-text">
          Retrieve before you reveal
        </span>
        <p className="font-heading text-2xl leading-relaxed">{concept.recall.prompt}</p>
      </div>
      {/* Once revealed, the self-assessment buttons are the only actions (as in the decks). */}
      {!revealed && <Button onClick={() => setRevealed(true)}>Reveal the answer</Button>}
      {revealed && (
        <div className="space-y-5">
          <p
            ref={answerRef}
            tabIndex={-1}
            className="rounded-card border border-border p-5 leading-relaxed"
          >
            {concept.recall.answer}
          </p>
          <p className="text-sm text-muted">
            How did you do? This is your own assessment, not an automatically checked answer.
          </p>
          <div className="flex flex-wrap gap-3">
            {[RECALL_LABELS.again, RECALL_LABELS.almost, RECALL_LABELS.recalled].map((label) => (
              <Button
                key={label}
                variant={grade === label ? "primary" : "secondary"}
                disabled={grade !== null}
                onClick={() => {
                  setGrade(label);
                  onResult(label === RECALL_LABELS.recalled ? "completed" : "revisit");
                }}
              >
                {label}
              </Button>
            ))}
          </div>
          {grade && (
            <Feedback>
              Self-assessment recorded: {grade}.{" "}
              {grade === "Recalled it"
                ? "Try recalling it again tomorrow."
                : "Try Step by step, then come back for another recall."}
            </Feedback>
          )}
        </div>
      )}
    </div>
  );
}
