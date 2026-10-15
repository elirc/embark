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
const CODE = example.files["main.js"]!.trimEnd().split("\n");

/** The example as plain numbered lines: before the demo scrolls into view, and while it loads. */
function StaticCode() {
  return (
    <figure className="min-w-0" aria-label="Example code">
      <ol className="space-y-0.5 font-mono text-code">
        {CODE.map((line, i) => (
          <li key={i} className="flex gap-3 px-2">
            <span aria-hidden className="w-4 shrink-0 text-right text-muted">
              {i + 1}
            </span>
            <span className="whitespace-pre">{line}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

// Milestone 12 (performance): the visualizer (and the runner it records with) loads when the demo
// scrolls into view, not in the landing page's first load.
const Visualizer = dynamic(
  () => import("@/components/visualizer/Visualizer").then((m) => m.Visualizer),
  { ssr: false, loading: StaticCode },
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
      <div className="min-w-0 rounded-card border border-border bg-surface p-4">
        {visible ? (
          <Visualizer
            files={example.files}
            mode={example.mode}
            compact
            autoPlay
            codeHeight="13rem"
          />
        ) : (
          <StaticCode />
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
