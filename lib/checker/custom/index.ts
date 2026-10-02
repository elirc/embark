/**
 * Registry of custom checks (`{ type: "custom", name }`). Each lives in its own file in this
 * folder and is added here by name. The content validator rejects unknown names.
 * Use sparingly: prefer the eight built-in check types (SPEC section 7).
 */
import type { CustomCheckFn } from "../types";

export const customChecks: Readonly<Record<string, CustomCheckFn>> = {};
