"use client";

import { useId, type CSSProperties, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { SPEEDS, type PlayerAction, type PlayerState } from "./player";

function Icon({ d }: { d: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

function ControlButton({
  label,
  keys,
  onClick,
  disabled,
  children,
  testId,
}: {
  label: string;
  keys: string;
  onClick(): void;
  disabled?: boolean;
  children: ReactNode;
  testId: string;
}) {
  return (
    <Button
      variant="secondary"
      size="icon"
      aria-label={label}
      title={`${label} (${keys})`}
      aria-keyshortcuts={keys}
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
    >
      {children}
    </Button>
  );
}

/**
 * Step back, play / pause, step forward, first / last, speed and a scrubber (SPEC 5.11). Every
 * control has a label; the scrubber reads "step n of N: line L".
 */
export function Controls({
  state,
  dispatch,
  lineOf,
  compact = false,
}: {
  state: PlayerState;
  dispatch(action: PlayerAction): void;
  /** Line shown at a step, for the scrubber's text. */
  lineOf(step: number): string;
  compact?: boolean;
}) {
  const speedId = useId();
  const { step, total, playing, speed } = state;
  const empty = total === 0;
  const atStart = step <= 0;
  const atEnd = step >= total - 1;
  const valueText = empty ? "no steps" : `step ${step + 1} of ${total}: ${lineOf(step)}`;
  return (
    <div className="flex flex-col gap-2" data-testid="visualizer-controls">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Playback">
        {compact ? null : (
          <ControlButton
            label="First step"
            keys="Home"
            onClick={() => dispatch({ type: "first" })}
            disabled={empty || atStart}
            testId="trace-first"
          >
            <Icon d="M6 5v14M18 6l-8 6 8 6V6z" />
          </ControlButton>
        )}
        <ControlButton
          label="Step back"
          keys="ArrowLeft"
          onClick={() => dispatch({ type: "prev" })}
          disabled={empty || atStart}
          testId="trace-prev"
        >
          <Icon d="M15 6l-6 6 6 6" />
        </ControlButton>
        <Button
          variant="primary"
          size="sm"
          className="min-w-24"
          onClick={() => dispatch({ type: "toggle" })}
          disabled={total <= 1}
          aria-keyshortcuts="Space"
          title={playing ? "Pause (Space)" : "Play (Space)"}
          data-testid="trace-play"
        >
          {playing ? <Icon d="M8 5v14M16 5v14" /> : <Icon d="M7 5l12 7-12 7V5z" />}
          {playing ? "Pause" : "Play"}
        </Button>
        <ControlButton
          label="Step forward"
          keys="ArrowRight"
          onClick={() => dispatch({ type: "next" })}
          disabled={empty || atEnd}
          testId="trace-next"
        >
          <Icon d="M9 6l6 6-6 6" />
        </ControlButton>
        {compact ? null : (
          <ControlButton
            label="Last step"
            keys="End"
            onClick={() => dispatch({ type: "last" })}
            disabled={empty || atEnd}
            testId="trace-last"
          >
            <Icon d="M18 5v14M6 6l8 6-8 6V6z" />
          </ControlButton>
        )}
        <label htmlFor={speedId} className="ml-auto flex items-center gap-2 text-sm text-muted">
          Speed
          <select
            id={speedId}
            value={speed}
            onChange={(e) => dispatch({ type: "speed", speed: Number(e.target.value) })}
            className="h-9 rounded-control border border-control-border bg-surface px-2 text-sm text-foreground"
            data-testid="trace-speed"
          >
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex items-center gap-3">
        <input
          type="range"
          min={1}
          max={Math.max(1, total)}
          step={1}
          value={empty ? 1 : step + 1}
          disabled={empty}
          onChange={(e) => dispatch({ type: "seek", step: Number(e.target.value) - 1 })}
          aria-label="Step"
          aria-valuetext={valueText}
          // Styled in Visualizer's STYLES: a 6 px token track with an accent fill, an 18 px
          // thumb and a 24 px tall hit area (SPEC 8 minimum target).
          className="hoist-scrubber min-w-0 flex-1"
          style={{ "--fill": `${total > 1 ? (step / (total - 1)) * 100 : 0}%` } as CSSProperties}
          data-testid="trace-scrubber"
        />
        <span className="shrink-0 text-sm text-muted tabular-nums" data-testid="trace-position">
          {empty ? "0 / 0" : `${step + 1} / ${total}`}
        </span>
      </div>
    </div>
  );
}
