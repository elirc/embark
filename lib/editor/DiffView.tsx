"use client";

/**
 * Side-by-side comparison of the learner's file and the step's solution (SPEC 5.6 "Compare with
 * solution"), with @codemirror/merge. Both sides are read-only.
 */
import { MergeView } from "@codemirror/merge";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { syntaxHighlighting } from "@codemirror/language";
import { EditorState, type Extension } from "@codemirror/state";
import { EditorView, lineNumbers } from "@codemirror/view";
import { useEffect, useRef } from "react";
import { languageOf } from "./setup";
import { fontSizeTheme, hoistEditorTheme, hoistHighlightStyle } from "./theme";

function lang(path: string): Extension {
  const l = languageOf(path);
  return l === "javascript" ? javascript() : l === "html" ? html() : l === "css" ? css() : [];
}

export default function DiffView({
  path,
  mine,
  solution,
  fontSize = 14,
}: {
  path: string;
  mine: string;
  solution: string;
  fontSize?: number;
}) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    const common = (label: string): Extension[] => [
      lineNumbers(),
      syntaxHighlighting(hoistHighlightStyle),
      hoistEditorTheme,
      fontSizeTheme(fontSize),
      lang(path),
      EditorState.readOnly.of(true),
      EditorView.editable.of(false),
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ "aria-label": label, tabindex: "0" }),
    ];
    const view = new MergeView({
      a: { doc: mine, extensions: common(`Your ${path}`) },
      b: { doc: solution, extensions: common(`Solution ${path}`) },
      parent: host.current,
      highlightChanges: true,
      gutter: true,
    });
    return () => view.destroy();
  }, [path, mine, solution, fontSize]);

  return (
    <div>
      <div className="mb-2 grid grid-cols-2 gap-2 text-sm font-medium">
        <p>Your code</p>
        <p>Solution after this step</p>
      </div>
      <div
        ref={host}
        className="max-h-[60vh] overflow-auto rounded-control border border-border"
        data-testid="diff-view"
      />
    </div>
  );
}
