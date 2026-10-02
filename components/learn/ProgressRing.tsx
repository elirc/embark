/**
 * A progress ring: a quiet track circle with a success-coloured arc (3:1 against the
 * background in both themes) and the percentage in the middle. Spoken as one image.
 */
export function ProgressRing({
  done,
  total,
  label,
  size = 64,
}: {
  done: number;
  total: number;
  /** What the ring measures, e.g. "First steps". */
  label: string;
  size?: number;
}) {
  const stroke = 6;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const fraction = total === 0 ? 0 : Math.min(1, done / total);
  const percent = Math.round(fraction * 100);
  return (
    <span
      role="img"
      aria-label={`${label}: ${done} of ${total} done (${percent}%)`}
      className="relative inline-grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      data-testid="progress-ring"
      data-done={done}
      data-total={total}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--hoist-border)"
          strokeWidth={stroke}
        />
        {fraction > 0 ? (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--hoist-success)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circumference * fraction} ${circumference}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </svg>
      <span aria-hidden className="absolute text-xs font-semibold">
        {percent}%
      </span>
    </span>
  );
}
