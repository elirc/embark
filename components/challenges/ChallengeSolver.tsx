"use client";

/**
 * The challenge solver (SPEC 5.9): statement and examples, an editor with the starter (autosaved
 * per challenge), "Run tests" (visible tests only) and "Submit" (visible and hidden tests; hidden
 * ones show only counts until the challenge is solved). Solving awards 20, 40 or 80 XP once
 * (SPEC 5.15) and reveals the reference solution, its explanation and an alternative approach.
 *
 * Keyboard (as in the workspace): Ctrl/Cmd+Enter runs the tests, Ctrl/Cmd+Shift+Enter submits,
 * `?` lists the shortcuts.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { VisualizeButton } from "@/components/lessons/VisualizeButton";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { PassMark } from "@/components/workspace/CheckFeedback";
import {
  ErrorCard,
  errorLineOf,
  FrameLinksContext,
  useEditorFrameLinks,
} from "@/components/workspace/ErrorCard";
import { inDialog, isTypingTarget } from "@/components/workspace/ShortcutsDialog";
import { conceptLabel } from "@/lib/challenges/filters";
import type { ChallengeResult } from "@/lib/checker/challenge";
import { runChallenge } from "@/lib/checker/lazy";
import { describeCall, describeValue } from "@/lib/checker/feedback";
import { toSerialized } from "@/lib/checker/equal";
import { CHALLENGE_FILE } from "@/lib/checker/request";
import type { Challenge, Files } from "@/lib/content/schemas";
import { EditorSkeleton, LazyCodeEditor, type CodeEditorHandle } from "@/lib/editor/LazyCodeEditor";
import { HighlightedCode } from "@/lib/mdx/highlight-client";
import { itemKey, useProgress } from "@/lib/progress/store";
import { XP } from "@/lib/progress/xp";
import { formatConsoleEntry } from "@/lib/runner/format";
import { useSettings } from "@/lib/settings/use-settings";
import { useCheckSandboxes } from "@/lib/workspace/use-runner";
import { useSavedFiles } from "@/lib/workspace/use-saved-files";
import { DifficultyBadge } from "./badges";
import { COMMON_SHORTCUTS, ShortcutHelp, type ShortcutRow } from "./ShortcutHelp";
import { countPasses, TestResults } from "./TestResults";

const SHORTCUTS: ShortcutRow[] = [
  [["Ctrl", "Enter"], "Run the visible tests (Cmd + Enter on a Mac)"],
  [["Ctrl", "Shift", "Enter"], "Submit against every test"],
  ...COMMON_SHORTCUTS,
];

type Outcome = { kind: "run" | "submit"; result: ChallengeResult; id: number } | null;

/** The editor's height; its loading skeleton has the same, so nothing moves when it arrives. */
const EDITOR_HEIGHT = "18rem";

/** The solver's one file: what an error card's stack frames can link to. */
const EDITOR_PATHS = [CHALLENGE_FILE];
const selectOnlyFile = () => {};

/** No test could run: nothing came back, or every case hit the same syntax error. */
const testsCouldNotRun = (result: ChallengeResult) =>
  result.cases.length === 0 || result.cases.every((c) => c.error?.kind === "syntax");

export interface ChallengeSolverProps {
  challenge: Challenge;
  statement: ReactNode;
  explanation: ReactNode;
  track: { title: string; href: string };
}

