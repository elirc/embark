import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { stableShuffle } from "@/lib/studio/shuffle";
import { CodePanel, Feedback, type ActivityProps } from "./shared";

type Choice = ActivityProps["concept"]["question"];

function Context({ question, code }: { question: Choice; code?: string }) {
  return (
    <>
      {!code && question.code && <CodePanel code={question.code} label="Question code" />}
      {code && <CodePanel code={code} label="Buggy code" />}
    </>
  );
}

function Options({
  options,
  chosen,
  setChosen,
  disabled,
  name,
}: {
  options: string[];
  chosen: number;
  setChosen: (index: number) => void;
  disabled: boolean;
  name: string;
}) {
  return (
    <fieldset disabled={disabled} className="space-y-2">
      <legend className="mb-2 font-medium">{name}</legend>
      {options.map((option, index) => (
        <label
          key={index}
          className="flex min-h-11 items-center gap-3 rounded-control border border-border p-3"
        >
          <input
            type="radio"
            name={name}
            checked={chosen === index}
            onChange={() => setChosen(index)}
            className="accent-accent"
          />
          <span>{option}</span>
        </label>
      ))}
    </fieldset>
  );
}

function CheckedChoice({
  concept,
  onResult,
  variant,
}: ActivityProps & { variant: "confidencecheck" | "hintladder" | "elimination" }) {
  const { question } = concept;
  const [chosen, setChosen] = useState(-1);
  const [confidence, setConfidence] = useState(0);
  const [hint, setHint] = useState(0);
  const [crossed, setCrossed] = useState<number[]>([]);
  const [status, setStatus] = useState<"correct" | "incorrect" | "revealed" | null>(null);
  const [finished, setFinished] = useState(false);
  const disabled = status === "revealed" || finished;
  const wrongChoices = question.options.map((_, i) => i).filter((i) => i !== question.answer);
  return (
    <div className="space-y-5">
      <Context question={question} />
      <p className="text-lg font-medium">{question.prompt}</p>
      {variant === "confidencecheck" && (
        <fieldset disabled={confidence > 0} className="space-y-2">
          <legend className="font-medium">Before answering, how confident are you?</legend>
          <div className="flex flex-wrap gap-2">
            {(["Low", "Medium", "High"] as const).map((label, i) => (
              <Button
                key={label}
                variant="secondary"
                aria-pressed={confidence === i + 1}
                onClick={() => setConfidence(i + 1)}
              >
                {label}
              </Button>
            ))}
          </div>
        </fieldset>
      )}
      {variant === "hintladder" && (
        <div className="space-y-2">
          <p className="text-sm text-muted">Try first. Open only the help you need.</p>
          <Button
            variant="secondary"
            disabled={disabled || hint === 2}
            onClick={() => setHint(hint + 1)}
          >
            Open hint {hint + 1}
          </Button>
          {hint >= 1 && (
            <p className="rounded-card border border-border p-3">
              Hint 1: Read the prompt and identify which part of the example it asks about.
            </p>
          )}
          {hint >= 2 && (
            <p className="rounded-card border border-border p-3">
              Hint 2: Trace the code one line at a time, then rule out options that contradict that
              trace.
            </p>
          )}
        </div>
      )}
      {variant === "elimination" && (
        <div className="space-y-2">
          <p className="font-medium">Cross out a choice you can disprove, then answer.</p>
          <div className="flex flex-wrap gap-2">
            {question.options.map((option, i) => (
              <Button
                key={i}
                variant="secondary"
                aria-pressed={crossed.includes(i)}
                disabled={disabled || i === chosen}
                onClick={() =>
                  setCrossed(crossed.includes(i) ? crossed.filter((n) => n !== i) : [...crossed, i])
                }
              >
                {crossed.includes(i) ? "Restore" : "Cross out"} {option}
              </Button>
            ))}
          </div>
        </div>
      )}
      {(variant !== "confidencecheck" || confidence > 0) && (
        <Options
          options={question.options}
          chosen={chosen}
          setChosen={(i) => {
            setChosen(i);
            setStatus(null);
          }}
          disabled={disabled}
          name="Your answer"
        />
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={chosen < 0 || disabled || (variant === "elimination" && crossed.length === 0)}
          onClick={() => {
            const correct = chosen === question.answer;
            setStatus(correct ? "correct" : "incorrect");
            onResult(correct ? "correct" : "incorrect");
            if (correct) setFinished(true);
          }}
        >
          Check answer
        </Button>
        <Button variant="secondary" disabled={disabled} onClick={() => setStatus("revealed")}>
          Reveal explanation
        </Button>
      </div>
      {status && (
        <Feedback correct={status !== "incorrect"}>
          {status === "revealed"
            ? `The answer is ${question.options[question.answer]}. Revealing does not earn a correct attempt. ${question.explanation}`
            : status === "correct"
              ? `Correct. ${question.explanation}`
              : "Try a different choice. Check the code and eliminate an option that contradicts it."}
          {variant === "confidencecheck" && status !== "revealed" && (
            <span className="block mt-2">
              You predicted {(["low", "medium", "high"] as const)[confidence - 1]} confidence.
              Compare that prediction with your result.
            </span>
          )}
          {variant === "elimination" && status === "correct" && (
            <span className="block mt-2">
              {crossed.filter((i) => wrongChoices.includes(i)).length} of {crossed.length}{" "}
              crossed-out choices were distractors.
            </span>
          )}
        </Feedback>
      )}
    </div>
  );
}

export function EliminationActivity(props: ActivityProps) {
  return <CheckedChoice {...props} variant="elimination" />;
}
export function ConfidenceCheckActivity(props: ActivityProps) {
  return <CheckedChoice {...props} variant="confidencecheck" />;
}
export function HintLadderActivity(props: ActivityProps) {
  return <CheckedChoice {...props} variant="hintladder" />;
}

function Relay({ concept, onResult }: ActivityProps) {
  const [round, setRound] = useState(0);
  const [chosen, setChosen] = useState(-1);
  const [outcomes, setOutcomes] = useState<Record<number, boolean>>({});
  const [revealed, setRevealed] = useState(false);
  const [recorded, setRecorded] = useState(false);
  const tasks = [concept.question, concept.bug];
  const task = tasks[round];
  if (!task) {
    const checkedCount = Object.keys(outcomes).length;
    const correctCount = Object.values(outcomes).filter(Boolean).length;
    return (
      <div className="space-y-3">
        <Feedback>
          {correctCount} of {tasks.length} rounds checked correct.{" "}
          {checkedCount < tasks.length
            ? "A revealed round needs another look."
            : "Review any missed round before trying again."}
        </Feedback>
        <Button
          disabled={recorded}
          onClick={() => {
            setRecorded(true);
            onResult(
              Object.values(outcomes).some((value) => !value)
                ? "incorrect"
                : checkedCount < tasks.length
                  ? "revisit"
                  : "correct",
            );
          }}
        >
          Record relay result
        </Button>
      </div>
    );
  }
  const isBug = round % 2 === 1;
  const checked = Object.hasOwn(outcomes, round);
  return (
    <div className="space-y-5">
      <p className="text-sm font-medium text-muted">
        Round {round + 1} of {tasks.length}: {isBug ? "Diagnose the bug" : "Explain the concept"}
      </p>
      <Context question={concept.question} code={isBug ? concept.bug.code : undefined} />
      <p className="text-lg font-medium">{task.prompt}</p>
      <Options
        options={task.options}
        chosen={chosen}
        setChosen={setChosen}
        disabled={checked || revealed}
        name={`Round ${round + 1} answer`}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={chosen < 0 || checked || revealed}
          onClick={() => {
            const correct = chosen === task.answer;
            setOutcomes({ ...outcomes, [round]: correct });
          }}
        >
          Check round
        </Button>
        <Button
          variant="secondary"
          disabled={checked || revealed}
          onClick={() => setRevealed(true)}
        >
          Reveal round
        </Button>
        {(checked || revealed) && (
          <Button
            variant="secondary"
            onClick={() => {
              setRound(round + 1);
              setChosen(-1);
              setRevealed(false);
            }}
          >
            Next round
          </Button>
        )}
      </div>
      {(checked || revealed) && (
        <Feedback correct={checked ? outcomes[round] : undefined}>
          {checked
            ? outcomes[round]
              ? "Correct. "
              : "Try this idea again. "
            : "Revealed without credit. "}
          {task.explanation}
        </Feedback>
      )}
    </div>
  );
}
export function QuizDebugRelayActivity(props: ActivityProps) {
  return <Relay {...props} />;
}
export function QuestionDuelActivity({ concept, onResult }: ActivityProps) {
  const [conceptAnswer, setConceptAnswer] = useState(-1);
  const [bugAnswer, setBugAnswer] = useState(-1);
  const [result, setResult] = useState<"correct" | "incorrect" | "revealed" | null>(null);
  return (
    <div className="space-y-6">
      <p className="text-muted">
        Commit to both answers before seeing either explanation. The pair counts as one challenge.
      </p>
      <section className="space-y-3">
        <h3 className="font-medium">Concept challenge</h3>
        <Context question={concept.question} />
        <p>{concept.question.prompt}</p>
        <Options
          options={concept.question.options}
          chosen={conceptAnswer}
          setChosen={setConceptAnswer}
          disabled={result !== null}
          name="Concept answer"
        />
      </section>
      <section className="space-y-3">
        <h3 className="font-medium">Bug challenge</h3>
        <CodePanel code={concept.bug.code} label="Buggy code" />
        <p>{concept.bug.prompt}</p>
        <Options
          options={concept.bug.options}
          chosen={bugAnswer}
          setChosen={setBugAnswer}
          disabled={result !== null}
          name="Bug answer"
        />
      </section>
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={result !== null || conceptAnswer < 0 || bugAnswer < 0}
          onClick={() => {
            const both =
              conceptAnswer === concept.question.answer && bugAnswer === concept.bug.answer;
            setResult(both ? "correct" : "incorrect");
            onResult(both ? "correct" : "incorrect");
          }}
        >
          Check both answers
        </Button>
        <Button
          variant="secondary"
          disabled={result !== null}
          onClick={() => setResult("revealed")}
        >
          Reveal both explanations
        </Button>
      </div>
      {result && (
        <Feedback correct={result !== "incorrect"}>
          {result === "revealed"
            ? "Revealed without credit. "
            : result === "correct"
              ? "Both answers are correct. "
              : "At least one answer needs another look. "}
          {concept.question.explanation} {concept.bug.explanation}
        </Feedback>
      )}
    </div>
  );
}

export function outputPieces(output: string) {
  const chunks = output.match(/\s+|\S+/g) ?? [""];
  return chunks.length === 1 && chunks[0].length > 1 && !/^\s+$/.test(chunks[0])
    ? [...output]
    : chunks;
}

export function outputPieceLabel(value: string) {
  if (!value) return "Empty output";
  if (/^ +$/.test(value)) return `Space ×${value.length}`;
  if (/^\t+$/.test(value)) return `Tab ×${value.length}`;
  if (/^\n+$/.test(value)) return `Newline ×${value.length}`;
  if (/^\s+$/.test(value)) return `Whitespace ${JSON.stringify(value)}`;
  return value;
}

/** False when every arrangement of the pieces prints the same text. */
export function canRebuildOutput(tokens: readonly string[]) {
  return new Set(tokens).size > 1;
}

export function isRebuiltOutputCorrect(tokens: string[], picked: number[], expected: string) {
  return picked.length === tokens.length && picked.map((id) => tokens[id]).join("") === expected;
}

export function OutputRebuildActivity({ concept, onResult }: ActivityProps) {
  const tokens = outputPieces(concept.output);
  const pieces = stableShuffle(
    tokens.map((value, id) => ({ value, id })),
    `${concept.id}:outputrebuild`,
  );
  const [picked, setPicked] = useState<number[]>([]);
  const [status, setStatus] = useState<"correct" | "incorrect" | "revealed" | null>(null);
  const locked = status === "correct" || status === "revealed";
  if (!canRebuildOutput(tokens)) {
    // One piece (or identical pieces) can only be picked in the right order: no free success.
    return (
      <div className="space-y-5">
        <CodePanel code={concept.code} />
        <p className="text-muted">
          This program prints a single short value, so there is no order to rebuild. Use Predict the
          output to type your answer and check it.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <CodePanel code={concept.code} />
      <p className="text-muted">
        Select the output pieces in the order the program prints them. Repeated pieces are separate
        choices.
      </p>
      <div className="flex flex-wrap gap-2" aria-label="Output pieces">
        {pieces.map((piece) => (
          <Button
            key={piece.id}
            variant="secondary"
            disabled={locked || picked.includes(piece.id)}
            onClick={() => {
              setPicked([...picked, piece.id]);
              setStatus(null);
            }}
          >
            {outputPieceLabel(piece.value)}
          </Button>
        ))}
      </div>
      <div className="rounded-card border border-border p-3">
        <p className="text-sm font-medium">Your reconstructed output</p>
        <pre className="whitespace-pre-wrap break-all font-mono">
          {picked.map((id) => tokens[id]).join("") || "Choose a piece above"}
        </pre>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          disabled={locked || picked.length === 0}
          onClick={() => {
            setPicked(picked.slice(0, -1));
            setStatus(null);
          }}
        >
          Undo last
        </Button>
        <Button
          disabled={locked || picked.length !== tokens.length}
          onClick={() => {
            const correct = isRebuiltOutputCorrect(tokens, picked, concept.output);
            setStatus(correct ? "correct" : "incorrect");
            onResult(correct ? "correct" : "incorrect");
          }}
        >
          Check output
        </Button>
        <Button variant="secondary" disabled={locked} onClick={() => setStatus("revealed")}>
          Reveal output
        </Button>
      </div>
      {status && (
        <Feedback correct={status !== "incorrect"}>
          {status === "revealed"
            ? `Expected output: ${concept.output}. Revealing does not earn a correct attempt.`
            : status === "correct"
              ? "Exact output reconstructed."
              : "The order differs from the authored output. Undo pieces and try again."}
        </Feedback>
      )}
    </div>
  );
}
