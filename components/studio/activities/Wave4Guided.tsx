"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import {
  Checklist,
  CodePanel,
  Feedback,
  inputClass,
  useActivityDraft,
  type ActivityProps,
} from "./shared";

function SelfReview({
  criteria,
  onResult,
}: {
  criteria: string[];
  onResult: ActivityProps["onResult"];
}) {
  const [checks, setChecks] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  return (
    <div className="space-y-3">
      <fieldset disabled={done}>
        <Checklist
          items={criteria}
          checked={checks}
          onChange={setChecks}
          label="Check your own work"
        />
      </fieldset>
      <p className="text-sm text-muted">
        Your response is self-assessed. Checks are not automatic proof.
      </p>
      <Button
        disabled={done}
        onClick={() => {
          setDone(true);
          onResult(checks.length === criteria.length ? "completed" : "revisit");
        }}
      >
        Record my self-assessment
      </Button>
      {done && (
        <Feedback>
          {checks.length === criteria.length
            ? "Self-assessed completion recorded."
            : "Marked for another look."}
        </Feedback>
      )}
    </div>
  );
}

function subscribeSpeech() {
  return () => {};
}

function speechSupported(): boolean | null {
  return "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
}

export function ReadAloudActivity(props: ActivityProps) {
  const { concept } = props;
  const { current, update } = useActivityDraft(props);
  const [playing, setPlaying] = useState(false);
  const [listened, setListened] = useState(false);
  const supported = useSyncExternalStore(subscribeSpeech, speechSupported, () => null);
  const words = [concept.title, ...concept.explanation].join(". ");
  useEffect(() => {
    return () => {
      if (speechSupported()) window.speechSynthesis.cancel();
    };
  }, []);
  function stop() {
    window.speechSynthesis.cancel();
    setPlaying(false);
  }
  function play() {
    stop();
    const utterance = new SpeechSynthesisUtterance(words);
    utterance.rate = 0.9;
    utterance.onend = () => {
      setPlaying(false);
      setListened(true);
    };
    utterance.onerror = () => setPlaying(false);
    window.speechSynthesis.speak(utterance);
    setPlaying(true);
  }
  return (
    <div className="space-y-5">
      <p className="text-muted">
        Listen to the explanation, pause if needed, then capture the idea in your own words. Speech
        uses your browser&apos;s available voices.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button disabled={!supported || playing} onClick={play}>
          Read explanation aloud
        </Button>
        <Button variant="secondary" disabled={!playing} onClick={stop}>
          Stop reading
        </Button>
      </div>
      {supported === false && (
        <p role="status">
          Speech playback is unavailable here. Read the explanation below instead.
        </p>
      )}
      <details>
        <summary className="cursor-pointer font-medium">Read the explanation as text</summary>
        <ol className="list-decimal pl-5 pt-3">
          {concept.explanation.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ol>
      </details>
      <label className="block space-y-2">
        <span className="font-medium">What did you retain?</span>
        <textarea
          className={inputClass}
          rows={5}
          value={current.text}
          onChange={(e) => update({ ...current, text: e.target.value })}
        />
      </label>
      {(listened || current.text.trim()) && (
        <SelfReview
          criteria={["I can state the central idea.", "I can connect it to the code example."]}
          onResult={props.onResult}
        />
      )}
    </div>
  );
}

export function CodeSpotlightActivity(props: ActivityProps) {
  const { concept, onResult } = props;
  const { current, update } = useActivityDraft(props);
  const lines = concept.code.split("\n");
  const [prediction, setPrediction] = useState("");
  let predictions: string[] = [];
  try {
    const parsed: unknown = JSON.parse(current.text);
    if (Array.isArray(parsed))
      predictions = parsed.filter((value): value is string => typeof value === "string");
  } catch {
    /* Empty or legacy draft. */
  }
  const visible = Math.min(predictions.length, lines.length);
  const [review, setReview] = useState(false);
  const [done, setDone] = useState(false);
  const atEnd = visible >= lines.length;
  return (
    <div className="space-y-5">
      <p className="text-muted">
        Inspect the current line, predict its effect, then reveal the next line.
      </p>
      <CodePanel
        code={lines.slice(0, Math.max(1, visible)).join("\n")}
        label={`${Math.max(1, visible)} of ${lines.length} lines shown`}
      />
      {!atEnd && (
        <>
          <label className="block space-y-2">
            <span className="font-medium">
              {visible === 0 ? "What does the first line do?" : "What will the next line do?"}
            </span>
            <textarea
              className={inputClass}
              rows={3}
              maxLength={Math.min(1200, Math.floor(9000 / Math.max(lines.length, 1) / 2))}
              value={prediction}
              onChange={(e) => setPrediction(e.target.value)}
            />
          </label>
          <Button
            disabled={!prediction.trim()}
            onClick={() => {
              update({ ...current, text: JSON.stringify([...predictions, prediction]) });
              setPrediction("");
            }}
          >
            Reveal next line
          </Button>
        </>
      )}
      {atEnd && (
        <>
          <Button variant="secondary" disabled={review} onClick={() => setReview(true)}>
            Compare predictions with output
          </Button>
          {review && (
            <>
              <CodePanel code={concept.output} label="Actual output" />
              <ol className="list-decimal space-y-2 pl-5">
                {predictions.map((text, i) => (
                  <li key={i}>
                    Before line {i + 1}: {text}
                  </li>
                ))}
              </ol>
              <Button
                disabled={done}
                onClick={() => {
                  setDone(true);
                  onResult("completed");
                }}
              >
                Record my comparison
              </Button>
              {done && <Feedback>Comparison recorded as self-assessment.</Feedback>}
            </>
          )}
        </>
      )}
    </div>
  );
}

export function SpacedRecallActivity(props: ActivityProps) {
  const { concept } = props;
  const { current, update } = useActivityDraft(props);
  const [phase, setPhase] = useState<"study" | "pause" | "recall" | "compare">("study");
  const [seconds, setSeconds] = useState(15);
  useEffect(() => {
    if (phase !== "pause" || seconds <= 0) return;
    const timer = window.setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [phase, seconds]);
  return (
    <div className="space-y-5">
      {phase === "study" && (
        <>
          <p className="font-medium">Study this answer briefly.</p>
          <p className="rounded-card border border-border p-4">{concept.recall.answer}</p>
          <Button onClick={() => setPhase("pause")}>Hide and begin pause</Button>
        </>
      )}
      {phase === "pause" && (
        <>
          <p role="status">
            Look away from the answer.{" "}
            {seconds > 0 ? `${seconds} seconds remaining` : "Ready to recall"}.
          </p>
          <Button disabled={seconds > 0} onClick={() => setPhase("recall")}>
            Recall now
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setSeconds(0);
              setPhase("recall");
            }}
          >
            Skip wait
          </Button>
        </>
      )}
      {(phase === "recall" || phase === "compare") && (
        <>
          <p className="font-medium">{concept.recall.prompt}</p>
          <label className="block space-y-2">
            <span>Your answer from memory</span>
            <textarea
              className={inputClass}
              rows={4}
              disabled={phase === "compare"}
              value={current.text}
              onChange={(e) => update({ ...current, text: e.target.value })}
            />
          </label>
          {phase === "recall" && (
            <Button disabled={!current.text.trim()} onClick={() => setPhase("compare")}>
              Compare with source
            </Button>
          )}
          {phase === "compare" && (
            <>
              <Feedback>Authored answer: {concept.recall.answer}</Feedback>
              <SelfReview
                criteria={[
                  "I recalled the main idea.",
                  "I can explain it without reading the answer.",
                ]}
                onResult={props.onResult}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}

export function SpokenRehearsalActivity(props: ActivityProps) {
  const { concept } = props;
  const { current, update } = useActivityDraft(props);
  const [stage, setStage] = useState<"prepare" | "rehearse" | "review">("prepare");
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (stage !== "rehearse") return;
    const timer = window.setInterval(() => setSeconds((n) => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, [stage]);
  return (
    <div className="space-y-5">
      <p className="font-medium">{concept.teach.prompt}</p>
      <p className="text-sm text-muted">
        No microphone is used. Speak aloud where you are, then assess yourself.
      </p>
      <label className="block space-y-2">
        <span>Optional cue card</span>
        <textarea
          className={inputClass}
          rows={4}
          disabled={stage === "review"}
          value={current.text}
          onChange={(e) => update({ ...current, text: e.target.value })}
        />
      </label>
      {stage === "prepare" && (
        <Button onClick={() => setStage("rehearse")}>Start rehearsal timer</Button>
      )}
      {stage === "rehearse" && (
        <>
          <p role="timer">
            {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} elapsed
          </p>
          <Button onClick={() => setStage("review")}>I finished speaking</Button>
        </>
      )}
      {stage === "review" && (
        <SelfReview criteria={concept.teach.rubric} onResult={props.onResult} />
      )}
    </div>
  );
}

export function PeerReviewActivity(props: ActivityProps) {
  const { concept } = props;
  const { current, update } = useActivityDraft(props);
  const [focus, setFocus] = useState<"behavior" | "clarity" | "edge">("behavior");
  const [review, setReview] = useState(false);
  return (
    <div className="space-y-5">
      <p className="text-muted">
        Review the example as a teammate. Select a lens, write one actionable comment, then compare
        with the intended behavior.
      </p>
      <CodePanel code={concept.code} />
      <div role="group" aria-label="Review lens" className="flex flex-wrap gap-2">
        {(["behavior", "clarity", "edge"] as const).map((lens) => (
          <Button
            key={lens}
            variant="secondary"
            aria-pressed={focus === lens}
            onClick={() => setFocus(lens)}
          >
            {lens === "edge" ? "Edge cases" : lens[0].toUpperCase() + lens.slice(1)}
          </Button>
        ))}
      </div>
      <p className="rounded-card border border-border p-3">
        {focus === "behavior"
          ? "Does the code produce the expected output?"
          : focus === "clarity"
            ? "Which line needs a clearer explanation?"
            : "What input or change might expose a hidden assumption?"}
      </p>
      <label className="block space-y-2">
        <span className="font-medium">Your review comment</span>
        <textarea
          className={inputClass}
          rows={5}
          value={current.text}
          onChange={(e) => update({ ...current, text: e.target.value })}
        />
      </label>
      <Button disabled={!current.text.trim() || review} onClick={() => setReview(true)}>
        Compare with intended behavior
      </Button>
      {review && (
        <>
          <Feedback>
            Expected output: {concept.output}. {concept.explanation.join(" ")}
          </Feedback>
          <SelfReview
            criteria={[
              "My comment names a specific observation.",
              "My comment suggests a check or improvement.",
            ]}
            onResult={props.onResult}
          />
        </>
      )}
    </div>
  );
}

export function RubricScoreActivity(props: ActivityProps) {
  const { concept } = props;
  const { current, update } = useActivityDraft(props);
  const [scores, setScores] = useState<number[]>(concept.teach.rubric.map(() => -1));
  const [review, setReview] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <div className="space-y-5">
      <p className="font-medium">{concept.teach.prompt}</p>
      <label className="block space-y-2">
        <span>Your explanation</span>
        <textarea
          className={inputClass}
          rows={5}
          disabled={done}
          value={current.text}
          onChange={(e) => update({ ...current, text: e.target.value })}
        />
      </label>
      <Button disabled={!current.text.trim() || review} onClick={() => setReview(true)}>
        Open rubric
      </Button>
      {review && (
        <>
          <fieldset disabled={done} className="space-y-3">
            <legend className="font-medium">
              Score each criterion yourself: 0 missing, 1 partial, 2 clear
            </legend>
            {concept.teach.rubric.map((criterion, i) => (
              <div key={i} className="rounded-card border border-border p-3">
                <p>{criterion}</p>
                <div className="flex gap-2">
                  {[0, 1, 2].map((score) => (
                    <label key={score} className="flex items-center gap-1 p-2">
                      <input
                        type="radio"
                        name={`rubric-${i}`}
                        checked={scores[i] === score}
                        onChange={() => setScores(scores.map((v, j) => (j === i ? score : v)))}
                      />
                      {score}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </fieldset>
          <p role="status">
            {scores.filter((n) => n >= 0).length === scores.length
              ? `Your score: ${scores.reduce((a, b) => a + b, 0)} of ${scores.length * 2}`
              : "Score every criterion to continue."}
          </p>
          <Button
            disabled={done || scores.includes(-1)}
            onClick={() => {
              setDone(true);
              props.onResult(scores.every((n) => n === 2) ? "completed" : "revisit");
            }}
          >
            Record my rubric score
          </Button>
          {done && (
            <Feedback>
              Self-scored rubric recorded. Your writing was not automatically graded.
            </Feedback>
          )}
        </>
      )}
    </div>
  );
}
