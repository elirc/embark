"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import type { StudioModeId } from "@/lib/studio/types";
import {
  Checklist,
  CodePanel,
  Feedback,
  inputClass,
  useActivityDraft,
  type ActivityProps,
} from "./shared";

type CanvasMode = Extract<
  StudioModeId,
  | "requirements"
  | "tradeoffmatrix"
  | "decisionmemo"
  | "invariants"
  | "contracts"
  | "changeexplain"
  | "storyboard"
  | "pseudocode"
  | "fading"
  | "teachyounger"
  | "postmortem"
  | "mutationplan"
>;
type Stage = { title: string; prompt: string };
type Plan = {
  lead: string;
  stages: Stage[];
  checks: string[];
  source: "build" | "compare" | "code" | "bug" | "steps" | "analogy";
};

const plans: Record<CanvasMode, Plan> = {
  requirements: {
    lead: "A stakeholder has brought you this brief. Ask before designing.",
    source: "build",
    stages: [
      {
        title: "Clarify",
        prompt: "Write two questions about unclear inputs, users, or limits in the brief.",
      },
      {
        title: "Assume",
        prompt: "State provisional answers to those questions. Mark each assumption explicitly.",
      },
      { title: "Accept", prompt: "Turn the brief into observable acceptance criteria." },
    ],
    checks: [
      "Questions expose real ambiguity.",
      "Assumptions are visible.",
      "Criteria can be checked by running or inspecting the result.",
    ],
  },
  tradeoffmatrix: {
    lead: "Compare the two implementations across behavior, changeability, and clarity.",
    source: "compare",
    stages: [
      { title: "Behavior", prompt: "What does each implementation do for the shown case?" },
      { title: "Changeability", prompt: "What future requirement would favor each version?" },
      {
        title: "Choice",
        prompt: "Choose one version for a named constraint and explain the tradeoff.",
      },
    ],
    checks: [
      "Both alternatives appear in the comparison.",
      "A concrete constraint drives the choice.",
      "A downside of the choice is acknowledged.",
    ],
  },
  decisionmemo: {
    lead: "Write a short decision record a future teammate can revisit.",
    source: "compare",
    stages: [
      { title: "Context", prompt: "What problem and constraints make a decision necessary?" },
      { title: "Decision", prompt: "Which approach will you use, and why?" },
      {
        title: "Revisit trigger",
        prompt: "What new evidence or requirement should cause another decision?",
      },
    ],
    checks: [
      "The decision is explicit.",
      "The rationale names a tradeoff.",
      "The revisit trigger is observable.",
    ],
  },
  invariants: {
    lead: "Track what must stay true as execution proceeds.",
    source: "steps",
    stages: [
      { title: "Before", prompt: "Write an invariant that should hold before the first step." },
      { title: "During", prompt: "Pick a middle step and describe why the invariant still holds." },
      {
        title: "After",
        prompt: "State what remains true after the final step and how you would verify it.",
      },
    ],
    checks: [
      "The invariant is precise.",
      "A step is linked to it.",
      "The final claim has a verification method.",
    ],
  },
  contracts: {
    lead: "Describe a contract around this small program.",
    source: "code",
    stages: [
      { title: "Precondition", prompt: "What input or state does the code assume before it runs?" },
      { title: "Postcondition", prompt: "What should be observable after it runs?" },
      {
        title: "Countercase",
        prompt: "Name a case outside the precondition and what should happen.",
      },
    ],
    checks: [
      "The precondition is testable.",
      "The postcondition describes observable behavior.",
      "The countercase probes a real boundary.",
    ],
  },
  changeexplain: {
    lead: "Explain a change so a future maintainer understands its effect.",
    source: "compare",
    stages: [
      {
        title: "Before and after",
        prompt: "Describe the behavior of the original and comparison code.",
      },
      { title: "Why", prompt: "What problem or goal would justify the change?" },
      { title: "Verify", prompt: "What would you run or inspect to confirm the new behavior?" },
    ],
    checks: [
      "Both behaviors are described.",
      "The reason links to a goal.",
      "Verification is concrete.",
    ],
  },
  storyboard: {
    lead: "Turn execution into scenes a new learner could follow.",
    source: "steps",
    stages: [
      {
        title: "Opening scene",
        prompt: "What state and characters (values, variables, calls) appear first?",
      },
      {
        title: "Action scene",
        prompt: "What changes in the middle? Give a caption for that transition.",
      },
      { title: "Final frame", prompt: "What is visible at the end and what caused it?" },
    ],
    checks: [
      "Scenes follow execution order.",
      "Each caption names a meaningful change.",
      "The ending matches the output.",
    ],
  },
  pseudocode: {
    lead: "Plan in plain language before comparing with the implementation.",
    source: "build",
    stages: [
      {
        title: "Inputs and outputs",
        prompt: "List the information needed and the result to produce.",
      },
      {
        title: "Algorithm",
        prompt: "Write numbered plain-language steps. Avoid JavaScript syntax.",
      },
      {
        title: "Dry run",
        prompt: "Walk one sample through your steps and identify the expected result.",
      },
    ],
    checks: [
      "Inputs and output are named.",
      "Steps are executable in order.",
      "The dry run follows the plan.",
    ],
  },
  fading: {
    lead: "Use progressively less of the worked example each round.",
    source: "steps",
    stages: [
      {
        title: "Supported round",
        prompt: "Use the shown first step to predict the next step's effect.",
      },
      {
        title: "Reduced support",
        prompt: "Without reading the later steps, explain how the result is produced.",
      },
      {
        title: "Independent round",
        prompt: "State the full reasoning from memory, including one likely mistake.",
      },
    ],
    checks: [
      "Each round builds on the last.",
      "The independent explanation covers the result.",
      "A likely mistake is identified.",
    ],
  },
  teachyounger: {
    lead: "Teach this concept to someone new to programming.",
    source: "analogy",
    stages: [
      { title: "Plain words", prompt: "Explain the core idea without programming jargon." },
      { title: "Tiny example", prompt: "Give a small example they could act out or draw." },
      { title: "Limit", prompt: "Explain where your example stops matching the real code." },
    ],
    checks: [
      "The words suit a beginner.",
      "The example maps to the code.",
      "The analogy's limit is clear.",
    ],
  },
  postmortem: {
    lead: "Investigate a failure without jumping straight to a fix.",
    source: "bug",
    stages: [
      { title: "Symptom", prompt: "What observable failure would a user or test report?" },
      { title: "Cause", prompt: "Trace the failure to an assumption or line of code." },
      { title: "Prevent", prompt: "Propose a repair and a test that prevents recurrence." },
    ],
    checks: [
      "The symptom is observable.",
      "The cause is more specific than the symptom.",
      "The prevention test would fail before the repair.",
    ],
  },
  mutationplan: {
    lead: "Design a test by imagining a realistic faulty edit.",
    source: "code",
    stages: [
      { title: "Mutate", prompt: "Name one small code edit that would create a bug." },
      {
        title: "Detect",
        prompt: "Write an input and expected result that would expose that edit.",
      },
      {
        title: "Explain",
        prompt: "Why would the test fail on the mutant and pass on the original?",
      },
    ],
    checks: [
      "The mutation is small and concrete.",
      "The test has an expected result.",
      "The explanation distinguishes mutant from original.",
    ],
  },
};

