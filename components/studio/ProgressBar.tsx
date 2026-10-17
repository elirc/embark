/**
 * The Studio's one progress bar: a rounded token track with an accent fill. Native <progress>
 * ignores the theme tokens in Chromium (it paints a flat grey bar that looks full at 0), so every
 * Studio surface uses this instead.
 */
export function ProgressBar({
  value,
  max,
  label,
  size = "sm",
  className = "",
}: {
  value: number;
  max: number;
  label: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const safeMax = Math.max(1, max);
  const now = Math.min(Math.max(0, value), safeMax);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={now}
      className={`${size === "md" ? "h-3" : "h-2"} w-full overflow-hidden rounded-full bg-border ${className}`.trim()}
    >
      <span
        className="block h-full rounded-full bg-accent transition-[width] duration-150"
        style={{ width: `${(now / safeMax) * 100}%` }}
      />
    </div>
  );
}
