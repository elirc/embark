"use client";

/**
 * Run files once with tracing (SPEC 5.11: "runs code once with tracing, then replays the
 * recording") in a hidden sandbox of their mode. The fake clock makes timers instant without
 * changing their order, so async examples record in a moment.
 */
import { useEffect, useState } from "react";
import { buildRequest } from "@/lib/checker/request";
import { DEFAULT_ENTRY } from "@/lib/content/constants";
import type { Files, RunMode } from "@/lib/content/schemas";
import { createLazySandbox as createSandbox, RunCancelledError } from "@/lib/runner/lazy";
import type { RunResult } from "@/lib/runner/types";

export type TraceRun =
  | { status: "running" }
  | { status: "done"; result: RunResult }
  | { status: "failed"; message: string };

interface Keyed {
  key: string;
  run: TraceRun;
}

export function useTraceRun(files: Files, mode: RunMode, entry?: string): TraceRun {
  const key = JSON.stringify([mode, entry ?? DEFAULT_ENTRY[mode], files]);
  const [state, setState] = useState<Keyed | null>(null);

  useEffect(() => {
    let cancelled = false;
    const sandbox = createSandbox(mode);
    const request = buildRequest(files, { mode, entry, fakeClock: true, animate: false }, "trace");
    request.trace = true;
    sandbox.run(request).then(
      (result) => {
        if (!cancelled) setState({ key, run: { status: "done", result } });
      },
      (error: unknown) => {
        if (cancelled || error instanceof RunCancelledError) return;
        const message = error instanceof Error ? error.message : String(error);
        setState({ key, run: { status: "failed", message } });
      },
    );
    return () => {
      cancelled = true;
      sandbox.dispose();
    };
    // `key` covers files, mode and entry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return state && state.key === key ? state.run : { status: "running" };
}
