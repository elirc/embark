"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { latestAttempts, MAX_COLLECTIONS } from "@/lib/studio/data";
import { STUDIO_MODES } from "@/lib/studio/modes";
import { sessionHref, type ConceptSummary } from "@/lib/studio/planner";
import { useStudio } from "@/lib/studio/store";
import type { StudioModeId } from "@/lib/studio/types";

const control =
  "mt-2 min-h-11 w-full min-w-0 max-w-full rounded-control border border-control-border bg-surface px-3 py-2 text-sm";

export function Collections({ concepts }: { concepts: ConceptSummary[] }) {
  const studio = useStudio();
  const [selected, setSelected] = useState("");
  const [name, setName] = useState("");
  const [rename, setRename] = useState("");
  const [query, setQuery] = useState("");
  const [onlySaved, setOnlySaved] = useState(false);
  const [mode, setMode] = useState<StudioModeId>("quiz");
  const [notice, setNotice] = useState("");
  const [removing, setRemoving] = useState(false);
  const collection =
    studio.data.collections.find((item) => item.id === selected) ?? studio.data.collections[0];
  const enabled = STUDIO_MODES.filter((item) => studio.data.ratings[item.id] !== "hide");
  const chosenMode = enabled.some((item) => item.id === mode) ? mode : enabled[0]?.id;
  const validIds = new Set(concepts.map((concept) => concept.id));
  const ids = collection?.conceptIds.filter((id) => validIds.has(id)) ?? [];
  const complete = new Set(
    latestAttempts(studio.data)
      .filter(
        (item) =>
          item.modeId === chosenMode &&
          (item.outcome === "correct" || item.outcome === "completed"),
      )
      .map((item) => item.conceptId),
  );
  const remaining = ids.filter((id) => !complete.has(id));
  const plan = chosenMode
    ? (remaining.length ? remaining : ids)
        .slice(0, 12)
        .map((conceptId) => ({ conceptId, modeId: chosenMode }))
    : [];
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const shown = concepts.filter(
    (concept) =>
      (!onlySaved || ids.includes(concept.id)) &&
      terms.every((term) =>
        `${concept.title} ${concept.summary} ${concept.tags.join(" ")}`
          .toLowerCase()
          .includes(term),
      ),
  );
  function create() {
    try {
      const id = studio.createCollection(name);
      setSelected(id);
      setName("");
      setRename("");
      setRemoving(false);
      setNotice("Collection created. Choose the concepts you want to include.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not create this collection.");
    }
  }
  return (
    <section aria-labelledby="collections-heading">
      <h2 id="collections-heading" className="text-2xl font-bold">
        Build your own shelves
      </h2>
      <p className="mt-2 max-w-2xl text-muted">
        Group concepts for an interview, a project, or a question you keep coming back to.
        Collections and activity drafts are included in your Studio export.
      </p>
      <form
        className="mt-6 flex flex-wrap items-end gap-3 rounded-card border border-border bg-surface p-5"
        onSubmit={(event) => {
          event.preventDefault();
          create();
        }}
      >
        <label className="min-w-52 flex-1 text-sm font-medium">
          New collection name
          <input
            disabled={!studio.ready}
            maxLength={80}
            required
            className={control}
            placeholder="e.g. My interview warm-up"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <Button
          type="submit"
          disabled={!studio.ready || studio.data.collections.length >= MAX_COLLECTIONS}
        >
          Create collection
        </Button>
        <p className="w-full text-xs text-muted">
          {studio.data.collections.length} / {MAX_COLLECTIONS} collections
        </p>
      </form>
      <p className="mt-3 text-sm text-accent-text" role="status">
        {notice}
      </p>
      {collection ? (
        <>
          <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_1fr]">
            <div className="min-w-0 rounded-card border border-border bg-surface p-5">
              <label className="text-sm font-medium">
                Choose collection
                <select
                  className={control}
                  value={collection.id}
                  onChange={(event) => {
                    setSelected(event.target.value);
                    setRename("");
                    setRemoving(false);
                  }}
                >
                  {studio.data.collections.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <form
                className="mt-4 flex flex-wrap items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  studio.renameCollection(collection.id, rename);
                  setRename("");
                  setNotice("Collection renamed.");
                }}
              >
                <label className="min-w-40 flex-1 text-sm font-medium">
                  Rename collection
                  <input
                    className={control}
                    required
                    maxLength={80}
                    value={rename}
                    placeholder={collection.name}
                    onChange={(event) => setRename(event.target.value)}
                  />
                </label>
                <Button type="submit" variant="secondary">
                  Rename
                </Button>
              </form>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button
                  variant="secondary"
                  onClick={() => {
                    const ids = studio.data.bookmarks.filter((id) => validIds.has(id));
                    studio.addCollectionConcepts(collection.id, ids);
                    setNotice(
                      `Added your ${ids.length} available bookmarks. Existing entries are kept once.`,
                    );
                  }}
                >
                  Add my bookmarks
                </Button>
                <Button variant="ghost" onClick={() => setRemoving(true)}>
                  Remove collection
                </Button>
              </div>
              {removing && (
                <div className="mt-4 rounded-control border border-control-border p-3 text-sm">
                  <p className="[overflow-wrap:anywhere]">
                    Remove “{collection.name}”? Your concept notes and learning progress will remain
                    available.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        studio.removeCollection(collection.id);
                        setSelected("");
                        setRemoving(false);
                        setNotice("Collection removed.");
                      }}
                    >
                      Confirm removal
                    </Button>
                    <Button variant="ghost" onClick={() => setRemoving(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
            <div className="min-w-0 rounded-card border border-border bg-surface p-5">
              <h3 className="text-lg font-bold [overflow-wrap:anywhere]">
                Study {collection.name}
              </h3>
              <p className="mt-2 text-sm text-muted">
                {ids.length} concepts · {remaining.length} unfinished in the selected mode. Sessions
                use your collection’s order, up to 12 activities at a time.
              </p>
              <label className="mt-4 block text-sm font-medium">
                Collection teaching mode
                <select
                  className={control}
                  value={chosenMode ?? ""}
                  disabled={!enabled.length}
                  onChange={(event) => setMode(event.target.value as StudioModeId)}
                >
                  {!enabled.length && <option value="">No enabled modes</option>}
                  {enabled.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </label>
              {plan.length > 0 ? (
                <Link
                  prefetch={false}
                  href={sessionHref(plan)}
                  className="mt-4 inline-flex rounded-control bg-accent px-4 py-3 font-medium text-on-accent"
                >
                  {remaining.length
                    ? `Study ${plan.length} remaining activities`
                    : `Revisit ${plan.length} activities`}{" "}
                  →
                </Link>
              ) : (
                <p className="mt-4 text-sm text-muted">
                  {enabled.length
                    ? "Add some concepts below to build a session."
                    : "Restore a mode in Mode lab to build a session."}
                </p>
              )}
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-end gap-4">
            <label className="min-w-52 flex-1 text-sm font-medium">
              Find concepts for this collection
              <input
                type="search"
                className={control}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search concepts and tags"
              />
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-accent"
                checked={onlySaved}
                onChange={(event) => setOnlySaved(event.target.checked)}
              />
              Only show included concepts
            </label>
          </div>
          <p className="mt-3 text-xs text-muted">
            {shown.length} concepts shown · {ids.length} included
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((concept) => (
              <label
                key={concept.id}
                className={`flex cursor-pointer items-start gap-3 rounded-card border bg-surface p-4 ${ids.includes(concept.id) ? "border-accent" : "border-border"}`}
              >
                <input
                  type="checkbox"
                  className="mt-1 size-4 shrink-0 accent-accent"
                  checked={ids.includes(concept.id)}
                  onChange={() => studio.toggleCollectionConcept(collection.id, concept.id)}
                />
                <span>
                  <span className="block font-medium">{concept.title}</span>
                  <span className="mt-1 block text-xs text-muted">{concept.summary}</span>
                </span>
              </label>
            ))}
          </div>
          {!shown.length && (
            <p className="mt-5 text-muted">
              No matching concepts. Change the search or turn off the included-only filter.
            </p>
          )}
        </>
      ) : (
        <div className="mt-6 rounded-card border border-dashed border-control-border p-8 text-center">
          <h3 className="font-bold">A collection for each goal</h3>
          <p className="mt-2 text-muted">
            Create your first collection above, then add individual concepts or your bookmarks.
          </p>
        </div>
      )}
    </section>
  );
}
