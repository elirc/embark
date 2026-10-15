/**
 * A pen picture drawn as SVG (milestone 12, performance round 2): the landing tutorial shows the
 * starter code's drawing at once, before the sandbox exists. Same geometry as the canvas stage
 * (lib/helpers/stage.ts, pen.ts): origin in the centre, y up, a 400 x 400 stage scaled down to fit
 * the square frame, round caps and joins, the pen as a small dark triangle at its final pose.
 */
import type { PenPicture } from "@/lib/landing/starter-drawing";

const PEN_SIZE = 9;

export function StaticDrawing({ picture }: { picture: PenPicture }) {
  const { ops, pen } = picture;
  let penPoints: string | null = null;
  if (pen) {
    const rad = (pen.heading * Math.PI) / 180;
    const fx = Math.sin(rad);
    const fy = Math.cos(rad);
    const s = PEN_SIZE;
    const points: [number, number][] = [
      [pen.x + fx * s, pen.y + fy * s],
      [pen.x - fx * s * 0.6 + fy * s * 0.6, pen.y - fy * s * 0.6 - fx * s * 0.6],
      [pen.x - fx * s * 0.6 - fy * s * 0.6, pen.y - fy * s * 0.6 + fx * s * 0.6],
    ];
    penPoints = points.map(([x, y]) => `${round(x)},${round(-y)}`).join(" ");
  }
  return (
    <svg
      viewBox="-200 -200 400 400"
      className="absolute inset-0 h-full w-full"
      role="img"
      aria-label="Drawing"
      data-testid="static-drawing"
    >
      {ops.map((op, i) =>
        op.type === "fill" ? (
          <polygon
            key={i}
            points={op.points.map((p) => `${round(p.x)},${round(-p.y)}`).join(" ")}
            fill={op.color}
          />
        ) : null,
      )}
      {ops.map((op, i) =>
        op.type === "line" ? (
          <line
            key={i}
            x1={op.x1}
            y1={-op.y1}
            x2={op.x2}
            y2={-op.y2}
            stroke={op.color}
            strokeWidth={op.width}
            strokeLinecap="round"
          />
        ) : op.type === "circle" ? (
          <circle
            key={i}
            cx={op.x}
            cy={-op.y}
            r={op.r}
            fill="none"
            stroke={op.color}
            strokeWidth={op.width}
          />
        ) : null,
      )}
      {penPoints ? <polygon points={penPoints} fill="rgba(20, 30, 50, 0.85)" /> : null}
    </svg>
  );
}

const round = (n: number) => Math.round(n * 1000) / 1000;
