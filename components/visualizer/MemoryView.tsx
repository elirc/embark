"use client";

import { useId, useMemo } from "react";
import type { HeapLookup } from "@/lib/tracer/replay";
import type { TraceStep } from "@/lib/tracer/types";
import { scopeTitle } from "./VariablesPanel";
import { describeMemory, layoutMemory, MEMORY, type MemoryVar } from "./memory-layout";

const clip = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

/**
 * The memory view (SPEC 5.11): variables that hold objects or arrays, with arrows to boxes for
 * those objects, so shared references (two arrows to one box) and mutation (the box pulses once)
 * are visible. Plain values stay in the variables panel. A text version follows the picture.
 */
export function MemoryView({
  step,
  lookup,
  reducedMotion,
  hideHeading = false,
}: {
  step: TraceStep | undefined;
  lookup: HeapLookup;
  reducedMotion: boolean;
  /** The heading is still read by screen readers (a tab already shows the name). */
  hideHeading?: boolean;
}) {
  const titleId = useId();
  const markerId = `hoist-arrow-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const descId = useId();
  const layout = useMemo(() => {
    const vars: MemoryVar[] = [];
    for (const scope of step?.scopes ?? []) {
      for (const v of scope.vars)
        vars.push({ scope: scopeTitle(scope), name: v.name, value: v.value });
    }
    return layoutMemory(vars, lookup, step?.step ?? 0);
  }, [step, lookup]);
  const description = useMemo(() => describeMemory(layout, lookup), [layout, lookup]);
  const M = MEMORY;

  return (
    <section aria-labelledby={titleId} className="min-w-0" data-testid="memory-view">
      <h3
        id={titleId}
        className={hideHeading ? "sr-only" : "mb-2 font-heading text-base font-bold"}
      >
        Memory
      </h3>
      {layout.vars.length === 0 ? (
        <p className="text-sm text-muted">
          No variable holds an object or array at this step. Numbers, strings and other plain values
          live in the variables themselves.
        </p>
      ) : (
        <>
          <div
            className="max-h-[28rem] overflow-auto rounded-card border border-border bg-surface"
            tabIndex={0}
            role="region"
            aria-label="Memory diagram (scrolls)"
          >
            <svg
              width={layout.width}
              height={layout.height}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              role="img"
              aria-labelledby={descId}
              className="block font-mono text-foreground"
              data-testid="memory-svg"
            >
              <defs>
                <marker
                  id={markerId}
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" style={{ fill: "var(--hoist-accent-text)" }} />
                </marker>
              </defs>
              {layout.vars.map((slot) => (
                <g
                  key={`${slot.scope}-${slot.name}`}
                  data-testid="memory-var"
                  data-name={slot.name}
                >
                  <rect
                    x={slot.x}
                    y={slot.y}
                    width={M.varWidth}
                    height={M.rowHeight}
                    rx={4}
                    style={{
                      fill: "var(--hoist-background)",
                      stroke: "var(--hoist-control-border)",
                    }}
                  />
                  <text x={slot.x + 8} y={slot.y + 15} fontSize={12} fill="currentColor">
                    {clip(slot.name, 14)}
                  </text>
                  <circle
                    cx={slot.x + M.varWidth - 10}
                    cy={slot.y + M.rowHeight / 2}
                    r={3}
                    style={{ fill: "var(--hoist-accent-text)" }}
                  />
                </g>
              ))}
              {layout.boxes.map((box) => (
                <g
                  key={box.id}
                  data-testid="memory-box"
                  data-heap-id={box.id}
                  data-mutated={box.mutated ? "true" : undefined}
                  className={box.mutated && !reducedMotion ? "hoist-trace-pulse" : undefined}
                >
                  <rect
                    x={box.x}
                    y={box.y}
                    width={box.width}
                    height={box.height}
                    rx={6}
                    style={{
                      fill: "var(--hoist-surface)",
                      stroke: box.mutated ? "var(--hoist-accent)" : "var(--hoist-control-border)",
                    }}
                    strokeWidth={box.mutated ? 2.5 : 1}
                  />
                  <rect
                    x={box.x}
                    y={box.y}
                    width={box.width}
                    height={M.headerHeight}
                    rx={6}
                    style={{ fill: "var(--hoist-background)" }}
                  />
                  <text
                    x={box.x + 8}
                    y={box.y + 16}
                    fontSize={12}
                    fontWeight={700}
                    fill="currentColor"
                  >
                    {clip(`${box.title} #${box.id}`, 24)}
                  </text>
                  {box.rows.map((row, i) => (
                    <g key={i}>
                      <line
                        x1={box.x}
                        x2={box.x + box.width}
                        y1={row.y}
                        y2={row.y}
                        style={{ stroke: "var(--hoist-border)" }}
                      />
                      <text
                        x={box.x + 8}
                        y={row.y + 15}
                        fontSize={11}
                        style={{ fill: "var(--hoist-muted)" }}
                      >
                        {clip(row.label, 8)}
                      </text>
                      <text x={box.x + 64} y={row.y + 15} fontSize={12} fill="currentColor">
                        {clip(row.text, 15)}
                      </text>
                      {row.target !== undefined ? (
                        <circle
                          cx={box.x + box.width - 10}
                          cy={row.y + M.rowHeight / 2}
                          r={3}
                          style={{ fill: "var(--hoist-accent-text)" }}
                        />
                      ) : null}
                    </g>
                  ))}
                </g>
              ))}
              {layout.arrows.map((arrow) => (
                <path
                  key={arrow.key}
                  d={arrow.path}
                  fill="none"
                  style={{ stroke: "var(--hoist-accent-text)" }}
                  strokeWidth={1.5}
                  markerEnd={`url(#${markerId})`}
                  data-testid="memory-arrow"
                  data-from={arrow.from}
                  data-to={arrow.to}
                />
              ))}
            </svg>
          </div>
          <ul id={descId} className="sr-only">
            {description.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
