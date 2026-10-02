/**
 * Derived content lookups (lib/content/queries.ts) over a small synthetic tree, plus a check
 * against the real track 1 content, and the billing flag (lib/access/flags.ts).
 */
import { describe, expect, it } from "vitest";
import { isBillingEnabled } from "@/lib/access/flags";
import type { Content } from "@/lib/content/core";
import { getContent } from "@/lib/content/loader";
import {
  continueTarget,
  EMPTY_PROGRESS,
  featuredProjects,
  firstProject,
  formatMinutes,
  itemStatus,
  matchingProject,
  nextLesson,
  nextStepIndex,
  orderedProjects,
  prerequisitesOf,
  progressLookup,
  projectConcepts,
  stepInfos,
  trackChallenges,
  trackCounts,
  trackItems,
  trackPath,
  trackProgress,
} from "@/lib/content/queries";
import type { Challenge, Lesson, Project, Track } from "@/lib/content/schemas";

const track = (slug: string, order: number, lessons: string[], projects: string[]) =>
  ({
    slug,
    title: slug.toUpperCase(),
    order,
    summary: "s",
    outcomes: ["o"],
    lessons,
    projects,
  }) as Track;

const lesson = (t: string, slug: string, minutes = 20) =>
  ({
    track: t,
    slug,
    title: `L ${slug}`,
    summary: `about ${slug}`,
    minutes,
    access: "free",
  }) as Lesson;

const step = (id: string, tasks: string[] = []) => ({
  id,
  title: `Step ${id}`,
  summary: `does ${id}`,
  kind: tasks.length > 0 ? "practice" : "concept",
  body: "b",
  tasks: tasks.map((t) => ({ id: t, text: t, checks: [], hints: ["a", "b", "c"] })),
  filesAfter: {},
});

const project = (t: string, slug: string, prerequisites: string[], concepts: string[] = []) =>
  ({
    track: t,
    slug,
    title: `P ${slug}`,
    pitch: `Build ${slug}. It is fun.`,
    minutes: 120,
    access: "free",
    concepts,
    prerequisites,
    steps: [step("intro"), step("one", ["a", "b"]), step("mid"), step("two", ["c"]), step("end")],
  }) as unknown as Project;

const challenge = (t: string, id: string, difficulty: Challenge["difficulty"]) =>
  ({ track: t, id, title: `C ${id}`, difficulty, access: "free" }) as Challenge;

/** Two tracks, listed out of order to prove sorting by `order`. */
const content = {
  tracks: [
    track("second", 2, ["s1"], ["p3"]),
    track("first", 1, ["a", "b", "c"], ["p1", "p2", "loose"]),
  ],
  lessons: [
    lesson("first", "c", 30),
    lesson("first", "a"),
    lesson("first", "b"),
    lesson("second", "s1"),
  ],
  projects: [
    project("first", "p2", ["first/c", "first/a"], ["strings"]),
    project("first", "p1", ["first/a"], ["imports", "calls"]),
    project("first", "loose", []),
    project("second", "p3", ["first/b", "second/s1"], ["loops", "calls"]),
  ],
  challenges: [
    challenge("first", "hard-one", "hard"),
    challenge("first", "easy-one", "easy"),
    challenge("first", "medium-one", "medium"),
    challenge("first", "easy-two", "easy"),
    challenge("second", "other", "easy"),
  ],
  glossary: [],
  cheatsheets: [],
} as unknown as Content;

const first = content.tracks[1]!;