function parseDraft(text: string, count: number): string[] {
  try {
    const value: unknown = JSON.parse(text);
    if (Array.isArray(value))
      return Array.from({ length: count }, (_, i) =>
        typeof value[i] === "string" ? value[i] : "",
      );
  } catch {
    /* Older plain-text draft. */
  }
  return [text, ...Array.from({ length: count - 1 }, () => "")];
}

function Source({
  mode,
  concept,
  stage,
}: {
  mode: CanvasMode;
  concept: ActivityProps["concept"];
  stage: number;
}) {
  const source = plans[mode].source;
  if (mode === "fading" && stage === 2)
    return (
      <p className="rounded-card border border-border p-3 text-sm text-muted">
        The worked example is hidden for this independent round. Use your earlier reasoning.
      </p>
    );
  if (mode === "fading" && stage === 1)
    return (
      <p className="rounded-card border border-border p-3">
        First step: {concept.steps[0]?.title} — {concept.steps[0]?.detail}
      </p>
    );
  if (source === "build")
    return (
      <div className="rounded-card border border-border p-4">
        <h3 className="font-medium">{concept.build.title}</h3>
        <p className="mt-2">{concept.build.brief}</p>
      </div>
    );
  if (source === "compare")
    return (
      <div className="space-y-3">
        <CodePanel code={concept.code} label="Original approach" />
        <CodePanel code={concept.compare.code} label={concept.compare.title} />
      </div>
    );
  if (source === "bug")
    return (
      <div className="space-y-3">
        <CodePanel code={concept.bug.code} label="Buggy example" />
        <p>{concept.bug.prompt}</p>
      </div>
    );
  if (source === "analogy")
    return <div className="rounded-card border border-border p-4">{concept.analogy.story}</div>;
  if (source === "steps")
    return (
      <div className="space-y-3">
        <CodePanel code={concept.code} />
        {mode === "fading" && (
          <p className="rounded-card border border-border p-3">
            First step: {concept.steps[0]?.title} — {concept.steps[0]?.detail}
          </p>
        )}
      </div>
    );
  return <CodePanel code={concept.code} />;
}

