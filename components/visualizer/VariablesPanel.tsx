"use client";

import { useId } from "react";
import { formatValue, type HeapLookup } from "@/lib/tracer/replay";
import type { TraceScope, TraceStep } from "@/lib/tracer/types";

export function scopeTitle(scope: TraceScope): string {
  switch (scope.kind) {
    case "global":
      return `Global (${scope.name ?? "module"})`;
    case "function":
      return `Function ${scope.name ?? ""}`.trim();
    default:
      return scope.name && scope.name !== "block" ? `Block: ${scope.name}` : "Block";
  }
}

/**
 * Variables grouped by scope, innermost first (SPEC 5.11). A value that changed at this step is
 * marked (accent edge, "changed" for screen readers) and flashes briefly unless motion is
 * reduced. Variables still in their temporal dead zone are not listed yet.
 */
export function VariablesPanel({
  step,
  lookup,
  reducedMotion,
  finished = false,
}: {
  step: TraceStep | undefined;
  lookup: HeapLookup;
  reducedMotion: boolean;
  /** The last step: nothing more will be declared, so empty scopes drop the "yet". */
  finished?: boolean;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="min-w-0" data-testid="variables-panel">
      <h3 id={titleId} className="mb-2 font-heading text-base font-bold">
        Variables
      </h3>
      {!step || step.scopes.length === 0 ? (
        <p className="text-sm text-muted">{finished ? "No variables." : "No variables yet."}</p>
      ) : (
        <div className="space-y-2">
          {step.scopes.map((scope, i) => (
            <div
              key={`${i}-${scope.kind}-${scope.name}`}
              className="rounded-card border border-border bg-surface p-2"
              data-testid="trace-scope"
              data-scope-kind={scope.kind}
              data-scope-name={scope.name}
            >
              <h4 className="text-xs font-semibold text-muted">{scopeTitle(scope)}</h4>
              {scope.vars.length === 0 ? (
                <p className="mt-1 text-sm text-muted">
                  {finished ? "Nothing declared here." : "Nothing declared here yet."}
                </p>
              ) : (
                <dl className="mt-1 grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-0.5 font-mono text-code">
                  {scope.vars.map((v) => (
                    <div
                      // A new key per step restarts the flash on every change.
                      key={v.changed ? `${v.name}-${step.step}` : v.name}
                      className={`col-span-2 grid grid-cols-subgrid rounded-control px-1 ${
                        v.changed ? "bg-accent/15 shadow-[inset_3px_0_0_var(--hoist-accent)]" : ""
                      } ${v.changed && !reducedMotion ? "hoist-trace-flash" : ""}`}
                      data-testid="trace-var"
                      data-name={v.name}
                      data-changed={v.changed ? "true" : undefined}
                    >
                      <dt className="truncate text-syntax-variable">{v.name}</dt>
                      <dd className="min-w-0 break-words" data-testid="trace-var-value">
                        {formatValue(v.value, lookup)}
                        {v.changed ? <span className="sr-only"> (changed)</span> : null}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {scope.truncated ? (
                <p className="mt-1 text-xs text-muted">Only the first 60 variables are shown.</p>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
