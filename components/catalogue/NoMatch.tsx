import { Button } from "@/components/ui/Button";

/**
 * The empty state both catalogues show when the filters leave nothing (projects, challenges):
 * what happened, a hint that fits the active filters, and one way back to the full list.
 */
export function NoMatch({
  title,
  hint,
  actionLabel,
  onAction,
  testId,
}: {
  title: string;
  hint: string;
  actionLabel: string;
  onAction(): void;
  testId?: string;
}) {
  return (
    <div className="rounded-card border border-border bg-surface p-4" data-testid={testId}>
      <p className="font-medium">{title}</p>
      <p className="mt-1 text-sm text-muted">{hint}</p>
      <Button variant="secondary" size="sm" className="mt-3" onClick={onAction}>
        {actionLabel}
      </Button>
    </div>
  );
}
