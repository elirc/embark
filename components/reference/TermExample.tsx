"use client";

import { VisualizeButton } from "@/components/lessons/VisualizeButton";
import { ExampleRunner } from "@/components/workspace/ExampleRunner";
import type { Example } from "@/lib/content/schemas";

/** A glossary term's runnable example (client island on the server-rendered term page). */
export function TermExample({ example, title }: { example: Example; title: string }) {
  return (
    <ExampleRunner
      files={example.files}
      mode={example.mode}
      entry={example.entry}
      title={`Example: ${title}`}
      editorHeight="10rem"
      extraActions={(files) => <VisualizeButton files={files} mode={example.mode} />}
    />
  );
}
