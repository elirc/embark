/**
 * Registry of the learner-facing helper modules, used by the sandbox runtime.
 *
 * Each helper is created once per run, on first import. Learner code imports it through a
 * generated wrapper module (`import { move } from "hoist/pen"`) whose exports read from the
 * object returned here. See lib/helpers/README.md for the learner-facing API.
 */
import { createApi } from "./api";
import { createCard } from "./card";
import { createChart } from "./chart";
import { helperEnv } from "./env";
import { HELPER_EXPORTS, type HelperModuleName } from "./exports";
import { createGrid } from "./grid";
import { createPen, REPLAY_QUIETLY } from "./pen";
import { resetStage } from "./stage";
import { createTestHarness } from "./test";

type HelperObject = Record<string, unknown>;

const factories: Record<HelperModuleName, () => HelperObject> = {
  "hoist/pen": () => createPen() as unknown as HelperObject,
  "hoist/grid": () => createGrid() as unknown as HelperObject,
  "hoist/card": () => createCard() as unknown as HelperObject,
  "hoist/chart": () => createChart() as unknown as HelperObject,
  "hoist/api": () => createApi() as unknown as HelperObject,
  "hoist/test": () => {
    const harness = createTestHarness();
    helperEnv().afterMain(() => harness.run().then(() => undefined));
    const { test, it, describe, expect } = harness;
    return { test, it, describe, expect };
  },
};

const instances = new Map<string, HelperObject>();

export function isHelperName(name: string): name is HelperModuleName {
  return Object.prototype.hasOwnProperty.call(factories, name);
}

/** The helper's API object, created on first use. */
export function getHelper(name: string): HelperObject {
  if (!isHelperName(name)) throw new Error(`There is no helper called "${name}".`);
  let helper = instances.get(name);
  if (!helper) {
    helper = factories[name]();
    instances.set(name, helper);
  }
  return helper;
}

/** Source of the ES module learners import as `name`. */
export function helperModuleSource(name: HelperModuleName, accessor: string): string {
  const lines = [`const h = ${accessor}(${JSON.stringify(name)});`];
  for (const exported of HELPER_EXPORTS[name])
    lines.push(`export const ${exported} = h.${exported};`);
  lines.push("export default h;");
  return lines.join("\n");
}

/** Replay the drawing animation (host `replay` message). */
export function replayDrawings(): void {
  const pen = instances.get("hoist/pen") as { [REPLAY_QUIETLY]?: () => void } | undefined;
  pen?.[REPLAY_QUIETLY]?.();
}

/** Forget every helper instance (tests). */
export function resetHelpers(): void {
  instances.clear();
  resetStage();
}
