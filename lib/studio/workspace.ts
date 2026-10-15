import { latestAttempts } from "./data";
import { STUDIO_MODES } from "./modes";
import type { ConceptSummary, PlanItem } from "./planner";
import type { StudioData } from "./types";
import type { StudioCourse } from "./workspace-data";

export function courseSchedule(
  course: StudioCourse,
  concepts: readonly ConceptSummary[],
  data: StudioData,
) {
  const valid = new Set(concepts.map((c) => c.id));
  const enabled = course.modes.filter(
    (id) => data.ratings[id] !== "hide" && STUDIO_MODES.some((m) => m.id === id),
  );
  const completed = new Set(
    latestAttempts(data)
      .filter((a) => a.outcome === "correct" || a.outcome === "completed")
      .map((a) => `${a.conceptId}:${a.modeId}`),
  );
  const items = course.conceptIds
    .filter((id) => valid.has(id))
    .flatMap((conceptId) => enabled.map((modeId) => ({ conceptId, modeId })));
  const remaining = items.filter((item) => !completed.has(`${item.conceptId}:${item.modeId}`));
  const days: { items: PlanItem[]; minutes: number }[] = [];
  for (const item of remaining) {
    const minutes = STUDIO_MODES.find((m) => m.id === item.modeId)!.minutes;
    let day = days.at(-1);
    if (!day || day.items.length >= 12 || day.minutes + minutes > course.dailyMinutes) {
      day = { items: [], minutes: 0 };
      days.push(day);
    }
    day.items.push(item);
    day.minutes += minutes;
  }
  return { total: items.length, completed: items.length - remaining.length, remaining, days };
}

export function mistakeEntries(concepts: readonly ConceptSummary[], data: StudioData) {
  const latest = latestAttempts(data);
  const missesByConcept = new Map<string, { count: number; lastMiss: number }>();
  const pendingByConcept = new Map<string, StudioData["attempts"][number]["modeId"][]>();
  for (const attempt of data.attempts) {
    if (attempt.outcome !== "incorrect" && attempt.outcome !== "revisit") continue;
    const prior = missesByConcept.get(attempt.conceptId);
    missesByConcept.set(attempt.conceptId, {
      count: (prior?.count ?? 0) + 1,
      lastMiss: Math.max(prior?.lastMiss ?? 0, Date.parse(attempt.at)),
    });
  }
  for (const attempt of latest) {
    if (attempt.outcome !== "incorrect" && attempt.outcome !== "revisit") continue;
    const modes = pendingByConcept.get(attempt.conceptId) ?? [];
    modes.push(attempt.modeId);
    pendingByConcept.set(attempt.conceptId, modes);
  }
  return concepts
    .flatMap((concept) => {
      const misses = missesByConcept.get(concept.id);
      const reflection = data.workspace.reflections[concept.id];
      if (!misses && !reflection) return [];
      const lastMiss = misses?.lastMiss ?? 0;
      const resolved = !!reflection?.resolved && Date.parse(reflection.updatedAt) >= lastMiss;
      const pendingModes = pendingByConcept.get(concept.id) ?? [];
      return [{ concept, reflection, resolved, pendingModes, lastMiss, count: misses?.count ?? 0 }];
    })
    .sort(
      (a, b) =>
        Number(a.resolved) - Number(b.resolved) ||
        b.lastMiss - a.lastMiss ||
        a.concept.title.localeCompare(b.concept.title),
    );
}

export function topicEvidence(concepts: readonly ConceptSummary[], data: StudioData) {
  const latest = latestAttempts(data);
  const explored = new Set(latest.map((a) => a.conceptId));
  const checked = new Set(latest.filter((a) => a.outcome === "correct").map((a) => a.conceptId));
  const revisit = new Set(
    latest
      .filter((a) => a.outcome === "incorrect" || a.outcome === "revisit")
      .map((a) => a.conceptId),
  );
  return [...new Set(concepts.map((c) => c.track))].map((track) => {
    const items = concepts.filter((c) => c.track === track);
    return {
      track,
      total: items.length,
      explored: items.filter((c) => explored.has(c.id)).length,
      checked: items.filter((c) => checked.has(c.id)).length,
      revisit: items.filter((c) => revisit.has(c.id)).length,
    };
  });
}

/** Relatedness comes from authored tags/topics, never an invented prerequisite claim. */
export function relatedConcepts(concept: ConceptSummary, concepts: readonly ConceptSummary[]) {
  return concepts
    .filter((c) => c.id !== concept.id)
    .map((candidate) => {
      const tags = [...new Set(candidate.tags.filter((tag) => concept.tags.includes(tag)))];
      const sameTopic = candidate.track === concept.track;
      return { concept: candidate, tags, sameTopic, score: tags.length * 2 + Number(sameTopic) };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.concept.title.localeCompare(b.concept.title))
    .slice(0, 8);
}

export function portfolioMarkdown(concepts: readonly ConceptSummary[], data: StudioData) {
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const latest = latestAttempts(data).filter((a) => byId.has(a.conceptId));
  const lines = [
    "# My Hoist learning portfolio",
    "",
    "Personal activity record from this browser; not a certificate or mastery assessment.",
    "",
    `${new Set(latest.map((a) => a.conceptId)).size} concepts explored; ${latest.filter((a) => a.outcome === "correct" || a.outcome === "completed").length} activities completed in retained history.`,
    "",
    "## Reflections",
    "",
  ];
  for (const [id, reflection] of Object.entries(data.workspace.reflections)) {
    if (byId.has(id) && reflection.text.trim())
      lines.push(`### ${byId.get(id)!.title}`, "", reflection.text, "");
  }
  lines.push("## Notes", "");
  for (const [id, note] of Object.entries(data.notes)) {
    if (byId.has(id) && note.trim()) lines.push(`### ${byId.get(id)!.title}`, "", note, "");
  }
  lines.push("## Learning experiments", "");
  for (const experiment of data.workspace.experiments)
    lines.push(
      `### ${experiment.name}`,
      "",
      `Verdict: ${experiment.verdict}`,
      experiment.question,
      experiment.notes,
      "",
    );
  return lines.join("\n");
}

export function worksheetHref(ids: string[], answers = false) {
  return `/studio/worksheet?ids=${encodeURIComponent([...new Set(ids)].slice(0, 6).join(","))}${answers ? "&answers=1" : ""}`;
}
