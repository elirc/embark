"use client";

/**
 * `/learn` body: the placement quiz (optional) above the skill map. The quiz result lives in
 * localStorage (`PLACEMENT_STORAGE_KEY`) and highlights the recommended track on the map.
 */
import { useEffect, useState } from "react";
import {
  parseStoredPlacement,
  PLACEMENT_STORAGE_KEY,
  recommend,
  storedToScore,
  toStored,
  type PlacementRecommendation,
  type PublishedTrack,
} from "@/lib/placement/score";
import { PlacementQuiz, placementFromAnswers } from "./PlacementQuiz";
import { SkillMap, type SkillMapTrack } from "./SkillMap";

function readStored(tracks: readonly PublishedTrack[]): PlacementRecommendation | null {
  try {
    const stored = parseStoredPlacement(localStorage.getItem(PLACEMENT_STORAGE_KEY));
    return stored ? recommend(storedToScore(stored), tracks) : null;
  } catch {
    return null;
  }
}

export function LearnView({ tracks }: { tracks: readonly SkillMapTrack[] }) {
  const published: PublishedTrack[] = tracks.map((t) => ({
    order: t.order,
    slug: t.slug,
    title: t.title,
  }));
  const [result, setResult] = useState<PlacementRecommendation | null>(null);

  useEffect(() => {
    // Read the device-local result after hydration (the server has no localStorage).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setResult(readStored(published));
    // `published` is derived from props that never change on this page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-8">
      <PlacementQuiz
        result={result}
        onResult={(answers) => {
          const { score, recommendation } = placementFromAnswers(answers, published);
          setResult(recommendation);
          try {
            localStorage.setItem(PLACEMENT_STORAGE_KEY, JSON.stringify(toStored(score)));
          } catch {
            // Storage blocked: the result still shows for this visit.
          }
        }}
        onClear={() => {
          setResult(null);
          try {
            localStorage.removeItem(PLACEMENT_STORAGE_KEY);
          } catch {
            // ignore
          }
        }}
      />
      <SkillMap tracks={tracks} recommended={result?.start?.slug ?? null} />
    </div>
  );
}
