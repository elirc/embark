/**
 * XP values (SPEC 5.15). Revealing a task's solution halves that task's XP (SPEC 5.8).
 * Lesson exercises earn task XP: they are the lesson's tasks.
 */
export const XP = {
  task: 10,
  exercise: 10,
  lesson: 50,
  project: 200,
  challenge: { easy: 20, medium: 40, hard: 80 },
  quizAnswer: 5,
  reviewCard: 2,
} as const;

/** XP for a task or exercise, halved (rounded down) when the solution was revealed. */
export function taskXp(solutionRevealed: boolean, base: number = XP.task): number {
  return solutionRevealed ? Math.floor(base / 2) : base;
}
