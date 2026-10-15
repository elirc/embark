/**
 * Content tooling pass 4: helpers for the validator's issue list (scripts/validate-content.ts).
 */
import type { ContentIssue } from "./core";

/**
 * One copy of each issue. The same problem can be found twice (an item reached by two passes,
 * or an issue pushed by a verifier and by its caller), which printed the error list with
 * repeats; identical severity, file, position and message count as one. Order is kept.
 */
export function dedupeIssues(issues: readonly ContentIssue[]): ContentIssue[] {
  const seen = new Set<string>();
  const out: ContentIssue[] = [];
  for (const issue of issues) {
    const key = `${issue.severity}\u0000${issue.file}\u0000${issue.at ?? ""}\u0000${issue.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(issue);
  }
  return out;
}
