/**
 * Fence info string or file name to a highlight language. Split out of lib/mdx/highlight.tsx
 * (milestone 12, performance) so client components can pick a language without bundling the
 * Lezer parsers.
 */
export type CodeLanguage = "javascript" | "html" | "css" | "text";

/** Map a fence info string or file name to a language. */
export function codeLanguage(hint: string | undefined): CodeLanguage {
  const h = (hint ?? "").toLowerCase().replace(/^language-/, "");
  const ext = h.includes(".") ? h.split(".").pop()! : h;
  if (["js", "javascript", "mjs", "jsx"].includes(ext)) return "javascript";
  if (["html", "htm"].includes(ext)) return "html";
  if (ext === "css") return "css";
  return "text";
}
