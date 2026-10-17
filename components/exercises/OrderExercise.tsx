"use client";

import {
  useReducer,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/Button";
import { CheckFeedback, type CheckStatus } from "@/components/workspace/CheckFeedback";
import { HintPanel } from "@/components/workspace/HintPanel";
import { runExercise } from "@/lib/checker/exercise";
import type { TaskResult } from "@/lib/checker/types";
import type { ExerciseOf } from "@/lib/content/schemas";
import { useHighlight } from "@/lib/mdx/highlight-client";
import {
  indentUnit,
  initialOrderState,
  keyToAction,
  orderReducer,
  orderSubmission,
  type OrderAction,
} from "@/lib/workspace/order";
import { checkError } from "./CodeExercise";
import { CompletedLine, EMPTY_FEEDBACK_NO_GAP, type ExerciseComponentProps } from "./shared";
import { useExerciseItem } from "./useExerciseItem";

function IconButton({
  label,
  onClick,
  children,
  disabled,
}: {
  label: string;
  onClick(): void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-8 w-8 items-center justify-center rounded-control text-muted hover:bg-background hover:text-foreground disabled:opacity-40"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        aria-hidden
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </svg>
    </button>
  );
}

/**
 * Code ordering (SPEC 5.10), fully keyboard operable: focus a line, Space picks it up, arrows
 * move it, Space drops it (Escape puts it back). Alt+Arrow keys move without picking up; Tab and
 * Shift+Tab indent a picked-up line when indentation matters. Buttons do the same, and lines can
 * be dragged with a pointer. Lines that do not belong can be set aside.
 */
export function OrderExercise({
  exercise,
  itemId,
  checkSandbox,
  onCompleted,
}: ExerciseComponentProps<ExerciseOf<"order">>) {
  const item = useExerciseItem(itemId);
  const highlightNodes = useHighlight();
  const [state, dispatchRaw] = useReducer(orderReducer, undefined, () =>
    initialOrderState(exercise.lines.length, exercise.id, exercise.accepted),
  );
  const [announcement, setAnnouncement] = useState("");
  const [check, setCheck] = useState<{ status: CheckStatus; result: TaskResult | null }>({
    status: "idle",
    result: null,
  });
  const lineRefs = useRef(new Map<number, HTMLButtonElement | null>());
  const dragLine = useRef<number | null>(null);
  const unit = indentUnit(exercise.lines);
  const indentable = exercise.checkIndent;
  const text = (line: number) =>
    indentable ? exercise.lines[line]!.trim() : exercise.lines[line]!;

  const dispatch = (action: OrderAction, focusLine?: number) => {
    const next = orderReducer(state, action);
    dispatchRaw(action);
    const line = focusLine ?? ("line" in action ? action.line : state.grabbed);
    if (line !== null && line !== undefined) {
      const position = next.program.indexOf(line);
      const where =
        position >= 0
          ? `position ${position + 1} of ${next.program.length}`
          : "the set-aside lines";
      const indent = indentable ? `, indent ${next.indents[line] ?? 0}` : "";
      if (action.type === "grab")
        setAnnouncement(
          `Picked up "${text(line)}". Use the arrow keys to move it, Space to drop it.`,
        );
      else if (action.type === "drop")
        setAnnouncement(`Dropped "${text(line)}" at ${where}${indent}.`);
      else if (action.type === "cancel") setAnnouncement(`Put "${text(line)}" back at ${where}.`);
      else setAnnouncement(`"${text(line)}" is at ${where}${indent}.`);
      requestAnimationFrame(() => lineRefs.current.get(line)?.focus());
    }
  };

  const onLineKey = (event: KeyboardEvent<HTMLButtonElement>, line: number) => {
    const action = keyToAction(state, line, event, { indentable });
    if (!action) return;
    event.preventDefault();
    dispatch(action, line);
  };

  const onDrop = (event: DragEvent, index: number, list: "program" | "unused" = "program") => {
    event.preventDefault();
    const line = dragLine.current;
    dragLine.current = null;
    if (line === null) return;
    // Dropped on the set-aside list: set a program line aside (moveTo only reorders the program).
    if (list === "unused") {
      if (state.program.includes(line)) dispatch({ type: "remove", line }, line);
      return;
    }
    dispatch({ type: "moveTo", line, index }, line);
  };

  const doCheck = async () => {
    if (check.status === "checking") return;
    setCheck({ status: "checking", result: null });
    let result: TaskResult;
    try {
      const needsRun = exercise.checks.length > 0;
      result = await runExercise(
        needsRun ? checkSandbox(exercise.mode) : null,
        exercise,
        orderSubmission(state, unit),
      );
    } catch (error) {
      result = checkError(error);
    }
    setCheck({ status: "done", result });
    if (result.pass) {
      await item.pass();
      onCompleted();
    } else item.fail();
  };

  const renderLine = (line: number, index: number, list: "program" | "unused") => {
    const grabbed = state.grabbed === line;
    const level = state.indents[line] ?? 0;
    return (
      <li
        key={line}
        draggable
        onDragStart={(e) => {
          dragLine.current = line;
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", String(line));
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          // Handled here, not again by the list around it.
          e.stopPropagation();
          onDrop(e, index, list);
        }}
        className={`flex flex-wrap items-center gap-1 rounded-control border bg-surface p-1 ${
          grabbed ? "border-accent ring-2 ring-accent" : "border-border"
        }`}
        data-line={line}
      >
        <button
          type="button"
          ref={(el) => {
            lineRefs.current.set(line, el);
          }}
          onKeyDown={(e) => onLineKey(e, line)}
          aria-pressed={grabbed}
          aria-describedby={`${itemId}-order-help`}
          // In a narrow pane (under 30rem) the code takes the whole row and the buttons move to a
          // second row; overflow-wrap keeps a line with no spaces inside the button.
          className="min-w-0 flex-1 basis-full cursor-grab rounded-control px-2 py-1 text-left font-mono text-code whitespace-pre-wrap [overflow-wrap:anywhere] @[30rem]:basis-0"
          style={indentable ? { paddingLeft: `${0.5 + level * 1.5}rem` } : undefined}
          data-testid="order-line"
        >
          <span className="sr-only">
            {list === "program"
              ? `Line ${index + 1}${indentable ? `, indent ${level}` : ""}: `
              : "Set aside: "}
          </span>
          {highlightNodes(text(line), "javascript")}
        </button>
        <div className="ml-auto flex shrink-0 gap-1">
          {list === "program" ? (
            <>
              <IconButton
                label={`Move "${text(line)}" up`}
                onClick={() => dispatch({ type: "move", line, delta: -1 })}
                disabled={index === 0}
              >
                <path d="M12 19V5M6 11l6-6 6 6" />
              </IconButton>
              <IconButton
                label={`Move "${text(line)}" down`}
                onClick={() => dispatch({ type: "move", line, delta: 1 })}
                disabled={index === state.program.length - 1}
              >
                <path d="M12 5v14M6 13l6 6 6-6" />
              </IconButton>
              {indentable ? (
                <>
                  <IconButton
                    label={`Indent "${text(line)}" less`}
                    onClick={() => dispatch({ type: "indent", line, delta: -1 })}
                    disabled={level === 0}
                  >
                    <path d="M20 6H10M20 12H10M20 18H10M7 9l-3 3 3 3" />
                  </IconButton>
                  <IconButton
                    label={`Indent "${text(line)}" more`}
                    onClick={() => dispatch({ type: "indent", line, delta: 1 })}
                  >
                    <path d="M20 6H10M20 12H10M20 18H10M4 9l3 3-3 3" />
                  </IconButton>
                </>
              ) : null}
              <IconButton
                label={`Set "${text(line)}" aside`}
                onClick={() => dispatch({ type: "remove", line })}
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </IconButton>
            </>
          ) : (
            <IconButton
              label={`Put "${text(line)}" back in the program`}
              onClick={() => dispatch({ type: "add", line })}
            >
              <path d="M12 5v14M5 12h14" />
            </IconButton>
          )}
        </div>
      </li>
    );
  };

  return (
    <div className={`@container space-y-4 ${EMPTY_FEEDBACK_NO_GAP}`} data-exercise-type="order">
      <p id={`${itemId}-order-help`} className="text-sm text-muted">
        Focus a line and press Space to pick it up, the arrow keys to move it and Space to drop it.
        {indentable
          ? " While a line is picked up, Tab and Shift+Tab change its indentation."
          : ""}{" "}
        Alt with the arrow keys moves a line straight away. You can also drag lines or use the
        buttons.
      </p>
      <section aria-labelledby={`${itemId}-program`}>
        <h3 id={`${itemId}-program`} className="mb-2 text-base font-bold">
          Your program
        </h3>
        <ol
          className="space-y-1"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => onDrop(e, state.program.length)}
        >
          {state.program.map((line, i) => renderLine(line, i, "program"))}
        </ol>
      </section>
      {state.unused.length > 0 ? (
        <section aria-labelledby={`${itemId}-unused`}>
          <h3 id={`${itemId}-unused`} className="mb-2 text-base font-bold">
            Set aside
          </h3>
          <ul
            className="space-y-1"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => onDrop(e, 0, "unused")}
          >
            {state.unused.map((line, i) => renderLine(line, i, "unused"))}
          </ul>
        </section>
      ) : null}
      <p className="sr-only" aria-live="assertive">
        {announcement}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant={item.completed ? "secondary" : "primary"} onClick={() => void doCheck()}>
          Check
        </Button>
      </div>
      <CheckFeedback status={check.status} result={check.result} passText="That order works." />
      <CompletedLine completed={item.completed} xpNotice={item.xpNotice} revealed={item.revealed} />
      <HintPanel
        hints={exercise.hints}
        failedAttempts={item.failedAttempts}
        solutionShown={item.revealed}
        resetKey={itemId}
        onShowSolution={
          item.completed
            ? undefined
            : () => {
                void item.reveal();
                const accepted = exercise.accepted[0]!;
                const indents = Object.fromEntries(
                  accepted.map((line) => [
                    line,
                    Math.round(
                      (exercise.lines[line]!.length - exercise.lines[line]!.trimStart().length) /
                        unit,
                    ),
                  ]),
                );
                dispatchRaw({ type: "set", program: accepted, indents });
              }
        }
      />
    </div>
  );
}
