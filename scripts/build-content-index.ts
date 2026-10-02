/**
 * Writes lib/content/registry.generated.ts: one static import per content module.
 * Runs before `dev` and `build`, and from `validate:content`.
 */
import { REGISTRY_FILE, syncRegistry } from "@/lib/content/registry-sync";

const result = syncRegistry();
console.log(
  `content index: ${result.entries} module(s), ${result.changed ? `wrote ${REGISTRY_FILE}` : "up to date"}`,
);
for (const issue of result.layoutIssues)
  console.warn(`  ! content/${issue.file}: ${issue.message}`);
