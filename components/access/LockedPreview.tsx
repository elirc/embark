import { LockIcon } from "./UpgradeCard";

/**
 * Stand-in for the project overview's live preview when the project is locked (SPEC 5.5,
 * 5.17). The live preview runs the solution files in the browser, so rendering it would ship
 * the Pro solution to every visitor; this placeholder sends no code at all.
 */
export function LockedPreview({ title, stepCount }: { title: string; stepCount: number }) {
  return (
    <section
      aria-label={`Preview of the finished ${title}`}
      className="grid aspect-[4/3] w-full place-items-center rounded-card border border-dashed border-control-border bg-surface p-6 text-center"
      data-testid="locked-preview"
    >
      <div className="max-w-xs space-y-2">
        <LockIcon className="mx-auto h-8 w-8 text-accent-text" />
        <p className="font-medium">The live preview opens with Pro</p>
        <p className="text-sm text-muted">
          Build {title} in {stepCount} checked steps. The finished result runs here once the project
          is unlocked.
        </p>
      </div>
    </section>
  );
}