describe("track lookups", () => {
  it("puts each project after its last prerequisite in the track", () => {
    expect(trackPath(content, first).map((i) => `${i.kind}:${i.id}`)).toEqual([
      "lesson:first/a",
      "project:p1",
      "lesson:first/b",
      "lesson:first/c",
      "project:p2",
      "project:loose",
    ]);
    // A prerequisite from another track does not count; this one follows second/s1.
    expect(trackPath(content, content.tracks[0]!).map((i) => i.id)).toEqual(["second/s1", "p3"]);
  });

  it("orders challenges easy, medium, hard (content order within a level)", () => {
    expect(trackChallenges(content, first).map((c) => c.id)).toEqual([
      "easy-one",
      "easy-two",
      "medium-one",
      "hard-one",
    ]);
  });

  it("counts lessons, projects, challenges and minutes", () => {
    expect(trackCounts(content, first)).toEqual({
      lessons: 3,
      projects: 3,
      challenges: 4,
      minutes: 20 + 20 + 30 + 3 * 120 + 10 + 10 + 15 + 25,
    });
  });

  it("builds hrefs and metadata for every item", () => {
    const items = trackItems(content, first);
    expect(items).toHaveLength(10);
    expect(items[0]).toMatchObject({ href: "/lessons/first/a", minutes: 20 });
    expect(items[1]).toMatchObject({ href: "/projects/p1", steps: 5, tasks: 3 });
    expect(items.at(-1)).toMatchObject({
      kind: "challenge",
      href: "/challenges/hard-one",
      difficulty: "hard",
    });
  });
});

describe("progress", () => {
  const items = trackItems(content, first);

  it("starts every item new with nothing done; Continue goes to the first item", () => {
    expect(items.every((i) => itemStatus(i, EMPTY_PROGRESS) === "new")).toBe(true);
    expect(continueTarget(items, EMPTY_PROGRESS)).toEqual({ item: items[0], started: false });
    expect(trackProgress(items, EMPTY_PROGRESS)).toEqual({ done: 0, total: 10, percent: 0 });
    expect(continueTarget([], EMPTY_PROGRESS)).toBeUndefined();
  });

  it("knows started and done lessons, projects and challenges", () => {
    const p = progressLookup([
      { itemType: "lesson", itemId: "first/a" },
      { itemType: "section", itemId: "first/b#0" },
      { itemType: "task", itemId: "p1/a" },
      { itemType: "challenge", itemId: "easy-one" },
      { itemType: "exercise", itemId: "first/cc/x" },
    ]);
    const status = Object.fromEntries(items.map((i) => [i.id, itemStatus(i, p)]));
    expect(status).toMatchObject({
      "first/a": "done",
      "first/b": "started",
      "first/c": "new",
      p1: "started",
      p2: "new",
      "easy-one": "done",
    });
    expect(continueTarget(items, p)).toEqual({ item: items[1], started: true });
    expect(trackProgress(items, p)).toEqual({ done: 2, total: 10, percent: 20 });
  });

  it("returns to the first item when everything is done", () => {
    const p = progressLookup(
      items.map((i) => ({
        itemType: i.kind,
        itemId: i.id,
      })),
    );
    expect(continueTarget(items, p)).toEqual({ item: items[0], started: true });
    expect(trackProgress(items, p).percent).toBe(100);
  });
});

describe("next step in a project", () => {
  const p1 = content.projects[1]!;
  const info = { slug: p1.slug, steps: stepInfos(p1) };

  it("is step 1 for a new learner and none once the project is done", () => {
    expect(nextStepIndex(info, EMPTY_PROGRESS)).toBe(0);
    expect(nextStepIndex(info, progressLookup([{ itemType: "project", itemId: "p1" }]))).toBeNull();
  });

  it("follows the saved step, moving past a finished practice step", () => {
    expect(nextStepIndex(info, EMPTY_PROGRESS, "mid")).toBe(2);
    expect(nextStepIndex(info, EMPTY_PROGRESS, "one")).toBe(1);
    const passed = progressLookup([
      { itemType: "task", itemId: "p1/a" },
      { itemType: "task", itemId: "p1/b" },
    ]);
    expect(nextStepIndex(info, passed, "one")).toBe(2);
    expect(nextStepIndex(info, passed, "unknown-step")).toBe(3);
    expect(nextStepIndex(info, EMPTY_PROGRESS, "end")).toBe(4);
  });

  it("without a saved step, uses the first unfinished practice step when tasks are done", () => {
    const some = progressLookup([{ itemType: "task", itemId: "p1/a" }]);
    expect(nextStepIndex(info, some)).toBe(1);
    const allTasks = progressLookup(
      ["a", "b", "c"].map((t) => ({ itemType: "task", itemId: `p1/${t}` })),
    );
    expect(nextStepIndex(info, allTasks)).toBe(4);
  });

  it("summarises steps for the overview", () => {
    expect(stepInfos(p1)[1]).toEqual({
      id: "one",
      title: "Step one",
      summary: "does one",
      kind: "practice",
      taskIds: ["a", "b"],
    });
  });
});

