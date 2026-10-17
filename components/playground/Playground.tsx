"use client";

/**
 * The playground (SPEC 5.12): free-form code in three modes (console, page with HTML/CSS/JS
 * tabs, canvas with the helper libraries), live preview for page and canvas (400 ms debounce),
 * templates, share links in the URL fragment (`/playground#v1.…`, lib/share), named snippets
 * (lib/playground/snippets.ts) and the visualizer.
 *
 * What opens first: a share link in the fragment, else this device's working copy, else the
 * blank template. A link that cannot be decoded says so and leaves a usable editor.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  COMMON_SHORTCUTS,
  ShortcutHelp,
  type ShortcutRow,
} from "@/components/challenges/ShortcutHelp";
import { VisualizeButton } from "@/components/lessons/VisualizeButton";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { ConsolePanel } from "@/components/workspace/ConsolePanel";
import {
  errorLineOf,
  FrameLinksContext,
  useEditorFrameLinks,
} from "@/components/workspace/ErrorCard";
import { Preview } from "@/components/workspace/Preview";
import { inDialog, isTypingTarget } from "@/components/workspace/ShortcutsDialog";
import { buildRequest, inferHelpers } from "@/lib/checker/request";
import type { Files, RunMode } from "@/lib/content/schemas";
import { EditorSkeleton, LazyCodeEditor, type CodeEditorHandle } from "@/lib/editor/LazyCodeEditor";
import { loadDraft, saveDraft } from "@/lib/playground/draft";
import {
  deleteSnippet,
  listSnippets,
  saveSnippetLocally,
  syncSnippet,
  type Snippet,
} from "@/lib/playground/snippets";
import {
  entryFor,
  filesForMode,
  getTemplate,
  MODE_FILES,
  MODE_LABELS,
  MODES,
  orderFiles,
  parseFixtures,
  TEMPLATES,
  type PlaygroundTemplate,
} from "@/lib/playground/templates";
import { useReducedMotion, useReducedMotionAttribute } from "@/lib/settings/use-settings";
import { decodeShare, encodeShare, ShareDecodeError } from "@/lib/share/encode";
import { usePreviewRunner } from "@/lib/workspace/use-runner";
import { HelperReference } from "./HelperReference";

const SHORTCUTS: ShortcutRow[] = [
  [["Ctrl", "Enter"], "Run (Cmd + Enter on a Mac)"],
  ...COMMON_SHORTCUTS,
];

interface Workspace {
  mode: RunMode;
  files: Files;
  /** Bumped when files are replaced from outside (template, link, snippet): remounts the editor. */
  version: number;
  snippet: { id: string; name: string } | null;
}

type Message = { text: string; key: number; tone?: "neutral" | "success" };

/** Plain-language versions of the share decoder's reasons (lib/share/encode.ts). */
const PLAIN_REASONS: Record<string, string> = {
  "the link is not valid base64url": "the link has characters that do not belong in it",
  "the link contains stray characters": "the link has characters that do not belong in it",
};

/** A decoder reason as the second sentence of the message: plain words, capitalised. */
export function linkErrorReason(message: string): string {
  const reason = (PLAIN_REASONS[message.replace(/\.$/, "")] ?? message).replace(/\.?$/, ".");
  return reason.charAt(0).toUpperCase() + reason.slice(1);
}

/**
 * Files a mode does not use (the page's index.html and style.css in console and canvas modes).
 * They stay in the workspace, so switching back to Page restores them, but get no tab
 * (review pass: Canvas mode showed the page's files).
 */
export function visibleFiles(files: Files, mode: RunMode): string[] {
  const unused = MODES.flatMap((m) => MODE_FILES[m]).filter((p) => !MODE_FILES[mode].includes(p));
  return orderFiles(files, mode).filter((p) => !unused.includes(p));
}

/**
 * What the playground opens with: the shared program in `hash` (`v1.…`), else this device's
 * working copy, else the blank template. A bad link is reported, never thrown.
 */
