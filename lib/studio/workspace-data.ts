import { isStudioMode } from "./modes";
import type { StudioModeId } from "./types";

export interface StudioCourse {
  id: string;
  name: string;
  conceptIds: string[];
  modes: StudioModeId[];
  dailyMinutes: number;
}
export interface StudioReflection {
  text: string;
  resolved: boolean;
  /** Resolving a reflection never changes checked activity evidence. */
  updatedAt: string;
}
export interface StudioExperiment {
  id: string;
  name: string;
  question: string;
  modes: StudioModeId[];
  verdict: "trying" | "keep" | "change" | "drop";
  notes: string;
}
export interface StudioWorkspace {
  courses: StudioCourse[];
  reflections: Record<string, StudioReflection>;
  experiments: StudioExperiment[];
}
export const EMPTY_WORKSPACE: StudioWorkspace = { courses: [], reflections: {}, experiments: [] };
export const MAX_REFLECTIONS = 1200;
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const id = (v: unknown): v is string =>
  typeof v === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v) && v.length <= 100;
const text = (v: unknown, cap: number) => (typeof v === "string" ? v.slice(0, cap) : "");
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Bounded, backward-compatible workspace additions to Studio version 1 backups. */
export function parseWorkspace(value: unknown): StudioWorkspace {
  const source = object(value) ? value : {};
  const courses: StudioCourse[] = [];
  for (const item of list(source.courses)) {
    if (courses.length >= 12) break;
    if (!object(item) || !id(item.id) || courses.some((c) => c.id === item.id)) continue;
    const name = text(item.name, 80).trim();
    const conceptIds = [...new Set(list(item.conceptIds).filter(id))].slice(0, 60);
    const modes = [...new Set(list(item.modes).filter(isStudioMode))].slice(0, 3);
    if (!name || !conceptIds.length || !modes.length) continue;
    courses.push({
      id: item.id,
      name,
      conceptIds,
      modes,
      dailyMinutes:
        typeof item.dailyMinutes === "number" && Number.isFinite(item.dailyMinutes)
          ? Math.max(5, Math.min(90, Math.round(item.dailyMinutes)))
          : 20,
    });
  }
  const reflections = Object.fromEntries(
    Object.entries(object(source.reflections) ? source.reflections : {})
      .filter(([key, item]) => id(key) && object(item))
      .slice(0, MAX_REFLECTIONS)
      .map(([key, item]) => {
        const entry = item as Record<string, unknown>;
        return [
          key,
          {
            text: text(entry.text, 6000),
            resolved: entry.resolved === true,
            updatedAt:
              typeof entry.updatedAt === "string" && Number.isFinite(Date.parse(entry.updatedAt))
                ? entry.updatedAt
                : "1970-01-01T00:00:00.000Z",
          },
        ];
      }),
  );
  const experiments: StudioExperiment[] = [];
  for (const item of list(source.experiments)) {
    if (experiments.length >= 24) break;
    if (!object(item) || !id(item.id) || experiments.some((e) => e.id === item.id)) continue;
    const name = text(item.name, 80).trim();
    const modes = [...new Set(list(item.modes).filter(isStudioMode))].slice(0, 3);
    if (!name || !modes.length) continue;
    experiments.push({
      id: item.id,
      name,
      modes,
      question: text(item.question, 1000),
      notes: text(item.notes, 6000),
      verdict:
        item.verdict === "keep" || item.verdict === "change" || item.verdict === "drop"
          ? item.verdict
          : "trying",
    });
  }
  return { courses, reflections, experiments };
}

export function mergeWorkspace(local: StudioWorkspace, incoming: StudioWorkspace): StudioWorkspace {
  return parseWorkspace({
    courses: [
      ...local.courses,
      ...incoming.courses.filter((c) => !local.courses.some((l) => l.id === c.id)),
    ],
    reflections: {
      ...local.reflections,
      ...Object.fromEntries(
        Object.entries(incoming.reflections).filter(
          ([key]) => !Object.hasOwn(local.reflections, key),
        ),
      ),
    },
    experiments: [
      ...local.experiments,
      ...incoming.experiments.filter((e) => !local.experiments.some((l) => l.id === e.id)),
    ],
  });
}
