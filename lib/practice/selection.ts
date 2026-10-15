import { seededHash } from "@/lib/challenges/daily";
import {
  PRACTICE_COUNT,
  PRACTICE_FAMILIES,
  VARIANTS_PER_FAMILY,
  type PracticeFamily,
} from "./metadata";

export function practiceId(familyId: string, variant: number): string {
  if (
    !PRACTICE_FAMILIES.some((family) => family.id === familyId) ||
    !Number.isInteger(variant) ||
    variant < 1 ||
    variant > VARIANTS_PER_FAMILY
  ) {
    throw new RangeError("Unknown practice family or variant");
  }
  return `practice-${familyId}-${String(variant).padStart(3, "0")}`;
}

export function parsePracticeId(id: string) {
  const match = /^practice-([a-z]+(?:-[a-z]+)*)-(\d{3})$/.exec(id);
  if (!match) return undefined;
  const family = PRACTICE_FAMILIES.find((item) => item.id === match[1]);
  const variant = Number(match[2]);
  if (!family || variant < 1 || variant > VARIANTS_PER_FAMILY) return undefined;
  return { family, variant };
}

/** Calendar dates are explicit inputs: generation never reads the clock or uses randomness. */
export function dailyPracticeId(day: string): string {
  const parsed = new Date(`${day}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== day
  ) {
    throw new RangeError("day must be a valid YYYY-MM-DD calendar date");
  }
  const index = seededHash(`hoist-practice-v1:${day}`) % PRACTICE_COUNT;
  return practiceId(
    PRACTICE_FAMILIES[Math.floor(index / VARIANTS_PER_FAMILY)]!.id,
    (index % VARIANTS_PER_FAMILY) + 1,
  );
}

export function nextPracticeId(id: string): string | undefined {
  const parsed = parsePracticeId(id);
  if (!parsed) return undefined;
  return practiceId(parsed.family.id, (parsed.variant % VARIANTS_PER_FAMILY) + 1);
}

/** The previous variant in the same family, wrapping from 1 to 60. */
export function previousPracticeId(id: string): string | undefined {
  const parsed = parsePracticeId(id);
  if (!parsed) return undefined;
  return practiceId(
    parsed.family.id,
    ((parsed.variant + VARIANTS_PER_FAMILY - 2) % VARIANTS_PER_FAMILY) + 1,
  );
}

/** A stable discovery pick constrained to the families visible in the bank. */
export function surprisePracticeId(
  families: readonly PracticeFamily[],
  day: string,
): string | undefined {
  if (!families.length) return undefined;
  const key = `hoist-practice-surprise-v1:${day}:${families.map((family) => family.id).join(",")}`;
  const family = families[seededHash(key) % families.length]!;
  const variant = (seededHash(`${key}:variant`) % VARIANTS_PER_FAMILY) + 1;
  return practiceId(family.id, variant);
}
