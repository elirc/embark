"use client";

import { explainError } from "@/lib/checker/explain-error";
import type { Files } from "@/lib/content/schemas";
import { renderInline } from "@/lib/mdx/inline";
import type { RuntimeError } from "@/lib/runner/types";

/**
 * A runtime or syntax error: the original message, then the plain-language explanation, the
 * likely cause and what to try (SPEC 5.8). Red marks it as a real error; nothing else is red.
 */
export function ErrorCard({ error, files }: { error: RuntimeError; files: Files }) {
  const help = explainError(error, files);
  const where = error.line
    ? `${error.file ? `${error.file}, ` : ""}line ${error.line}${error.column ? `, column ${error.column}` : ""}`
    : null;
  return (
    <div
      className="rounded-card border border-error/60 bg-surface p-3 text-sm"
      data-testid="error-card"
      data-error-id={help.id}
    >
      <p className="font-mono text-error">
        {error.name}: {error.message}
      </p>
      {where ? <p className="mt-1 text-muted">At {where}</p> : null}
      <p className="mt-2 font-medium">{renderInline(help.title)}</p>
      <p className="mt-1">{renderInline(help.explanation)}</p>
      <p className="mt-1">
        <span className="font-medium">Likely cause: </span>
        {renderInline(help.likelyCause)}
      </p>
      <p className="mt-1">
        <span className="font-medium">Try this: </span>
        {renderInline(help.fixHint)}
      </p>
      {help.code ? (
        <pre className="mt-2 rounded-control border border-border bg-background px-2 py-1 text-code whitespace-pre-wrap">
          <code>{help.code}</code>
        </pre>
      ) : null}
    </div>
  );
}

/** The first error that points at a line in one of the files, for the editor highlight. */
export function errorLineOf(errors: readonly RuntimeError[], files: Files, fallbackFile: string) {
  for (const error of errors) {
    if (!error.line) continue;
    const file = error.file && error.file in files ? error.file : fallbackFile;
    return { file, line: error.line, message: `${error.name}: ${error.message}` };
  }
  return null;
}
