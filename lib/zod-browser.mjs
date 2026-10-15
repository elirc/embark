/**
 * `zod` for browser bundles (milestone 12, performance). next.config.ts aliases the bare `zod`
 * specifier to this file for the browser only (`turbopack.resolveAlias` with the `browser`
 * condition); the server, the scripts and the tests use the real package.
 *
 * Why: the app writes `import { z } from "zod"`, and `z` is a namespace object, so a bundler has
 * to keep everything it re-exports: every locale's error messages (about 40 languages), the JSON
 * Schema converters and the schema compiler. None of that is used in the browser. This module
 * re-exports zod 4's classic API from the same files `zod/v4/classic/external.js` uses, minus
 * `z.locales`, `z.core`, `z.toJSONSchema`, `z.fromJSONSchema` and the compiler, which cuts zod
 * from about 92 KiB to about 38 KiB gzipped. English error messages are still installed: zod's
 * `classic/schemas.js` registers them on first schema construction.
 *
 * Kept in step with node_modules/zod/v4/classic/external.js (zod 4.6). If an upgrade adds an
 * export the app uses in client code, add it here; tests/unit/zod-browser.test.ts compares the
 * two export lists and parses with the result.
 */
export * from "../node_modules/zod/v4/classic/schemas.js";
export * from "../node_modules/zod/v4/classic/checks.js";
export * from "../node_modules/zod/v4/classic/errors.js";
export * from "../node_modules/zod/v4/classic/parse.js";
export * from "../node_modules/zod/v4/classic/compat.js";
export {
  globalRegistry,
  registry,
  config,
  memoizer,
  $output,
  $input,
  $brand,
  clone,
  regexes,
  treeifyError,
  prettifyError,
  formatError,
  flattenError,
  TimePrecision,
  util,
  NEVER,
  INVALID,
  toZod,
  getDiscriminatedOption,
} from "../node_modules/zod/v4/core/index.js";
export { deepPartial } from "../node_modules/zod/v4/classic/deep-partial.js";
export { input, output } from "../node_modules/zod/v4/classic/in-out.js";
export {
  ZodISODateTime,
  ZodISODate,
  ZodISOTime,
  ZodISODuration,
} from "../node_modules/zod/v4/classic/iso.js";
export * as iso from "../node_modules/zod/v4/classic/iso.js";
export * as coerce from "../node_modules/zod/v4/classic/coerce.js";

// As in zod's own index.js: `z` and the default export are this module's namespace.
import * as z from "./zod-browser.mjs";
export { z, z as default };
