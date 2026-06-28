import { useMemo } from "react";
import { mulberry32, smoothPath } from "../lib/chart";

// The mini chart in each "Stocks & ETFs" row: a smooth green/red line over a
// faint dotted baseline (the day's open), seeded per stock so it's stable.
export default function Sparkline({
  seed,
  color,
  up,
}: {
  seed: number;
  color: string;
  up: boolean;
}) {
  const W = 72;
  const H = 30;

  const { d, baseY } = useMemo(() => {
    const r = mulberry32(seed);
    const n = 24;
    const vals: number[] = [];
    let v = 0.5;
    for (let i = 0; i < n; i++) {
      // random walk + a gentle tilt so the line agrees with the day's direction
      const tilt = (up ? 1 : -1) * (i / (n - 1)) * 0.22;
      v = Math.min(0.92, Math.max(0.08, v + (r() - 0.46) * 0.32));
      vals.push(Math.min(0.95, Math.max(0.05, v + tilt)));
    }
    const pts = vals.map((val, i) => ({
      x: (i / (n - 1)) * W,
      y: H - 3 - val * (H - 6),
    }));
    return { d: smoothPath(pts), baseY: pts[0].y }; // baseline sits at the open
  }, [seed, up]);

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ overflow: "visible" }}>
      {/* dotted "previous close" baseline — colour via CSS so var() resolves */}
      <line className="rh-spark-base" x1={0} y1={baseY} x2={W} y2={baseY} />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
