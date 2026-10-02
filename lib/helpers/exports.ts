/**
 * The public surface of each learner-facing helper module, as plain data.
 *
 * The host-side linker uses this list to check `import { name } from "hoist/pen"` before
 * anything runs, without loading the helper implementations. A unit test keeps it equal to the
 * real exports and to `HELPER_MODULES` in `lib/content/schemas.ts`.
 */

export const HELPER_EXPORTS = {
  "hoist/pen": [
    "move",
    "turn",
    "penUp",
    "penDown",
    "color",
    "width",
    "goto",
    "circle",
    "fill",
    "home",
    "hide",
    "show",
    "speed",
    "position",
    "heading",
    "replay",
  ],
  "hoist/grid": ["size", "setCell", "getCell", "clear"],
  "hoist/card": ["render", "clear"],
  "hoist/chart": ["bar", "line", "clear"],
  "hoist/api": [
    "BASE_URL",
    "ApiError",
    "request",
    "getJSON",
    "postJSON",
    "getStations",
    "getTides",
    "searchCities",
    "getItems",
    "addItem",
    "deleteItem",
    "simulate",
    "resetSimulation",
  ],
  "hoist/test": ["test", "it", "describe", "expect"],
} as const satisfies Record<string, readonly string[]>;

export type HelperModuleName = keyof typeof HELPER_EXPORTS;

export const HELPER_NAMES = Object.keys(HELPER_EXPORTS) as HelperModuleName[];

/** Names importable from a helper: its named exports plus `default` (the whole API object). */
export function helperExportNames(name: string): readonly string[] | undefined {
  const list = (HELPER_EXPORTS as Record<string, readonly string[]>)[name];
  return list ? [...list, "default"] : undefined;
}
