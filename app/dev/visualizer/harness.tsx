"use client";

import { useEffect, useState } from "react";
import { Visualizer, VisualizeButton } from "@/components/visualizer";
import { buildRequest } from "@/lib/checker/request";
import type { Files, RunMode } from "@/lib/content/schemas";
import { createSandbox } from "@/lib/runner";
import type { RunResult } from "@/lib/runner/types";
import { traceExample, type TraceExampleId } from "@/lib/tracer/examples";

declare global {
  interface Window {
    __hoistTrace?: {
      ready: boolean;
      /** Run files with `trace: true` in the real sandbox and return the result. */
      record(files: Files, mode?: RunMode, options?: { fakeClock?: boolean }): Promise<RunResult>;
      /** Show these files in the visualizer instead of the prepared example. */
      show(files: Files, mode?: RunMode): void;
    };
  }
}

interface Shown {
  files: Files;
  mode: RunMode;
  key: number;
}

export function VisualizerHarness({ example }: { example: TraceExampleId }) {
  const chosen = traceExample(example);
  const [ready, setReady] = useState(false);
  const [custom, setCustom] = useState<Shown | null>(null);

  useEffect(() => {
    let shown = 0;
    window.__hoistTrace = {
      ready: true,
      async record(files, mode = "console", options = {}) {
        const sandbox = createSandbox(mode);
        try {
          const request = buildRequest(
            files,
            { mode, fakeClock: options.fakeClock ?? true, animate: false },
            "harness-trace",
          );
          request.trace = true;
          return await sandbox.run(request);
        } finally {
          sandbox.dispose();
        }
      },
      show(files, mode = "console") {
        shown += 1;
        setCustom({ files, mode, key: shown });
      },
    };
    const timer = setTimeout(() => setReady(true), 0);
    return () => {
      clearTimeout(timer);
      delete window.__hoistTrace;
    };
  }, []);

  return (
    <div className="mt-6 space-y-4">
      <p className="text-sm" data-testid="harness-status" role="status">
        Status: {ready ? "ready" : "starting"}
      </p>
      {custom ? (
        <section aria-labelledby="harness-example" className="space-y-2">
          <h2 id="harness-example" className="text-xl font-bold">
            Your code
          </h2>
          <Visualizer key={`custom-${custom.key}`} files={custom.files} mode={custom.mode} />
        </section>
      ) : (
        <section aria-labelledby="harness-example" className="space-y-4">
          <h2 id="harness-example" className="text-xl font-bold">
            {chosen.title}
          </h2>
          <p className="text-muted">{chosen.summary}</p>
          <div className="flex flex-wrap gap-2">
            <VisualizeButton files={chosen.files} mode={chosen.mode} title={chosen.title} />
          </div>
          <Visualizer key={chosen.id} files={chosen.files} mode={chosen.mode} />
        </section>
      )}
    </div>
  );
}
