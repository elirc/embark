/**
 * Levels (SPEC 5.15 "Levels follow a published curve").
 *
 * The published curve: reaching level `n` takes `50 · n · (n − 1)` XP in total, so each level
 * costs 100 XP more than the one before it.
 *
 * | Level | Total XP | XP for this level |
 * | ----- | -------- | ----------------- |
 * | 1     | 0        | –                 |
 * | 2     | 100      | 100               |
 * | 3     | 300      | 200               |
 * | 4     | 600      | 300               |
 * | 5     | 1,000    | 400               |
 * | 10    | 4,500    | 900               |
 * | 20    | 19,000   | 1,900             |
 *
 * A first lesson (about 50 + 5 × 10 + 5 × 5 XP) reaches level 2; track 1 (8 lessons, two
 * projects and its challenges, roughly 2,000 XP) reaches level 6 or 7; the whole curriculum
 * (about 27,000 XP) is near level 24.
 */
export const LEVEL_STEP_XP = 100;

/** Total XP needed to reach `level` (level 1 needs none). */
export function xpForLevel(level: number): number {
  const n = Math.max(1, Math.floor(level));
  return (LEVEL_STEP_XP / 2) * n * (n - 1);
}

export interface LevelInfo {
  level: number;
  /** XP total the current level started at. */
  levelStartXp: number;
  /** XP total at which the next level starts. */
  nextLevelXp: number;
  /** XP earned inside the current level. */
  intoLevel: number;
  /** XP the current level spans (next − start). */
  span: number;
  /** XP still needed for the next level. */
  toNext: number;
  /** 0 to 1. */
  progress: number;
}

/** The level for an XP total, and progress to the next one. */
export function levelFor(xp: number): LevelInfo {
  const total = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  // Solve 50·n·(n−1) <= total for n, then correct any floating-point rounding.
  let level = Math.max(1, Math.floor((1 + Math.sqrt(1 + (8 * total) / LEVEL_STEP_XP)) / 2));
  while (xpForLevel(level + 1) <= total) level++;
  while (level > 1 && xpForLevel(level) > total) level--;
  const levelStartXp = xpForLevel(level);
  const nextLevelXp = xpForLevel(level + 1);
  const span = nextLevelXp - levelStartXp;
  const intoLevel = total - levelStartXp;
  return {
    level,
    levelStartXp,
    nextLevelXp,
    intoLevel,
    span,
    toNext: nextLevelXp - total,
    progress: span > 0 ? intoLevel / span : 0,
  };
}
