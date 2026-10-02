"use client";

import { useId, type InputHTMLAttributes, type ReactNode } from "react";

export const inputClasses =
  "h-11 w-full rounded-control border border-control-border bg-surface px-3 text-body text-foreground " +
  "placeholder:text-muted aria-[invalid=true]:border-error";

/**
 * A labelled text input with an optional hint and an error message. The hint and error are
 * linked with `aria-describedby`; an error sets `aria-invalid`.
 */
export function Field({
  label,
  hint,
  error,
  className = "",
  ...input
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  className?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={inputClasses}
        {...input}
      />
      {hint ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-sm text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** A form-level message (an error from the server, or a quiet confirmation). */
export function FormMessage({
  tone,
  children,
  id,
}: {
  tone: "error" | "success" | "neutral";
  children: ReactNode;
  id?: string;
}) {
  const color =
    tone === "error"
      ? "border-error text-error"
      : tone === "success"
        ? "border-success text-success-text"
        : "border-border text-muted";
  return (
    <p
      id={id}
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-control border bg-surface px-3 py-2 text-sm ${color}`}
    >
      {children}
    </p>
  );
}
