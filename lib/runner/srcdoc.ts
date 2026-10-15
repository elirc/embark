/**
 * The sandbox frame's document.
 *
 * The frame is `<iframe sandbox="allow-scripts allow-forms" srcdoc=...>`: an opaque origin
 * (never `allow-same-origin`), so it cannot read the app's cookies, storage or DOM. Its first
 * element is a Content-Security-Policy that blocks every network fetch; workers started from
 * blob URLs inside the frame inherit it. The runtime is inlined because the frame may not load
 * scripts from anywhere.
 *
 * `allow-forms` lets the learner's submit handlers receive real `submit` events (without it the
 * browser drops the submission before the event fires); `form-action 'none'` still blocks every
 * actual submission. See DECISIONS.md.
 */

export const SANDBOX_CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline' blob:",
  "style-src 'unsafe-inline'",
  "img-src data: blob:",
  "font-src data:",
  "media-src data: blob:",
  "connect-src 'none'",
  "worker-src blob:",
  "frame-src 'none'",
  "object-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join("; ");

export const SANDBOX_ATTRIBUTE = "allow-scripts allow-forms";

export type FrameMode = "console" | "dom" | "canvas";

/** Make text safe inside a `<script>` element. */
export function escapeScript(source: string): string {
  return source.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");
}

const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

const CANVAS_STYLE =
  "html,body{margin:0;height:100%;overflow:hidden;background:#fff}" +
  "#hoist-stage{position:fixed;inset:0;width:100%;height:100%;display:block}" +
  "#hoist-overlay{position:fixed;inset:0;overflow:auto;pointer-events:none}" +
  "#hoist-overlay>*{pointer-events:auto}";

export interface SrcdocInput {
  mode: FrameMode;
  runtimeSource: string;
  /** dom mode: the learner's page (scripts already removed by `processHtml`). */
  html?: string;
}

export function buildSrcdoc({ mode, runtimeSource, html }: SrcdocInput): string {
  const config = JSON.stringify({ mode }).replace(/</g, "\\u003c");
  const head =
    `<meta http-equiv="Content-Security-Policy" content="${escapeAttr(SANDBOX_CSP)}" data-hoist-runtime>` +
    // Milestone 12: a srcdoc document inherits the page's referrer policy; a self-navigation
    // started by learner code must not tell the destination which Hoist page it came from.
    `<meta name="referrer" content="no-referrer" data-hoist-runtime>` +
    `<meta name="viewport" content="width=device-width, initial-scale=1" data-hoist-runtime>` +
    (mode === "canvas" ? `<style data-hoist-runtime>${CANVAS_STYLE}</style>` : "") +
    `<script type="application/json" id="hoist-config" data-hoist-runtime>${config}</script>` +
    `<script data-hoist-runtime>${escapeScript(runtimeSource)}</script>`;

  if (mode === "dom") {
    const page = html ?? "";
    const doctype = /^\s*<!doctype[^>]*>/i.exec(page);
    const rest = doctype ? page.slice(doctype[0].length) : page;
    return `<!DOCTYPE html>${head}${rest}`;
  }
  if (mode === "canvas") {
    return `<!DOCTYPE html><html lang="en">${head}<body><canvas id="hoist-stage" role="img" aria-label="Drawing"></canvas><div id="hoist-overlay"></div></body></html>`;
  }
  return `<!DOCTYPE html><html lang="en">${head}<body></body></html>`;
}