export async function initialWorkspace(hash: string): Promise<{
  workspace: Omit<Workspace, "version">;
  fromLink: boolean;
  linkError: string | null;
}> {
  let linkError: string | null = null;
  if (hash) {
    try {
      const payload = await decodeShare(hash);
      return {
        workspace: { mode: payload.mode, files: payload.files, snippet: null },
        fromLink: true,
        linkError: null,
      };
    } catch (error) {
      const reason = error instanceof ShareDecodeError ? ` ${linkErrorReason(error.message)}` : "";
      linkError = `This share link could not be opened.${reason} It may have been cut short when it was copied. Ask for the link again; meanwhile the editor below works as usual.`;
    }
  }
  const draft = loadDraft();
  if (draft) {
    return {
      workspace: {
        mode: draft.mode,
        files: draft.files,
        snippet: draft.snippetId
          ? { id: draft.snippetId, name: draft.snippetName ?? "Snippet" }
          : null,
      },
      fromLink: false,
      linkError,
    };
  }
  const blank = getTemplate("blank")!;
  return {
    workspace: { mode: blank.mode, files: blank.files, snippet: null },
    fromLink: false,
    linkError,
  };
}

const firstFile = (files: Files, mode: RunMode) =>
  MODE_FILES[mode].find((p) => p in files) ?? visibleFiles(files, mode)[0] ?? "main.js";

