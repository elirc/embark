"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { SESSION_RECIPES, recipePlan, usablePreset } from "@/lib/studio/discovery";
import { STUDIO_MODES } from "@/lib/studio/modes";
import {
  localDateKey,
  sessionHref,
  type ConceptSummary,
  type PlanOptions,
} from "@/lib/studio/planner";
import { useStudio } from "@/lib/studio/store";

const control =
  "mt-2 min-h-11 w-full min-w-0 rounded-control border border-control-border bg-surface px-3 py-2 text-sm";

export function SessionRecipes({
  concepts,
  tracks,
}: {
  concepts: ConceptSummary[];
  tracks: { id: string; title: string }[];
}) {
  const studio = useStudio();
  const [recipe, setRecipe] = useState(SESSION_RECIPES[0]!.id);
  const [track, setTrack] = useState("all");
  const [focus, setFocus] = useState<PlanOptions["focus"]>("mixed");
  const [count, setCount] = useState(2);
  const [shuffle, setShuffle] = useState(0);
  const [name, setName] = useState("");
  const [notice, setNotice] = useState("");
  const plan = recipePlan(concepts, studio.data, recipe, {
    track,
    focus,
    concepts: count,
    seed: `${studio.ready ? localDateKey() : "today"}:${shuffle}`,
  });
  const minutes = plan.reduce(
    (sum, item) => sum + (STUDIO_MODES.find((mode) => mode.id === item.modeId)?.minutes ?? 0),
    0,
  );
  return (
    <section aria-labelledby="recipes-heading">
      <h2 id="recipes-heading" className="text-2xl font-bold">
        A recipe for your next session
      </h2>
      <p className="mt-2 max-w-3xl text-muted">
        Study each concept in a deliberate sequence. Preview the activities, shuffle the concepts,
        or save an exact queue to revisit later.
      </p>
      <fieldset disabled={!studio.ready} className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <legend className="sr-only">Choose a session recipe</legend>
        {SESSION_RECIPES.map((item) => (
          <label
            key={item.id}
            className={`flex cursor-pointer items-start gap-3 rounded-card border bg-surface p-4 ${recipe === item.id ? "border-accent" : "border-border"}`}
          >
            <input
              type="radio"
              name="recipe"
              value={item.id}
              checked={recipe === item.id}
              onChange={() => setRecipe(item.id)}
              className="mt-1 size-4 shrink-0 accent-accent"
            />
            <span>
              <span className="block font-semibold">{item.title}</span>
              <span className="mt-2 block text-sm text-muted">{item.description}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <fieldset disabled={!studio.ready} className="mt-6 grid gap-4 sm:grid-cols-3">
        <legend className="sr-only">Choose recipe content</legend>
        <label className="min-w-0 text-sm font-medium">
          Recipe topic
          <select
            className={control}
            value={track}
            onChange={(event) => setTrack(event.target.value)}
          >
            <option value="all">All topics</option>
            {tracks.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Recipe focus
          <select
            className={control}
            value={focus}
            onChange={(event) => setFocus(event.target.value as PlanOptions["focus"])}
          >
            <option value="mixed">Any concepts</option>
            <option value="new">Not tried yet</option>
            <option value="review">Previously tried, revisit first</option>
            <option value="bookmarked">Bookmarks</option>
          </select>
        </label>
        <label className="text-sm font-medium">
          Concepts per recipe
          <select
            className={control}
            value={count}
            onChange={(event) => setCount(Number(event.target.value))}
          >
            {[1, 2, 3, 4].map((value) => (
              <option key={value} value={value}>
                {value} concepts
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="min-w-0 rounded-card border border-border bg-surface p-5">
          <h3 className="text-lg font-bold">Your session preview</h3>
          <p className="mt-2 text-sm text-muted">
            {plan.length} activities · about {minutes} minutes. Hidden modes are omitted.
          </p>
          <ol className="mt-4 space-y-2">
            {plan.map((item, index) => (
              <li key={`${item.conceptId}:${item.modeId}`} className="text-sm">
                <span className="text-muted">{index + 1}. </span>
                {concepts.find((concept) => concept.id === item.conceptId)?.title}
                <span className="block pl-4 text-xs text-accent-text">
                  {STUDIO_MODES.find((mode) => mode.id === item.modeId)?.title}
                </span>
              </li>
            ))}
          </ol>
          {!plan.length && (
            <p className="mt-4 text-sm text-muted">
              No activities match. Change your focus or topic, or restore this recipe’s modes in
              Mode lab.
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            {studio.ready && plan.length > 0 && (
              <Link
                prefetch={false}
                href={sessionHref(plan)}
                className="rounded-control bg-accent px-4 py-3 font-medium text-on-accent"
              >
                Start recipe →
              </Link>
            )}
            <Button
              variant="secondary"
              disabled={!studio.ready}
              onClick={() => setShuffle((value) => value + 1)}
            >
              Shuffle concepts
            </Button>
          </div>
          <form
            className="mt-5 flex flex-wrap items-end gap-3 border-t border-border pt-5"
            onSubmit={(event) => {
              event.preventDefault();
              try {
                studio.savePreset(name, plan);
                setName("");
                setNotice("Session saved with these exact activities.");
              } catch (error) {
                setNotice(error instanceof Error ? error.message : "Could not save this session.");
              }
            }}
          >
            <label className="min-w-0 flex-1 basis-48 text-sm font-medium">
              Saved session name
              <input
                required
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={control}
                disabled={!studio.ready}
                placeholder="e.g. Tuesday debugging"
              />
            </label>
            <Button
              type="submit"
              variant="secondary"
              disabled={!studio.ready || !plan.length || studio.data.presets.length >= 16}
            >
              Save session
            </Button>
          </form>
          <p className="mt-3 text-sm text-accent-text" role="status">
            {notice}
          </p>
        </div>
        <div className="min-w-0 rounded-card border border-border bg-surface p-5">
          <h3 className="text-lg font-bold">
            Saved sessions{" "}
            <span className="text-sm font-normal text-muted">
              {studio.data.presets.length} / 16
            </span>
          </h3>
          <p className="mt-2 text-sm text-muted">
            Included in your notebook backup. Hidden modes and unavailable concepts are skipped when
            you launch.
          </p>
          {!studio.data.presets.length && (
            <p className="mt-5 text-sm text-muted">
              Save a recipe to keep its concept and mode order.
            </p>
          )}
          <ul className="mt-4 space-y-3">
            {studio.data.presets.map((preset) => {
              const available = usablePreset(preset.items, concepts, studio.data);
              return (
                <li key={preset.id} className="rounded-control border border-border p-4">
                  <h4 className="font-medium [overflow-wrap:anywhere]">{preset.name}</h4>
                  <p className="mt-1 text-xs text-muted">
                    {available.length} of {preset.items.length} activities available
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    {available.length > 0 && (
                      <Link
                        prefetch={false}
                        href={sessionHref(available)}
                        className="inline-flex min-h-11 items-center text-sm font-medium text-accent-text"
                      >
                        Launch saved session →
                      </Link>
                    )}
                    <Button
                      variant="ghost"
                      onClick={() => {
                        studio.removePreset(preset.id);
                        setNotice("Saved session removed. Your activity progress is kept.");
                      }}
                      aria-label={`Remove saved session ${preset.name}`}
                    >
                      Remove
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
