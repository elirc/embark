"use client";

/**
 * Side-by-side panes on wide screens, tabs below 900 px (SPEC 5.4, 5.18).
 *
 * The same pane elements stay mounted in both layouts (so the editor keeps its state and undo
 * history when the window crosses 900 px): CSS decides what is visible, so the page is right
 * before hydration, and JavaScript only switches ARIA roles: regions with resizable separators
 * when wide, a tablist with tab panels when narrow. Radix Tabs is not used here because its
 * panels are always tab panels, which would be wrong for the side-by-side layout.
 *
 * Separators resize by pointer drag and by keyboard (arrows, Home, End) and the sizes are
 * remembered per device in localStorage (SPEC 8).
 */
import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

export const NARROW_QUERY = "(max-width: 899px)";

function subscribeNarrow(listener: () => void) {
  const media = window.matchMedia(NARROW_QUERY);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

/** True below 900 px (false during server rendering). */
export function useIsNarrow(): boolean {
  return useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false,
  );
}

export interface PaneDef {
  id: string;
  /** Tab label and region name, e.g. "Instructions". */
  label: string;
  content: ReactNode;
  /** Extra classes for the pane element. */
  className?: string;
}

// ---------------------------------------------------------------------------
// Stored sizes
// ---------------------------------------------------------------------------

const sizeListeners = new Set<() => void>();

function readSizes(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSizes(key: string, sizes: number[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(sizes.map((s) => Math.round(s * 10) / 10)));
  } catch {
    // Storage unavailable: sizes last for this page view only.
  }
  for (const l of sizeListeners) l();
}

function subscribeSizes(listener: () => void) {
  sizeListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    sizeListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Parse stored sizes; anything malformed falls back to the defaults. */
export function parseSizes(raw: string | null, defaults: number[], min: number): number[] {
  if (!raw) return defaults;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      Array.isArray(value) &&
      value.length === defaults.length &&
      value.every((n) => typeof n === "number" && Number.isFinite(n) && n >= min)
    ) {
      const total = value.reduce((a: number, b: number) => a + b, 0);
      if (Math.abs(total - 100) < 1) return value as number[];
    }
  } catch {
    // fall through
  }
  return defaults;
}

/**
 * Move separator `index` (between pane index and index + 1) to `position` percent from the
 * left edge, keeping every pane at least `min` percent wide.
 */
