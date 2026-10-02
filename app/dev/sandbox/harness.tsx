"use client";

import { useEffect, useRef, useState } from "react";
import { createDebouncedRunner, createSandbox, describeCanvas, SANDBOX_CSP } from "@/lib/runner";

declare global {
  interface Window {
    __hoist?: {
      ready: boolean;
      createSandbox: typeof createSandbox;
      createDebouncedRunner: typeof createDebouncedRunner;
      describeCanvas: typeof describeCanvas;
      csp: string;
      /** Visible mount point for dom and canvas previews. */
      container: HTMLElement;
    };
  }
}

/** Installs `window.__hoist` and provides a visible preview container. */
export function SandboxHarness() {
  const container = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("starting");

  useEffect(() => {
    if (!container.current) return;
    window.__hoist = {
      ready: true,
      createSandbox,
      createDebouncedRunner,
      describeCanvas,
      csp: SANDBOX_CSP,
      container: container.current,
    };
    setStatus("ready");
    return () => {
      delete window.__hoist;
    };
  }, []);

  return (
    <>
      <p className="mt-4 text-sm" data-testid="harness-status" role="status">
        Status: {status}
      </p>
      <div
        ref={container}
        id="sandbox-container"
        className="mt-4 h-[320px] w-full max-w-[480px] overflow-hidden rounded-card border border-border"
      />
    </>
  );
}