describe("lessons and projects", () => {
  it("finds the next lesson and the matching project", () => {
    expect(nextLesson(content, "first/a")?.slug).toBe("b");
    expect(nextLesson(content, "first/c")).toBeUndefined();
    expect(nextLesson(content, "nope/a")).toBeUndefined();
    expect(matchingProject(content, "first/a")?.slug).toBe("p1");
    expect(matchingProject(content, "first/b")?.slug).toBe("p3");
    expect(matchingProject(content, "second/zz")).toBeUndefined();
  });

  it("orders projects by track order and picks featured ones", () => {
    expect(orderedProjects(content).map((p) => p.slug)).toEqual(["p1", "p2", "loose", "p3"]);
    expect(firstProject(content)?.slug).toBe("p1");
    expect(featuredProjects(content).map((p) => p.slug)).toEqual(["p1", "p3", "p2"]);
    expect(featuredProjects(content, 1).map((p) => p.slug)).toEqual(["p1"]);
    const small = { ...content, tracks: [first], projects: content.projects.slice(0, 2) };
    expect(featuredProjects(small as Content).map((p) => p.slug)).toEqual(["p1", "p2"]);
    expect(featuredProjects({ ...content, tracks: [], projects: [] } as Content)).toEqual([]);
  });

  it("resolves prerequisites, keeping unwritten ones", () => {
    expect(prerequisitesOf(content, { prerequisites: ["first/a", "first/zz"] })).toEqual([
      { ref: "first/a", title: "L a", href: "/lessons/first/a", exists: true },
      { ref: "first/zz", title: "first/zz", href: "/lessons/first/zz", exists: false },
    ]);
  });

  it("lists concepts once, sorted", () => {
    expect(projectConcepts(content.projects)).toEqual(["calls", "imports", "loops", "strings"]);
  });

  it("formats minutes", () => {
    expect(formatMinutes(25)).toBe("25 min");
    expect(formatMinutes(60)).toBe("1 h");
    expect(formatMinutes(150)).toBe("2 h 30 min");
  });
});

describe("track 1 content", () => {
  it("places each project after the lessons it needs", () => {
    const real = getContent();
    const t1 = real.tracks.find((t) => t.slug === "first-steps")!;
    const path = trackPath(real, t1);
    const at = (id: string) => path.findIndex((i) => i.id === id);
    expect(at("constellation-map")).toBe(at("first-steps/printing") + 1);
    expect(at("recipe-card")).toBeGreaterThan(at("first-steps/strings"));
    const counts = trackCounts(real, t1);
    expect(counts.lessons).toBe(8);
    expect(counts.projects).toBe(2);
    expect(counts.challenges).toBe(15);
    expect(firstProject(real)?.slug).toBe("constellation-map");
  });
});

describe("isBillingEnabled", () => {
  it("is true only for the exact string 'true'", () => {
    expect(isBillingEnabled({})).toBe(false);
    expect(isBillingEnabled({ BILLING_ENABLED: "true" })).toBe(true);
    for (const v of ["false", "1", "yes", "TRUE", " true", ""]) {
      expect(isBillingEnabled({ BILLING_ENABLED: v })).toBe(false);
    }
  });
});
