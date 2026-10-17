"use client";

/**
 * The landing page's visualizer demo (SPEC 5.2, 5.11): the prepared loop example, recorded in
 * the real sandbox and replayed by the real visualizer in its compact form. It starts recording
 * when it scrolls into view (nothing runs during page load), then plays on its own, unless the
 * learner prefers reduced motion: then it waits on the Play button.
 */
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { traceExample } from "@/lib/tracer/examples";

const example = traceExample("loop");
const CODE = example.files["main.js"]!.trimEnd();
const LINES = CODE.split("\n");
// Without the file's trailing newline, so the replay shows the same 8 lines as the placeholder.
const FILES = { ...example.files, "main.js": CODE };

/** Grey stand-in for a control that is not there yet (SPEC 8 "Loading states"). */
const SHAPE = "animate-pulse rounded-control bg-border";

/**
 * The compact visualizer's shape before it exists: before the demo scrolls into view and while
 * it loads. A controls row and slider, the step line, the example's numbered lines in a box shaped
 * like the code view (13rem, wrapping as it does) and the Variables panel, so the code
 * stays in place and only the controls fill in.
 */
function Placeholder() {
  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="visualizer-placeholder">
      <div aria-hidden className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className={`${SHAPE} h-10 w-10`} />
          <div className={`${SHAPE} h-9 w-24`} />
          <div className={`${SHAPE} h-10 w-10`} />
          <div className={`${SHAPE} ml-auto h-9 w-28`} />
        </div>
        <div className="flex h-6 items-center">
          <div className={`${SHAPE} h-1.5 flex-1`} />
        </div>
      </div>
      <div aria-hidden className="h-6" />
      <div className="grid min-w-0 gap-3 md:grid-cols-2">
        <figure className="min-w-0" aria-label="Example code">
          {/* The code view's own height (codeHeight below), clipped as it scrolls: at least
              13rem, it wrapped to 242 px at 360 px and dropped to 208 when the replay came. */}
          <ol className="h-[13rem] overflow-hidden rounded-control border border-border bg-surface py-2 font-mono text-code leading-[1.6]">
            {LINES.map((line, i) => (
              <li key={i} className="flex">
                <span aria-hidden className="w-9 shrink-0 pr-4 text-right text-muted select-none">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 border-l border-border pr-0.5 pl-1.5 break-words whitespace-pre-wrap">
                  {line || "​"}
                </span>
              </li>
            ))}
          </ol>
        </figure>
        <div aria-hidden className="space-y-2">
          <div className={`${SHAPE} h-6 w-24`} />
          <div className="h-[4.5rem] rounded-card border border-border bg-surface p-2">
            <div className={`${SHAPE} h-3 w-28`} />
          </div>
        </div>
      </div>
    </div>
  );
}

// Milestone 12 (performance): the visualizer (and the runner it records with) loads when the demo
// scrolls into view, not in the landing page's first load.
const Visualizer = dynamic(
  () => import("@/components/visualizer/Visualizer").then((m) => m.Visualizer),
  { ssr: false, loading: Placeholder },
);

export default function VisualizerDemo() {
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      const timer = setTimeout(() => setVisible(true), 0);
      return () => clearTimeout(timer);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={root}
      className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
      data-testid="visualizer-demo"
    >
      {/* The card keeps the loaded visualizer's tallest size (over every step of the replay) at
          each width from the first paint, so the placeholder, the recording state and the replay
          never move what is below. Measured: 702 px at 320, 679 from 336, 591 from 392, 477
          from 768, 438 from 920 and 394 from 1096 (the controls row and step line wrap less). */}
      <div
        className="min-h-[44rem] min-w-0 rounded-card border border-border bg-surface p-4 min-[21rem]:min-h-[42.5rem] min-[24.5rem]:min-h-[37rem] md:min-h-[30rem] min-[57.5rem]:min-h-[27.5rem] min-[68.5rem]:min-h-[24.75rem]"
        data-testid="visualizer-demo-card"
      >
        {visible ? (
          <Visualizer files={FILES} mode={example.mode} compact autoPlay codeHeight="13rem" />
        ) : (
          <Placeholder />
        )}
      </div>
      <div className="min-w-0 space-y-3 text-sm">
        <h3 className="font-heading text-lg font-bold">{example.title}</h3>
        <p>{example.summary}</p>
        <p className="text-muted">
          Step back and forward with the arrow keys or the buttons, or drag the slider. In lessons,
          every example with a Visualize button opens the full view: the call stack, arrows between
          variables and the objects they point to, and the event loop for code that waits.
        </p>
      </div>
    </div>
  );
}

export { VisualizerDemo };