function Reference({ mode, concept }: { mode: CanvasMode; concept: ActivityProps["concept"] }) {
  if (mode === "postmortem") return <p>{concept.bug.explanation}</p>;
  if (mode === "tradeoffmatrix" || mode === "decisionmemo" || mode === "changeexplain")
    return <p>{concept.compare.explanation}</p>;
  if (mode === "teachyounger")
    return (
      <p>
        Mapping: {concept.analogy.mapping.join(" ")} Limit: {concept.analogy.boundary}
      </p>
    );
  if (mode === "requirements" || mode === "pseudocode")
    return (
      <ul className="list-disc pl-5">
        {concept.build.checklist.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    );
  return (
    <div className="space-y-2">
      <p>{concept.explanation.join(" ")}</p>
      <p>Expected output: {concept.output}</p>
    </div>
  );
}

export function Wave4CanvasActivity({ mode, ...props }: ActivityProps & { mode: CanvasMode }) {
  const plan = plans[mode];
  const { current, update } = useActivityDraft(props);
  const [stage, setStage] = useState(0);
  const [review, setReview] = useState(false);
  const [done, setDone] = useState(false);
  const responses = parseDraft(current.text, plan.stages.length);
  const active = plan.stages[stage];
  function setResponse(text: string) {
    update({
      ...current,
      text: JSON.stringify(responses.map((value, i) => (i === stage ? text : value))),
    });
  }
  return (
    <div className="space-y-5">
      <p className="text-muted">{plan.lead}</p>
      <Source mode={mode} concept={props.concept} stage={stage} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Writing stages">
        {plan.stages.map((step, i) => (
          <Button
            key={i}
            size="sm"
            variant={stage === i ? "primary" : "secondary"}
            aria-pressed={stage === i}
            onClick={() => setStage(i)}
          >
            {i + 1}. {step.title}
          </Button>
        ))}
      </div>
      {active && (
        <label className="block space-y-2">
          <span className="font-medium">
            {active.title}: {active.prompt}
          </span>
          <textarea
            className={inputClass}
            rows={5}
            maxLength={1200}
            disabled={done}
            value={responses[stage]}
            onChange={(e) => setResponse(e.target.value)}
          />
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={stage === 0} onClick={() => setStage(stage - 1)}>
          Previous stage
        </Button>
        <Button
          variant="secondary"
          disabled={stage === plan.stages.length - 1 || !responses[stage]?.trim()}
          onClick={() => setStage(stage + 1)}
        >
          Next stage
        </Button>
        <Button
          disabled={review || responses.some((text) => !text.trim())}
          onClick={() => setReview(true)}
        >
          Review my{" "}
          {mode === "tradeoffmatrix" ? "comparison" : mode === "storyboard" ? "storyboard" : "work"}
        </Button>
      </div>
      {review && (
        <>
          <div className="rounded-card border border-border p-4">
            <h3 className="mb-2 font-medium">Compare with the authored material</h3>
            <Reference mode={mode} concept={props.concept} />
          </div>
          <fieldset disabled={done}>
            <Checklist
              items={plan.checks}
              checked={current.checks}
              onChange={(next) => update({ ...current, checks: next })}
              label="Self-assessment criteria"
            />
          </fieldset>
          <p className="text-sm text-muted">
            Only you can judge whether your writing meets these criteria.
          </p>
          <Button
            disabled={done}
            onClick={() => {
              setDone(true);
              props.onResult(
                current.checks.length === plan.checks.length ? "completed" : "revisit",
              );
            }}
          >
            Record my self-assessment
          </Button>
          {done && (
            <Feedback>
              {current.checks.length === plan.checks.length
                ? "Self-assessed completion recorded."
                : "Marked for another look."}
            </Feedback>
          )}
        </>
      )}
    </div>
  );
}