export function ChallengeSolver({
  challenge,
  statement,
  explanation,
  track,
}: ChallengeSolverProps) {
  const initial = { [CHALLENGE_FILE]: challenge.starter };
  const saved = useSavedFiles("challenge", challenge.id, initial);
  const sandbox = useCheckSandboxes();
  const loadProgress = useProgress((s) => s.load);
  const complete = useProgress((s) => s.complete);
  const completion = useProgress((s) => s.completions[itemKey("challenge", challenge.id)]);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [running, setRunning] = useState<"run" | "submit" | null>(null);
  const [xpNotice, setXpNotice] = useState<{ text: string; key: number } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const handle = useRef<CodeEditorHandle | null>(null);
  // "Go to main.js line N" on an error card's frames moves the editor's cursor there.
  const frameLinks = useEditorFrameLinks(handle, EDITOR_PATHS, selectOnlyFile);
  const solutionRef = useRef<HTMLHeadingElement>(null);
  const solved = !!completion;
  const settings = useSettings();
  // A practice variant (review pass) is not under Challenges: its crumbs and back link are the
  // track's (the practice bank's).
  const inChallenges = track.href.startsWith("/challenges");

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  const code = saved.files[CHALLENGE_FILE] ?? challenge.starter;

  const execute = useCallback(
    async (kind: "run" | "submit") => {
      // Until the saved code has loaded, `code` is still the starter (the buttons wait too).
      if (running || !saved.ready) return;
      setRunning(kind);
      const subject = kind === "run" ? { ...challenge, hiddenTests: [] } : challenge;
      let result: ChallengeResult;
      try {
        result = await runChallenge(sandbox("console"), subject, code);
      } catch (error) {
        result = {
          pass: false,
          cases: [],
          console: [],
          error: {
            kind: "runtime",
            name: "Error",
            message: error instanceof Error ? error.message : String(error),
          },
        };
      }
      setOutcome((previous) => ({ kind, result, id: (previous?.id ?? 0) + 1 }));
      setRunning(null);
      if (kind === "submit" && result.pass) {
        const award = await complete({
          itemType: "challenge",
          itemId: challenge.id,
          xp: XP.challenge[challenge.difficulty],
        });
        if (award.xpAwarded > 0) setXpNotice({ text: `+${award.xpAwarded} XP`, key: Date.now() });
        requestAnimationFrame(() => solutionRef.current?.focus());
      }
    },
    [running, saved.ready, challenge, sandbox, code, complete],
  );

  // Shortcuts outside the editor (the editor handles its own Ctrl/Cmd+Enter keys).
  const shortcuts = useRef(execute);
  useEffect(() => {
    shortcuts.current = execute;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key === "Enter") {
        // Not from inside a dialog (search, shortcuts, the reset confirmation).
        if (inDialog(event.target)) return;
        event.preventDefault();
        void shortcuts.current(event.shiftKey ? "submit" : "run");
        return;
      }
      if (event.key === "?" && !mod && !event.altKey && !isTypingTarget(event.target)) {
        event.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const files: Files = { [CHALLENGE_FILE]: code };
  const result = outcome?.result ?? null;
  const visibleCases = result?.cases.filter((c) => !c.hidden) ?? [];
  const hiddenCases = result?.cases.filter((c) => c.hidden) ?? [];
  // A syntax error, or an error thrown while the code first loaded.
  const topError = result?.error ?? null;
  const firstCaseError = result?.cases.find((c) => !c.pass && c.error)?.error;
  const errorLine = result
    ? errorLineOf(
        [topError, firstCaseError].filter((e): e is NonNullable<typeof e> => !!e),
        files,
        CHALLENGE_FILE,
      )
    : null;

  // The program the visualizer replays: the learner's function, called with the first example.
  const firstExample = challenge.visibleTests[0];
  const visualizeFiles: Files = {
    [CHALLENGE_FILE]: `${code.replace(/\s*$/, "")}\n\nconsole.log(${describeCall(
      challenge.functionName,
      (firstExample?.args ?? []).map(toSerialized),
    )});\n`,
  };

  return (
    <div
      className="mx-auto max-w-7xl px-4 py-6"
      data-testid="challenge-solver"
      data-ready={saved.ready ? "true" : "false"}
    >
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap gap-1">
          {inChallenges ? (
            <li>
              <Link href="/challenges" className="underline underline-offset-2">
                Challenges
              </Link>
              <span aria-hidden> / </span>
            </li>
          ) : null}
          <li>
            <Link href={track.href} className="underline underline-offset-2">
              {track.title}
            </Link>
          </li>
        </ol>
      </nav>
      <header className="mt-2 space-y-2">
        <h1 className="text-3xl font-bold sm:text-4xl">{challenge.title}</h1>
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
          <DifficultyBadge difficulty={challenge.difficulty} />
          <span>{XP.challenge[challenge.difficulty]} XP</span>
          {/* No "·" between: wrapped, it was left dangling at the end of a line. */}
          <span>{challenge.concepts.map(conceptLabel).join(", ")}</span>
          {solved ? (
            <span
              className="inline-flex items-center gap-1 font-medium text-success-text"
              data-testid="solved-badge"
            >
              <PassMark className="h-4 w-4" /> Solved
            </span>
          ) : null}
        </div>
      </header>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-2">
        <section aria-labelledby="statement-heading" className="min-w-0 space-y-4">
          <h2 id="statement-heading" className="sr-only">
            Problem
          </h2>
          <div className="max-w-prose" data-testid="statement">
            {statement}
          </div>
          <div>
            <h3 className="text-lg font-bold">Examples</h3>
            <ul className="mt-2 space-y-2" data-testid="examples">
              {challenge.visibleTests.map((t, i) => (
                <li
                  key={i}
                  // Long values break anywhere if they must, but at spaces first (review pass:
                  // break-all split "returns" and short words mid-word).
                  className="rounded-card border border-border bg-surface px-3 py-2 font-mono text-code [overflow-wrap:anywhere]"
                >
                  {describeCall(challenge.functionName, t.args.map(toSerialized))}
                  <span className="px-2 font-sans whitespace-nowrap text-muted">returns</span>
                  {describeValue(toSerialized(t.expected))}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-muted">
              Submitting also runs {challenge.hiddenTests.length} hidden tests that check edge
              cases.
            </p>
          </div>
        </section>

        <section aria-labelledby="code-heading" className="min-w-0 space-y-3">
          {/* Reset and Visualize sit here rather than in the action bar, which is sticky below
              1024 px and wrapped to two rows on a phone (review pass). */}
          <div className="flex flex-wrap items-center gap-x-1 gap-y-2">
            <h2 id="code-heading" className="mr-auto text-lg font-bold">
              Your code
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmReset(true)}
              disabled={!saved.ready}
            >
              Reset
            </Button>
            <VisualizeButton files={visualizeFiles} mode="console" />
            {/* Keyboard shortcuts mean nothing on a touch-only device. */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShortcutsOpen(true)}
              aria-keyshortcuts="?"
              className="not-any-pointer-fine:hidden"
            >
              Shortcuts
            </Button>
          </div>
          {saved.ready ? (
            <LazyCodeEditor
              files={saved.files}
              activeFile={CHALLENGE_FILE}
              label={`Code editor for ${challenge.title}, ${CHALLENGE_FILE}`}
              onChange={(path, text) => saved.setFile(path, text)}
              onRun={() => void execute("run")}
              onCheck={() => void execute("submit")}
              errorLine={errorLine}
              handleRef={handle}
              testHook
              height={EDITOR_HEIGHT}
            />
          ) : (
            // Shaped like the starter, as LazyCodeEditor's own skeleton is, and the editor's
            // height: without it the box was the starter's height and the editor moved what is
            // below when it arrived (follow-up pass: CLS 0.0126 at 1280 on caesar-shift).
            <EditorSkeleton
              code={challenge.starter}
              fontSize={settings.editorFontSize}
              tabWidth={settings.tabWidth}
            />
          )}
          <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-2 border-t border-border bg-background px-4 py-3 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0 lg:py-0">
            <Button
              variant="secondary"
              onClick={() => void execute("run")}
              disabled={running !== null || !saved.ready}
              aria-keyshortcuts="Control+Enter Meta+Enter"
              data-testid="run-tests"
            >
              Run tests
            </Button>
            <Button
              onClick={() => void execute("submit")}
              disabled={running !== null || !saved.ready}
              aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter"
              data-testid="submit"
            >
              Submit
            </Button>
          </div>

          <div role="status" aria-live="polite" className="space-y-1" data-testid="verdict">
            {running ? (
              <p className="text-muted">
                {running === "run" ? "Running the visible tests…" : "Running every test…"}
              </p>
            ) : result ? (
              <Verdict outcome={outcome!} challenge={challenge} />
            ) : null}
            <Notice message={xpNotice} tone="success" className="font-mono" />
          </div>

          {result && !running ? (
            // Frames in the error cards (the top one and each test's) link to their line.
            <FrameLinksContext value={frameLinks}>
              <div className="space-y-3" data-testid="results">
                {topError ? <ErrorCard error={topError} files={files} /> : null}
                {visibleCases.length > 0 ? (
                  <TestResults
                    key={outcome!.id}
                    cases={visibleCases}
                    files={files}
                    caption="Visible tests"
                    // A failed submit's verdict says the first failure's message (see Verdict);
                    // its details do not repeat it. A run's verdict only counts, so they do.
                    messageShownAbove={
                      outcome!.kind === "submit" && !result.pass && !testsCouldNotRun(result)
                    }
                  />
                ) : null}
                {outcome!.kind === "submit" ? (
                  <HiddenSummary cases={hiddenCases} challenge={challenge} revealed={result.pass} />
                ) : null}
                {result.console.length > 0 ? (
                  <div>
                    <p className="text-sm text-muted">Your code printed while it loaded:</p>
                    <pre className="rounded-card border border-border bg-surface p-3 font-mono text-code whitespace-pre-wrap">
                      {result.console.map(formatConsoleEntry).join("\n")}
                    </pre>
                  </div>
                ) : null}
              </div>
            </FrameLinksContext>
          ) : null}
        </section>
      </div>

      {solved ? (
        <section
          aria-labelledby="solution-heading"
          className="mt-10 space-y-4 rounded-card border border-border bg-surface p-5"
          data-testid="solution"
        >
          <h2
            id="solution-heading"
            ref={solutionRef}
            tabIndex={-1}
            className="text-xl font-bold focus:outline-none"
          >
            Reference solution
          </h2>
          <HighlightedCode code={challenge.solution} label="Reference solution" />
          <div className="max-w-prose">{explanation}</div>
          <h3 className="text-lg font-bold">Another way to do it</h3>
          <HighlightedCode code={challenge.alternative.code} label="Alternative solution" />
          <p className="max-w-prose">{challenge.alternative.note}</p>
          <p>
            <Link
              href={inChallenges ? "/challenges" : track.href}
              className="font-medium underline underline-offset-2"
            >
              {inChallenges ? "Back to all challenges" : `Back to ${track.title}`}
            </Link>
          </p>
        </section>
      ) : null}

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Start over?"
        description="Your code goes back to the starter. You can undo this in the editor with Ctrl + Z."
        confirmLabel="Reset code"
        onConfirm={() => {
          handle.current?.setDoc(CHALLENGE_FILE, challenge.starter);
          saved.setFile(CHALLENGE_FILE, challenge.starter);
          setOutcome(null);
        }}
      />
      <ShortcutHelp open={shortcutsOpen} onOpenChange={setShortcutsOpen} shortcuts={SHORTCUTS} />
    </div>
  );
}

function Verdict({ outcome, challenge }: { outcome: NonNullable<Outcome>; challenge: Challenge }) {
  const { kind, result } = outcome;
  const visible = countPasses(result.cases.filter((c) => !c.hidden));
  const hidden = countPasses(result.cases.filter((c) => c.hidden));
  if (testsCouldNotRun(result)) {
    return (
      <p data-result="fail" data-testid="verdict-text">
        The tests could not run: fix the error below first.
      </p>
    );
  }
  if (kind === "run") {
    return (
      <p data-result={result.pass ? "pass" : "fail"} data-testid="verdict-text">
        {result.pass
          ? `All ${visible.total} visible tests pass. Submit to run the hidden tests too.`
          : `${visible.passed} of ${visible.total} visible tests pass.`}
      </p>
    );
  }
  if (result.pass) {
    return (
      <p
        className="flex items-center gap-2 font-medium text-success-text"
        data-result="pass"
        data-testid="verdict-text"
      >
        <PassMark className="hoist-pass" />
        Solved: all {visible.total + hidden.total} tests pass.
      </p>
    );
  }
  const firstVisible = result.cases.find((c) => !c.hidden && !c.pass);
  const firstHidden = result.cases.find((c) => c.hidden && !c.pass);
  const authoredLabel = firstHidden
    ? challenge.hiddenTests[result.cases.filter((c) => c.hidden).indexOf(firstHidden)]?.label
    : undefined;
  return (
    <div data-result="fail" data-testid="verdict-text" className="space-y-1">
      <p>
        Not yet: {visible.passed} of {visible.total} visible and {hidden.passed} of {hidden.total}{" "}
        hidden tests pass.
      </p>
      <p data-testid="first-failure">
        {firstVisible
          ? firstVisible.message
          : authoredLabel
            ? `A hidden test failed: ${authoredLabel}. Think about that case and try again.`
            : "A hidden test failed. Think about unusual inputs (empty text, capitals, zero) and try again."}
      </p>
    </div>
  );
}

function HiddenSummary({
  cases,
  challenge,
  revealed,
}: {
  cases: ChallengeResult["cases"];
  challenge: Challenge;
  revealed: boolean;
}) {
  const { passed, total } = countPasses(cases);
  return (
    <div
      className="rounded-card border border-border bg-surface p-3 text-sm"
      data-testid="hidden-summary"
    >
      <p className="font-medium">
        Hidden tests: {passed} of {total} pass
      </p>
      {revealed ? (
        <ul className="mt-2 space-y-1">
          {cases.map((c, i) => (
            <li key={i} className="flex items-center gap-2">
              <PassMark />
              <span>{challenge.hiddenTests[i]?.label ?? c.label}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-muted">
          Hidden tests show their details once the challenge is solved.
        </p>
      )}
    </div>
  );
}
