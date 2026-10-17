/**
 * When the landing editor loads (components/landing/TryIt.tsx): at the first sign of a visitor
 * using the page, or at once when the static editor is clicked, focused or typed into. A failed
 * load (offline, or a chunk that did not arrive) puts the visitor listeners back, so the next
 * pointer movement, scroll or touch retries it, as does the next click, focus or key on the
 * editor.
 */

/** What brings the editor in without a click on it: any sign of a visitor using the page. */
export const VISITOR_EVENTS = [
  "pointermove",
  "pointerdown",
  "keydown",
  "focusin",
  "touchstart",
  "wheel",
] as const;

/** Calls `onVisitor` once, on the first visitor event on `target`. Returns the disarm function. */
export function onFirstVisitor(target: EventTarget, onVisitor: () => void): () => void {
  let armed = true;
  const disarm = () => {
    if (!armed) return;
    armed = false;
    for (const type of VISITOR_EVENTS) target.removeEventListener(type, handler, true);
  };
  const handler = () => {
    disarm();
    onVisitor();
  };
  for (const type of VISITOR_EVENTS) {
    target.addEventListener(type, handler, { capture: true, passive: true });
  }
  return disarm;
}

export interface LazyActivation {
  /** Load now (a click on the editor, or saved code to show). No-op while loading or once loaded. */
  start(): void;
  /** Remove the listeners and ignore any load still in flight. */
  dispose(): void;
}

/**
 * Runs `load` at the first visitor event on `target` (or on `start()`) and hands the result to
 * `onLoaded`. A rejected load re-arms the visitor listeners so a later visitor event tries again.
 */
export function lazyActivation<T>(
  target: EventTarget,
  load: () => Promise<T>,
  onLoaded: (value: T) => void,
): LazyActivation {
  let loading = false;
  let loaded = false;
  let disposed = false;
  let disarm = () => {};
  const arm = () => {
    if (!disposed && !loaded) disarm = onFirstVisitor(target, start);
  };
  function start() {
    if (loading || loaded || disposed) return;
    loading = true;
    disarm();
    load().then(
      (value) => {
        loading = false;
        loaded = true;
        if (!disposed) onLoaded(value);
      },
      () => {
        loading = false;
        arm();
      },
    );
  }
  arm();
  return {
    start,
    dispose() {
      disposed = true;
      disarm();
    },
  };
}