export function moveSeparator(sizes: number[], index: number, position: number, min: number) {
  const before = sizes.slice(0, index).reduce((a, b) => a + b, 0);
  const pair = sizes[index]! + sizes[index + 1]!;
  const left = Math.min(Math.max(position - before, min), pair - min);
  const next = [...sizes];
  next[index] = left;
  next[index + 1] = pair - left;
  return next;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function PaneLayout({
  panes,
  activeTab,
  onTabChange,
  resizable = false,
  storageKey,
  defaultSizes,
  minSize = 15,
  tabsLabel,
  className = "",
  footer,
}: {
  panes: PaneDef[];
  activeTab: string;
  onTabChange(id: string): void;
  resizable?: boolean;
  /** localStorage key for the sizes (resizable layouts). */
  storageKey?: string;
  /** Percent widths, one per pane, summing to 100. */
  defaultSizes: number[];
  minSize?: number;
  /** Accessible name of the tab list, e.g. "Workspace". */
  tabsLabel: string;
  className?: string;
  /** Narrow screens: a sticky bar under the panels (the workspace's Check button). */
  footer?: ReactNode;
}) {
  const narrow = useIsNarrow();
  const baseId = useId();
  const container = useRef<HTMLDivElement>(null);
  const stored = useSyncExternalStore(
    subscribeSizes,
    () => (storageKey ? readSizes(storageKey) : null),
    () => null,
  );
  const [dragSizes, setDragSizes] = useState<number[] | null>(null);
  const storedSizes = useMemo(
    () => parseSizes(stored, defaultSizes, minSize),
    [stored, defaultSizes, minSize],
  );
  const sizes = dragSizes ?? storedSizes;
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const commit = useCallback(
    (next: number[]) => {
      if (storageKey) writeSizes(storageKey, next);
      setDragSizes(storageKey ? null : next);
    },
    [storageKey],
  );

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = -1;
    if (event.key === "ArrowRight") next = (index + 1) % panes.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + panes.length) % panes.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = panes.length - 1;
    if (next < 0) return;
    event.preventDefault();
    onTabChange(panes[next]!.id);
    tabRefs.current[next]?.focus();
  };

  const positionOf = (index: number) => sizes.slice(0, index + 1).reduce((a, b) => a + b, 0);

  const onSeparatorKey = (event: KeyboardEvent<HTMLDivElement>, index: number) => {
    const step = event.shiftKey ? 10 : 2;
    const position = positionOf(index);
    let target: number | null = null;
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") target = position - step;
    else if (event.key === "ArrowRight" || event.key === "ArrowUp") target = position + step;
    else if (event.key === "Home") target = 0;
    else if (event.key === "End") target = 100;
    if (target === null) return;
    event.preventDefault();
    commit(moveSeparator(sizes, index, target, minSize));
  };

  const drag = useRef<{ index: number; pointerId: number } | null>(null);
  const onPointerDown = (event: PointerEvent<HTMLDivElement>, index: number) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { index, pointerId: event.pointerId };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const rect = container.current?.getBoundingClientRect();
    if (!d || !rect || rect.width === 0) return;
    const position = ((event.clientX - rect.left) / rect.width) * 100;
    setDragSizes(moveSeparator(dragSizes ?? storedSizes, d.index, position, minSize));
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    drag.current = null;
    commit(dragSizes ?? storedSizes);
  };

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      {/* Rendered at every width and hidden by CSS from 900 px (review pass): rendered only once
          JavaScript knew the width, the tabs pushed the panes down 44 px after hydration. */}
      <div
        role="tablist"
        aria-label={tabsLabel}
        className="flex shrink-0 gap-1 border-b border-border bg-background px-2 min-[900px]:hidden"
      >
        {panes.map((pane, i) => {
          const selected = pane.id === activeTab;
          return (
            <button
              key={pane.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${pane.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-pane-${pane.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onTabChange(pane.id)}
              onKeyDown={(e) => onTabKey(e, i)}
              className={`-mb-px h-11 flex-1 border-b-2 px-2 text-sm font-medium ${
                selected ? "border-accent text-foreground" : "border-transparent text-muted"
              }`}
            >
              {pane.label}
            </button>
          );
        })}
      </div>
      <div ref={container} className="flex min-h-0 flex-1 flex-col min-[900px]:flex-row">
        {panes.map((pane, i) => {
          const active = pane.id === activeTab;
          return [
            <div
              key={pane.id}
              id={`${baseId}-pane-${pane.id}`}
              data-pane={pane.id}
              data-active={active ? "true" : "false"}
              // A tab panel is focusable (ARIA tabs pattern): it scrolls, and a step's panel
              // may hold no other focusable control below 900 px, where Next step is the
              // sticky bar's (review pass).
              {...(narrow
                ? {
                    role: "tabpanel",
                    "aria-labelledby": `${baseId}-tab-${pane.id}`,
                    tabIndex: 0,
                  }
                : { role: "region", "aria-label": pane.label })}
              style={{ ["--pane-size" as string]: `${sizes[i]}%` }}
              // `relative`: the pane is the containing block of anything absolutely positioned
              // inside it (.sr-only text), which otherwise escaped the pane's scrolling and
              // stretched the page (review pass). `overscroll-contain`: scrolling past a pane's
              // end does not scroll the page under the workspace.
              className={`relative min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain focus-visible:-outline-offset-2 data-[active=false]:max-[899px]:hidden min-[900px]:[flex:1_1_var(--pane-size)] ${pane.className ?? ""}`}
            >
              {pane.content}
            </div>,
            i < panes.length - 1 && resizable ? (
              <div
                key={`${pane.id}-separator`}
                role="separator"
                aria-orientation="vertical"
                aria-label={`Resize ${pane.label} and ${panes[i + 1]!.label}`}
                aria-controls={`${baseId}-pane-${pane.id}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(positionOf(i))}
                tabIndex={0}
                onKeyDown={(e) => onSeparatorKey(e, i)}
                onPointerDown={(e) => onPointerDown(e, i)}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                // The line stays 1 px; the target is 24 px wide (WCAG 2.5.8): the separator's
                // 16 px plus 4 px over each pane's edge.
                className="group relative z-10 hidden w-4 shrink-0 cursor-col-resize touch-none items-stretch justify-center before:absolute before:inset-y-0 before:-inset-x-1 before:content-[''] min-[900px]:flex"
                data-testid="pane-separator"
              >
                <span className="w-px bg-border group-hover:w-1 group-hover:bg-control-border group-focus-visible:w-1 group-focus-visible:bg-focus" />
              </div>
            ) : i < panes.length - 1 ? (
              <div
                key={`${pane.id}-gap`}
                aria-hidden
                className="hidden w-px shrink-0 bg-border min-[900px]:block"
              />
            ) : null,
          ];
        })}
      </div>
      {footer ? <div className="shrink-0 min-[900px]:hidden">{footer}</div> : null}
    </div>
  );
}
