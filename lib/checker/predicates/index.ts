/**
 * Registry of named predicates for `helperCalls` checks (`{ predicate: "name", args }`).
 * Each lives in its own file in this folder and is added here by name. The content
 * validator rejects unknown names.
 */
import type { HelperCallPredicate } from "../types";

export const helperCallPredicates: Readonly<Record<string, HelperCallPredicate>> = {};
