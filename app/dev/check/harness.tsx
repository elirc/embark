"use client";

import { useEffect, useState } from "react";
import { createSandbox } from "@/lib/runner";
import { explainError, run, runChallenge, runExercise, runTask } from "@/lib/checker";
import { createSandboxHost } from "@/lib/content/host";
import { decode, encode, type Encoded } from "@/lib/content/transport";
import type { ExecutionHost } from "@/lib/content/execution";
import { ChallengeSchema, CheckSchema, ExerciseSchema } from "@/lib/content/schemas";

type Method = "run" | "check" | "exercise" | "challenge";

declare global {
  interface Window {
    __hoistCheck?: {
      ready: boolean;
      /** Null when the runner works; otherwise why it does not. */
      probe(): Promise<string | null>;
      /** Validator entry point: arguments and result travel encoded (lib/content/transport). */
      call(
        method: Method,
        args: Encoded,
      ): Promise<{ ok: true; value: Encoded } | { ok: false; error: string }>;
      /** Direct access for e2e tests and manual poking in the console. */
      createSandbox: typeof createSandbox;
      run: typeof run;
      runTask: typeof runTask;
      runExercise: typeof runExercise;
      runChallenge: typeof runChallenge;
      explainError: typeof explainError;
      host: ExecutionHost;
      /** Validate authored objects and fill defaults, as the content loader does. */
      parse: {
        exercise: (input: unknown) => ReturnType<typeof ExerciseSchema.parse>;
        checks: (input: unknown[]) => ReturnType<typeof CheckSchema.parse>[];
        challenge: (input: unknown) => ReturnType<typeof ChallengeSchema.parse>;
      };
    };
  }
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Installs `window.__hoistCheck` and shows how many operations ran. */
export function CheckHarness() {
  const [status, setStatus] = useState("starting");
  const [count, setCount] = useState(0);

  useEffect(() => {
    const host = createSandboxHost((mode) => createSandbox(mode));
    window.__hoistCheck = {
      ready: true,
      async probe() {
        try {
          const sandbox = createSandbox("console");
          sandbox.dispose();
          return null;
        } catch (error) {
          return message(error);
        }
      },
      async call(method, args) {
        try {
          const list = decode<unknown[]>(args);
          const fn = host[method] as (...a: unknown[]) => Promise<unknown>;
          const value = await fn(...list);
          setCount((n) => n + 1);
          return { ok: true, value: encode(value) };
        } catch (error) {
          return { ok: false, error: message(error) };
        }
      },
      createSandbox,
      run,
      runTask,
      runExercise,
      runChallenge,
      explainError,
      host,
      parse: {
        exercise: (input) => ExerciseSchema.parse(input),
        checks: (input) => input.map((c) => CheckSchema.parse(c)),
        challenge: (input) => ChallengeSchema.parse(input),
      },
    };
    queueMicrotask(() => setStatus("ready"));
    return () => {
      delete window.__hoistCheck;
    };
  }, []);

  return (
    <p className="mt-4" data-hoist-check={status} role="status">
      Harness {status}. Operations run: {count}.
    </p>
  );
}
