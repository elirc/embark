/**
 * Registry of custom checks (`{ type: "custom", name, args }`). Each lives in its own file in
 * this folder and is added here by name. The content validator rejects unknown names.
 * Use sparingly: prefer the eight built-in check types (SPEC section 7). A custom check's
 * `message` (when it fails) becomes the "Found:" clause after the authored message.
 */
import type { CustomCheckFn } from "../types";
import { logsTypes } from "./logs-types";

export const customChecks: Readonly<Record<string, CustomCheckFn>> = {
  logsTypes,
};