export function Playground() {
  useReducedMotionAttribute();
  const reduced = useReducedMotion();
  const [ws, setWs] = useState<Workspace | null>(null);
  const [active, setActive] = useState("main.js");
  const [message, setMessage] = useState<Message | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"templates" | "save" | "snippets" | "shortcuts" | null>(
    null,
  );
  const [snippets, setSnippets] = useState<Snippet[] | null>(null);
  const [saveName, setSaveName] = useState("");
  const handle = useRef<CodeEditorHandle | null>(null);
  const fromLink = useRef(false);
  const mode = ws?.mode ?? "console";
  const runner = usePreviewRunner(mode);

  const say = (text: string, tone: Message["tone"] = "neutral") =>
    setMessage((prev) => ({ text, key: (prev?.key ?? 0) + 1, tone }));

  const load = useCallback((next: Omit<Workspace, "version">) => {
    setWs((prev) => ({ ...next, version: (prev?.version ?? 0) + 1 }));
    setActive(firstFile(next.files, next.mode));
    setShareUrl(null);
  }, []);

  // Open a share link, else the working copy, else the blank template; again on hashchange.
  useEffect(() => {
    let cancelled = false;
    const open = async () => {
      const opened = await initialWorkspace(window.location.hash.slice(1));
      if (cancelled) return;
      fromLink.current = opened.fromLink;
      setLinkError(opened.linkError);
      load(opened.workspace);
      if (opened.fromLink) {
        setMessage((prev) => ({
          text: "Opened a shared program. Your changes stay on this device until you share again.",
          key: (prev?.key ?? 0) + 1,
        }));
      }
    };
    void open();
    const onHash = () => void open();
    window.addEventListener("hashchange", onHash);
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", onHash);
    };
  }, [load]);

  const fixtures = useMemo(() => (ws ? parseFixtures(ws.files) : { fixtures: [] }), [ws]);

  const request = useCallback(
    (w: Workspace) =>
      buildRequest(
        w.files,
        {
          mode: w.mode,
          entry: entryFor(w.files, w.mode),
          fixtures: parseFixtures(w.files).fixtures,
          animate: !reduced,
        },
        "playground",
      ),
    [reduced],
  );

  const run = useCallback(() => {
    if (ws) void runner.run(request(ws));
  }, [ws, runner, request]);

  // Live preview for page and canvas: once after a load, then 400 ms after each change.
  const wsRef = useRef(ws);
  useEffect(() => {
    wsRef.current = ws;
  });
  const version = ws?.version;
  useEffect(() => {
    const current = wsRef.current;
    if (!current || current.mode === "console") return;
    // Wait a frame so the preview container is mounted for the (new) sandbox.
    const raf = requestAnimationFrame(() => void runner.run(request(current)));
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, mode]);

  // Keep this device's working copy (debounced).
  useEffect(() => {
    if (!ws) return;
    const timer = setTimeout(
      () =>
        saveDraft({
          mode: ws.mode,
          files: ws.files,
          snippetId: ws.snippet?.id,
          snippetName: ws.snippet?.name,
        }),
      300,
    );
    return () => clearTimeout(timer);
  }, [ws]);

  // The address no longer matches the code: drop the old fragment so a reload keeps the
  // learner's work (an edit, a template, a snippet or a mode switch), not the link's program.
  const leaveLink = () => {
    if (!fromLink.current) return;
    fromLink.current = false;
    try {
      window.history.replaceState(null, "", window.location.pathname);
    } catch {
      // ignore
    }
  };

  const onEdit = (path: string, text: string) => {
    if (!ws || ws.files[path] === text) return;
    const next: Workspace = { ...ws, files: { ...ws.files, [path]: text } };
    setWs(next);
    setShareUrl(null);
    leaveLink();
    if (next.mode !== "console") void runner.schedule(request(next));
  };

  const switchMode = (nextMode: RunMode) => {
    if (!ws || nextMode === ws.mode) return;
    const files = filesForMode(ws.files, nextMode);
    leaveLink();
    setWs({ ...ws, mode: nextMode, files });
    setActive(firstFile(files, nextMode));
    runner.reset();
  };

  const applyTemplate = (template: PlaygroundTemplate) => {
    leaveLink();
    load({ mode: template.mode, files: template.files, snippet: null });
    runner.reset();
    setDialog(null);
    say(`Loaded the “${template.title}” template.`);
  };

  const share = async () => {
    if (!ws) return;
    const encoded = await encodeShare({
      mode: ws.mode,
      files: ws.files,
      helpers: inferHelpers(ws.files),
    });
    const url = `${window.location.origin}/playground#${encoded}`;
    setShareUrl(url);
    try {
      await navigator.clipboard.writeText(url);
      say("Link copied. Anyone with it sees this code; nothing is stored on a server.", "success");
    } catch {
      say("Copy the link below to share this code.");
    }
  };

  const refreshSnippets = useCallback(async () => setSnippets(await listSnippets()), []);

  const save = async (asNew: boolean) => {
    if (!ws) return;
    // The device copy first (the dialog closes at once), then the account copy if signed in.
    const snippet = await saveSnippetLocally({
      id: asNew ? undefined : ws.snippet?.id,
      name: saveName,
      mode: ws.mode,
      files: ws.files,
    });
    setWs((current) =>
      current ? { ...current, snippet: { id: snippet.id, name: snippet.name } } : current,
    );
    setDialog(null);
    say(`Saved “${snippet.name}” on this device.`, "success");
    void refreshSnippets();
    if (await syncSnippet(snippet)) say(`Saved “${snippet.name}” to your account.`, "success");
  };

  // Ctrl/Cmd+Enter outside the editor runs; ? lists the shortcuts.
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key === "Enter") {
        if (inDialog(event.target)) return;
        event.preventDefault();
        runRef.current();
        return;
      }
      if (event.key === "?" && !mod && !event.altKey && !isTypingTarget(event.target)) {
        event.preventDefault();
        setDialog("shortcuts");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const files = ws?.files ?? {};
  const tabs = ws ? visibleFiles(ws.files, ws.mode) : [];
  const shownFile = ws && !tabs.includes(active) ? firstFile(ws.files, ws.mode) : active;
  const frameLinks = useEditorFrameLinks(handle, tabs, setActive);
  const errorLine = errorLineOf(runner.state.errors, files, entryFor(files, mode));

  return (
    <div
      className="mx-auto max-w-7xl px-4 py-6"
      data-testid="playground"
      data-ready={ws ? "true" : "false"}
      data-mode={mode}
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold sm:text-4xl">Playground</h1>
          <p className="text-muted">
            {ws?.snippet ? (
              <>
                Snippet:{" "}
                <span className="font-medium text-foreground" data-testid="snippet-name">
                  {ws.snippet.name}
                </span>
              </>
            ) : (
              "Write anything, run it, share it by link."
            )}
          </p>
        </div>
        <div
          role="group"
          aria-label="Mode"
          className="inline-flex rounded-control border border-control-border bg-surface p-0.5"
          data-testid="mode-switch"
        >
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={m === mode}
              disabled={!ws}
              onClick={() => switchMode(m)}
              className={`h-9 rounded-control px-3 text-sm font-medium ${
                m === mode ? "bg-accent text-on-accent" : "text-foreground hover:bg-background"
              }`}
            >
              {MODE_LABELS[m]}
            </button>
          ))}
        </div>
      </header>

      {linkError ? (
        <div
          role="alert"
          className="mt-4 rounded-card border border-border bg-surface p-3 text-sm"
          data-testid="link-error"
        >
          {linkError}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2" data-print-hide>
        <Button
          onClick={run}
          disabled={!ws}
          aria-keyshortcuts="Control+Enter Meta+Enter"
          data-testid="run"
        >
          Run
        </Button>
        <Button variant="secondary" onClick={() => void share()} disabled={!ws} data-testid="share">
          Share
        </Button>
        <Button
          variant="secondary"
          disabled={!ws}
          onClick={() => {
            setSaveName(ws?.snippet?.name ?? "");
            setDialog("save");
          }}
          data-testid="save-snippet"
        >
          Save
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setDialog("snippets");
            void refreshSnippets();
          }}
          data-testid="open-snippets"
        >
          Snippets
        </Button>
        <Button
          variant="secondary"
          onClick={() => setDialog("templates")}
          data-testid="open-templates"
        >
          Templates
        </Button>
        {ws ? <VisualizeButton files={ws.files} mode={ws.mode} /> : null}
        {/* Keyboard shortcuts mean nothing on a touch-only device. */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setDialog("shortcuts")}
          aria-keyshortcuts="?"
          className="not-any-pointer-fine:hidden"
        >
          Shortcuts
        </Button>
      </div>
      <Notice
        message={message}
        tone={message?.tone ?? "neutral"}
        timeoutMs={8000}
        className="mt-2"
      />
      {shareUrl ? (
        <div className="mt-2 flex max-w-3xl flex-wrap items-center gap-2" data-testid="share-panel">
          <label htmlFor="share-link" className="text-sm font-medium">
            Share link
          </label>
          <input
            id="share-link"
            readOnly
            value={shareUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="h-9 min-w-0 flex-1 rounded-control border border-control-border bg-surface px-2 font-mono text-xs text-foreground"
            data-testid="share-link"
          />
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section aria-label="Code" className="min-w-0 space-y-2">
          {tabs.length > 1 ? (
            <div
              role="group"
              aria-label="Files"
              className="flex flex-wrap gap-1"
              data-testid="file-tabs"
            >
              {tabs.map((p) => (
                <Button
                  key={p}
                  size="sm"
                  variant={p === shownFile ? "secondary" : "ghost"}
                  aria-pressed={p === shownFile}
                  onClick={() => setActive(p)}
                >
                  {p}
                </Button>
              ))}
            </div>
          ) : null}
          {ws ? (
            <LazyCodeEditor
              key={ws.version}
              files={ws.files}
              activeFile={shownFile}
              label={`Playground editor, ${shownFile}`}
              onChange={onEdit}
              onRun={run}
              onCheck={run}
              errorLine={errorLine}
              handleRef={handle}
              testHook
              height="min(60dvh, 32rem)"
            />
          ) : (
            <EditorSkeleton height="min(60dvh, 32rem)" lines={10} />
          )}
          {fixtures.error ? (
            <p className="text-sm" data-testid="fixtures-error">
              {fixtures.error}
            </p>
          ) : null}
          {mode === "canvas" ? <HelperReference /> : null}
        </section>

        <section aria-label="Result" className="min-w-0 space-y-3">
          {mode !== "console" ? (
            <Preview
              key={mode}
              runner={runner}
              mode={mode}
              emptyText={mode === "dom" ? "Your page appears here." : "Your drawing appears here."}
              // Replay sits with the drawing it replays, not in the toolbar where it appeared
              // between Run and Share after a run and moved every button after it (review pass).
              actions={
                mode === "canvas" ? (
                  runner.state.status === "done" ? (
                    <Button size="sm" variant="ghost" onClick={() => runner.replay()}>
                      Replay
                    </Button>
                  ) : null
                ) : undefined
              }
            />
          ) : null}
          <FrameLinksContext value={frameLinks}>
            <ConsolePanel
              entries={runner.state.console}
              errors={runner.state.errors}
              files={files}
              status={runner.state.status}
              truncated={runner.state.result?.truncated}
              label="Playground console output"
              emptyText={
                mode === "console"
                  ? "Press Run (Ctrl + Enter) to see what your program prints."
                  : "Anything your code logs shows up here."
              }
            />
          </FrameLinksContext>
        </section>
      </div>

      <Dialog
        open={dialog === "templates"}
        onOpenChange={(o) => setDialog(o ? "templates" : null)}
        title="Start from a template"
        description="A template replaces the code in the editor. Save a snippet first if you want to keep it."
      >
        <ul className="space-y-2" data-testid="template-list">
          {TEMPLATES.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => applyTemplate(t)}
                className="w-full rounded-card border border-border bg-background p-3 text-left hover:border-accent"
                data-template={t.id}
              >
                <span className="block font-medium">
                  {t.title}{" "}
                  <span className="text-sm font-normal text-muted">· {MODE_LABELS[t.mode]}</span>
                </span>
                <span className="block text-sm text-muted">{t.description}</span>
              </button>
            </li>
          ))}
        </ul>
      </Dialog>

      <Dialog
        open={dialog === "save"}
        onOpenChange={(o) => setDialog(o ? "save" : null)}
        title="Save as a snippet"
        description="Snippets stay on this device. When you are signed in they are saved to your account too."
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void save(false);
          }}
        >
          <div className="space-y-1">
            <label htmlFor="snippet-name" className="block font-medium">
              Name
            </label>
            <input
              id="snippet-name"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              maxLength={80}
              placeholder="My snippet"
              className="h-10 w-full rounded-control border border-control-border bg-surface px-3 text-foreground placeholder:text-muted"
              data-testid="snippet-name-input"
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            {ws?.snippet ? (
              <Button variant="secondary" onClick={() => void save(true)}>
                Save as new
              </Button>
            ) : null}
            <Button type="submit" data-testid="confirm-save">
              {ws?.snippet ? "Save changes" : "Save"}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={dialog === "snippets"}
        onOpenChange={(o) => setDialog(o ? "snippets" : null)}
        title="Your snippets"
        description="Saved on this device (and in your account when signed in)."
      >
        {snippets === null ? (
          <p className="text-muted">Loading…</p>
        ) : snippets.length === 0 ? (
          <p className="text-muted">
            No snippets yet. Use Save to keep the code you are working on.
          </p>
        ) : (
          <ul className="space-y-2" data-testid="snippet-list">
            {snippets.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-background p-3"
                data-snippet={s.id}
              >
                <span className="min-w-0">
                  <span className="block font-medium break-words">{s.name}</span>
                  <span className="block text-sm text-muted">
                    {MODE_LABELS[s.mode]} · {new Date(s.updatedAt).toLocaleString()}
                  </span>
                </span>
                <span className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      leaveLink();
                      load({ mode: s.mode, files: s.files, snippet: { id: s.id, name: s.name } });
                      runner.reset();
                      setDialog(null);
                      say(`Opened “${s.name}”.`);
                    }}
                    aria-label={`Open ${s.name}`}
                  >
                    Open
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      await deleteSnippet(s.id);
                      if (ws?.snippet?.id === s.id) setWs({ ...ws, snippet: null });
                      await refreshSnippets();
                      say(`Deleted “${s.name}”.`);
                    }}
                    aria-label={`Delete ${s.name}`}
                  >
                    Delete
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Dialog>

      <ShortcutHelp
        open={dialog === "shortcuts"}
        onOpenChange={(o) => setDialog(o ? "shortcuts" : null)}
        shortcuts={SHORTCUTS}
      />
    </div>
  );
}
