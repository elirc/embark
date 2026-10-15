"use client";

import { useSyncExternalStore } from "react";
import {
  EMPTY_STUDIO,
  MAX_ATTEMPTS,
  MAX_COLLECTIONS,
  MAX_IMPORT_BYTES,
  MAX_SAVED_CONCEPTS,
  STUDIO_STORAGE_KEY,
  mergeStudioData,
  parseStudioData,
} from "./data";
import type {
  ModeRating,
  StudioAttempt,
  StudioData,
  StudioDraft,
  StudioModeId,
  StudioPreset,
} from "./types";
import {
  MAX_REFLECTIONS,
  parseWorkspace,
  type StudioCourse,
  type StudioExperiment,
  type StudioReflection,
} from "./workspace-data";

interface Snapshot {
  data: StudioData;
  ready: boolean;
  storageError: boolean;
}
type Updater = (data: StudioData) => StudioData;
const serverSnapshot: Snapshot = { data: EMPTY_STUDIO, ready: false, storageError: false };
let snapshot: Snapshot | null = null;
const listeners = new Set<() => void>();
/** Typing writes (notes, drafts, feedback) wait this long so a keystroke never serializes all data. */
export const STUDIO_WRITE_DELAY_MS = 300;
/** Deferred changes not yet in storage, kept so another tab's update can be replayed under them. */
let pending: Updater[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let pageListenersInstalled = false;

function read(): Snapshot {
  try {
    const raw = window.localStorage.getItem(STUDIO_STORAGE_KEY);
    return {
      data: raw ? parseStudioData(JSON.parse(raw)) : structuredClone(EMPTY_STUDIO),
      ready: true,
      storageError: false,
    };
  } catch {
    return {
      data: snapshot?.data ?? structuredClone(EMPTY_STUDIO),
      ready: true,
      storageError: true,
    };
  }
}

function getSnapshot() {
  if (!snapshot) snapshot = typeof window === "undefined" ? serverSnapshot : read();
  return snapshot;
}

function emit() {
  listeners.forEach((listener) => listener());
}

/** Write to storage; false when the browser refuses (quota, privacy mode). */
function persist(data: StudioData) {
  try {
    window.localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

function clearFlushTimer() {
  if (flushTimer !== null) clearTimeout(flushTimer);
  flushTimer = null;
}

/**
 * Write deferred changes now. Runs on `pagehide`, when the page is hidden, before imports and
 * exports, and when the debounce elapses. A failed write sets `storageError`, exactly as a
 * failed immediate write does.
 */
export function flushStudio() {
  clearFlushTimer();
  if (!pending.length || !snapshot) return;
  pending = [];
  const storageError = !persist(snapshot.data);
  if (storageError !== snapshot.storageError) {
    snapshot = { ...snapshot, storageError };
    emit();
  }
}

/** One storage listener for every subscriber: parse another tab's write once, then fan out. */
function onStorage(event: StorageEvent) {
  if (event.key !== STUDIO_STORAGE_KEY && event.key !== null) return;
  const next = read();
  // Unsaved typing in this tab stays on top of the other tab's data, as it would have if it
  // had been written immediately after that update.
  snapshot =
    pending.length && !next.storageError
      ? { ...next, data: pending.reduce((data, updater) => updater(data), next.data) }
      : next;
  emit();
}

function onVisibilityChange() {
  if (document.visibilityState === "hidden") flushStudio();
}

function installPageListeners() {
  if (pageListenersInstalled) return;
  pageListenersInstalled = true;
  // Never removed: a write pending after the last Studio component unmounts must still land.
  window.addEventListener("pagehide", flushStudio);
  document.addEventListener("visibilitychange", onVisibilityChange);
}

function subscribe(listener: () => void) {
  installPageListeners();
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

/**
 * Apply a change. Immediate writes (the default) also carry any deferred changes. Deferred
 * writes update memory and the UI at once and reach storage after STUDIO_WRITE_DELAY_MS.
 */
function update(updater: Updater, { defer = false }: { defer?: boolean } = {}) {
  const current = getSnapshot();
  const data = updater(current.data);
  if (data === current.data) return;
  if (defer) {
    pending.push(updater);
    snapshot = { data, ready: true, storageError: current.storageError };
    clearFlushTimer();
    flushTimer = setTimeout(flushStudio, STUDIO_WRITE_DELAY_MS);
  } else {
    pending = [];
    clearFlushTimer();
    snapshot = { data, ready: true, storageError: !persist(data) };
  }
  emit();
}

const actions = {
  saveCourse(course: Omit<StudioCourse, "id"> & { id?: string }) {
    const current = getSnapshot().data.workspace;
    if (!current.courses.some((c) => c.id === course.id) && current.courses.length >= 12)
      throw new Error("You can keep twelve courses. Remove one to make room.");
    const clean = parseWorkspace({
      courses: [{ ...course, id: course.id ?? `course-${crypto.randomUUID()}` }],
    }).courses[0];
    if (!clean) throw new Error("Add a course name, concepts, and at least one teaching mode.");
    update((data) => ({
      ...data,
      workspace: {
        ...data.workspace,
        courses: data.workspace.courses.some((c) => c.id === clean.id)
          ? data.workspace.courses.map((c) => (c.id === clean.id ? clean : c))
          : [...data.workspace.courses, clean],
      },
    }));
  },
  removeCourse(id: string) {
    update((data) => ({
      ...data,
      workspace: { ...data.workspace, courses: data.workspace.courses.filter((c) => c.id !== id) },
    }));
  },
  setReflection(conceptId: string, reflection: Pick<StudioReflection, "text" | "resolved">) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(conceptId) || conceptId.length > 100) return;
    const saved = getSnapshot().data.workspace.reflections;
    if (!Object.hasOwn(saved, conceptId) && Object.keys(saved).length >= MAX_REFLECTIONS)
      throw new Error(
        "You can keep 1,200 reflections. Delete a saved reflection to add another; existing reflections can still be edited.",
      );
    const clean = {
      text: reflection.text.slice(0, 6000),
      resolved: reflection.resolved,
      updatedAt: new Date().toISOString(),
    };
    update((data) => ({
      ...data,
      workspace: {
        ...data.workspace,
        reflections: { ...data.workspace.reflections, [conceptId]: clean },
      },
    }));
  },
  removeReflection(conceptId: string) {
    update((data) => {
      if (!Object.hasOwn(data.workspace.reflections, conceptId)) return data;
      const reflections = { ...data.workspace.reflections };
      delete reflections[conceptId];
      return { ...data, workspace: { ...data.workspace, reflections } };
    });
  },
  saveExperiment(experiment: Omit<StudioExperiment, "id"> & { id?: string }) {
    const current = getSnapshot().data.workspace;
    if (
      !current.experiments.some((e) => e.id === experiment.id) &&
      current.experiments.length >= 24
    )
      throw new Error("You can keep twenty-four experiments. Remove one to make room.");
    const clean = parseWorkspace({
      experiments: [{ ...experiment, id: experiment.id ?? `experiment-${crypto.randomUUID()}` }],
    }).experiments[0];
    if (!clean) throw new Error("Name the experiment and choose at least one mode.");
    update((data) => ({
      ...data,
      workspace: {
        ...data.workspace,
        experiments: data.workspace.experiments.some((e) => e.id === clean.id)
          ? data.workspace.experiments.map((e) => (e.id === clean.id ? clean : e))
          : [...data.workspace.experiments, clean],
      },
    }));
  },
  removeExperiment(id: string) {
    update((data) => ({
      ...data,
      workspace: {
        ...data.workspace,
        experiments: data.workspace.experiments.filter((e) => e.id !== id),
      },
    }));
  },
  setWeeklyGoal(value: number) {
    if (!Number.isInteger(value) || value < 1 || value > 60) return;
    update((data) => ({ ...data, weeklyGoal: value }));
  },
  setConfidence(conceptId: string, confidence: 1 | 2 | 3) {
    update((data) => ({ ...data, confidence: { ...data.confidence, [conceptId]: confidence } }));
  },
  savePreset(name: string, items: StudioPreset["items"]) {
    const clean = name.trim().slice(0, 80);
    if (!clean) throw new Error("Give this session a name.");
    if (getSnapshot().data.presets.length >= 16)
      throw new Error("Remove a saved session to make room. You can keep 16.");
    if (!items.length) throw new Error("Choose some activities first.");
    const preset = parseStudioData({
      version: 1,
      presets: [{ id: `preset-${crypto.randomUUID()}`, name: clean, items }],
    }).presets[0];
    if (!preset) throw new Error("Choose valid activities before saving a session.");
    update((data) => ({ ...data, presets: [...data.presets, preset] }));
  },
  removePreset(id: string) {
    update((data) => ({ ...data, presets: data.presets.filter((preset) => preset.id !== id) }));
  },
  createCollection(name: string) {
    const clean = name.trim().slice(0, 80);
    if (!clean) throw new Error("Give your collection a name.");
    if (getSnapshot().data.collections.length >= MAX_COLLECTIONS)
      throw new Error("You can keep up to 24 collections. Rename or remove one to make room.");
    const id = `collection-${crypto.randomUUID()}`;
    update((data) => ({
      ...data,
      collections: [...data.collections, { id, name: clean, conceptIds: [] }],
    }));
    return id;
  },
  renameCollection(id: string, name: string) {
    const clean = name.trim().slice(0, 80);
    if (!clean) return;
    update((data) => ({
      ...data,
      collections: data.collections.map((item) =>
        item.id === id ? { ...item, name: clean } : item,
      ),
    }));
  },
  removeCollection(id: string) {
    update((data) => ({ ...data, collections: data.collections.filter((item) => item.id !== id) }));
  },
  toggleCollectionConcept(id: string, conceptId: string) {
    update((data) => ({
      ...data,
      collections: data.collections.map((item) =>
        item.id !== id
          ? item
          : {
              ...item,
              conceptIds: item.conceptIds.includes(conceptId)
                ? item.conceptIds.filter((value) => value !== conceptId)
                : [...item.conceptIds, conceptId].slice(0, MAX_SAVED_CONCEPTS),
            },
      ),
    }));
  },
  addCollectionConcepts(id: string, conceptIds: string[]) {
    update((data) => ({
      ...data,
      collections: data.collections.map((item) =>
        item.id === id
          ? {
              ...item,
              conceptIds: [...new Set([...item.conceptIds, ...conceptIds])].slice(
                0,
                MAX_SAVED_CONCEPTS,
              ),
            }
          : item,
      ),
    }));
  },
  setDraft(conceptId: string, modeId: StudioModeId, draft: StudioDraft) {
    update(
      (data) => ({
        ...data,
        drafts: {
          ...data.drafts,
          [`${conceptId}:${modeId}`]: {
            text: draft.text.slice(0, 10000),
            checks: [
              ...new Set(
                draft.checks.filter((index) => Number.isInteger(index) && index >= 0 && index < 16),
              ),
            ],
          },
        },
      }),
      { defer: true },
    );
  },
  recordAttempt(conceptId: string, modeId: StudioModeId, outcome: StudioAttempt["outcome"]) {
    update((data) => ({
      ...data,
      attempts: [
        ...data.attempts,
        { conceptId, modeId, outcome, at: new Date().toISOString() },
      ].slice(-MAX_ATTEMPTS),
      workspace:
        (outcome === "incorrect" || outcome === "revisit") &&
        data.workspace.reflections[conceptId]?.resolved
          ? {
              ...data.workspace,
              reflections: {
                ...data.workspace.reflections,
                [conceptId]: { ...data.workspace.reflections[conceptId], resolved: false },
              },
            }
          : data.workspace,
    }));
  },
  setNote(conceptId: string, text: string) {
    update((data) => ({ ...data, notes: { ...data.notes, [conceptId]: text.slice(0, 10000) } }), {
      defer: true,
    });
  },
  toggleBookmark(conceptId: string) {
    update((data) => ({
      ...data,
      bookmarks: data.bookmarks.includes(conceptId)
        ? data.bookmarks.filter((id) => id !== conceptId)
        : [...data.bookmarks, conceptId],
    }));
  },
  setRating(modeId: StudioModeId, rating: ModeRating) {
    update((data) => ({ ...data, ratings: { ...data.ratings, [modeId]: rating } }));
  },
  setFeedback(modeId: StudioModeId, text: string) {
    update((data) => ({ ...data, feedback: { ...data.feedback, [modeId]: text.slice(0, 3000) } }), {
      defer: true,
    });
  },
  setPreferredMode(modeId: StudioModeId) {
    update((data) => ({ ...data, preferredMode: modeId }));
  },
  visit(conceptId: string, modeId: StudioModeId) {
    update((data) =>
      data.lastVisited?.conceptId === conceptId && data.lastVisited.modeId === modeId
        ? data
        : { ...data, lastVisited: { conceptId, modeId } },
    );
  },
  restoreModes() {
    update((data) => ({ ...data, ratings: {}, preferredMode: "walkthrough" }));
  },
  importData(text: string) {
    if (text.length > MAX_IMPORT_BYTES || new Blob([text]).size > MAX_IMPORT_BYTES)
      throw new Error("This file is too large. Choose a Studio JSON export under 32 MB.");
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      throw new Error("This is not a readable JSON file.");
    }
    const parsed = parseStudioData(value);
    flushStudio();
    update((data) => mergeStudioData(data, parsed));
  },
  /** Write pending typing before reading data for an export or download. */
  flush: flushStudio,
};

export function useStudio() {
  return { ...useSyncExternalStore(subscribe, getSnapshot, () => serverSnapshot), ...actions };
}

/** Forget the in-memory cache and any pending write (used by persistence tests). */
export function resetStudioCache() {
  clearFlushTimer();
  pending = [];
  snapshot = null;
}
