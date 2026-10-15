/**
 * File path to editor language. Kept apart from lib/editor/setup.ts (milestone 12, performance)
 * so lib/editor/format.ts, which the project workspace imports up front, does not bundle
 * CodeMirror and its language packs into the page's first load.
 */
export type EditorLanguage = "javascript" | "html" | "css" | "text";

export function languageOf(path: string): EditorLanguage {
  const ext = path.split(".").pop()?.toLowerCase();
  if (ext === "js" || ext === "mjs" || ext === "cjs" || ext === "jsx") return "javascript";
  if (ext === "html" || ext === "htm") return "html";
  if (ext === "css") return "css";
  return "text";
}
