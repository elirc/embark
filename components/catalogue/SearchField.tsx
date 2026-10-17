"use client";

/**
 * A search box for the catalogues (challenge search, glossary filter). Chrome's own cancel
 * button is blue and ignores the palette, so it is hidden and replaced by a token-coloured
 * clear button (24 px+ target, focus ring from the base styles) that returns focus to the box.
 */
import { useRef } from "react";

export function SearchField({
  id,
  value,
  onChange,
  placeholder,
  clearLabel = "Clear the text",
  className = "",
  testId,
}: {
  id: string;
  value: string;
  onChange(value: string): void;
  placeholder?: string;
  clearLabel?: string;
  /** Extra classes for the input (text size). */
  className?: string;
  testId?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="relative">
      <input
        ref={input}
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`h-10 w-full rounded-control border border-control-border bg-surface pr-10 pl-3 text-foreground placeholder:text-muted [&::-webkit-search-cancel-button]:appearance-none ${className}`}
        data-testid={testId}
      />
      {value ? (
        <button
          type="button"
          aria-label={clearLabel}
          onClick={() => {
            onChange("");
            input.current?.focus();
          }}
          className="absolute top-1 right-1 inline-flex h-8 w-8 items-center justify-center rounded-control text-muted hover:bg-background hover:text-foreground"
          data-testid={testId ? `${testId}-clear` : undefined}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      ) : null}
    </div>
  );
}
