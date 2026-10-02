"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * A quiet, polite status line (the "+10 XP" after a pass, "Formatted"). It is a live region so
 * screen readers announce it, and it clears after a few seconds without stealing focus.
 * Success stays quiet (SPEC 8): no colour flash, no sound.
 */
export function Notice({
  message,
  tone = "neutral",
  timeoutMs = 4000,
  className = "",
}: {
  /** Pass a new object (new `key`) to show a new notice. */
  message: { text: ReactNode; key: number } | null;
  tone?: "neutral" | "success";
  timeoutMs?: number;
  className?: string;
}) {
  const [expiredKey, setExpiredKey] = useState<number | null>(null);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setExpiredKey(message.key), timeoutMs);
    return () => clearTimeout(timer);
  }, [message, timeoutMs]);
  const show = message !== null && expiredKey !== message.key;
  return (
    <p
      role="status"
      aria-live="polite"
      className={`min-h-5 text-sm ${tone === "success" ? "text-success-text" : "text-muted"} ${className}`}
    >
      {show ? message.text : null}
    </p>
  );
}
