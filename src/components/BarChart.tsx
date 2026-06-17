import { useMemo } from "react";
import type { Series } from "../lib/series";
import { formatAxis } from "../lib/format";

type Props = {
  series: Series;
  barColor: string;
  gridColor: string;
  axisTextColor: string;
};

// viewBox units; scales fluidly to container width via CSS.
const VB_W = 340;
const VB_H = 172;
const PAD_L = 30;
const PAD_R = 6;
const PAD_T = 10;
const PAD_B = 22;

export default function BarChart({
  series,
  barColor,
  gridColor,
  axisTextColor,
}: Props) {
  const { groups, labels, yMax, ticks } = series;

  const plotW = VB_W - PAD_L - PAD_R;
  const plotH = VB_H - PAD_T - PAD_B;
  const baseY = PAD_T + plotH;

  const bars = useMemo(() => {
    const G = groups.length || 1;
    const slotW = plotW / G;
    const out: { x: number; y: number; w: number; h: number }[] = [];
    groups.forEach((group, gi) => {
      const n = group.length;
      const clusterW = slotW * (n > 1 ? 0.72 : 0.66);
      const startX = PAD_L + gi * slotW + (slotW - clusterW) / 2;
      const unit = clusterW / n;
      const barW = Math.max(1.5, unit * (n > 1 ? 0.78 : 0.86));
      group.forEach((v, bi) => {
        const h = yMax > 0 ? (v / yMax) * plotH : 0;
        const x = startX + bi * unit + (unit - barW) / 2;
        out.push({ x, y: baseY - h, w: barW, h });
      });
    });
    return out;
  }, [groups, yMax, plotW, plotH, baseY]);

  const groupCenters = useMemo(() => {
    const G = groups.length || 1;
    const slotW = plotW / G;
    return groups.map((_, gi) => PAD_L + gi * slotW + slotW / 2);
  }, [groups, plotW]);

  return (
    <svg
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      width="100%"
      style={{ display: "block", overflow: "visible" }}
      preserveAspectRatio="xMidYMid meet"
    >
      {/* gridlines + y ticks */}
      {ticks.map((t, i) => {
        const y = baseY - (t / yMax) * plotH;
        return (
          <g key={i}>
            <line
              x1={PAD_L}
              x2={VB_W - PAD_R}
              y1={y}
              y2={y}
              stroke={gridColor}
              strokeWidth={1}
            />
            <text
              x={PAD_L - 7}
              y={y + 3.5}
              textAnchor="end"
              fontSize={10}
              fontWeight={450}
              fill={axisTextColor}
            >
              {t === 0 ? "0" : formatAxis(t)}
            </text>
          </g>
        );
      })}

      {/* bars */}
      {bars.map((b, i) => (
        <rect
          key={i}
          x={b.x}
          y={b.y}
          width={b.w}
          height={Math.max(0, b.h)}
          rx={1.2}
          fill={barColor}
        />
      ))}

      {/* x labels */}
      {labels.map((lab, gi) =>
        lab ? (
          <text
            key={gi}
            x={groupCenters[gi]}
            y={VB_H - 6}
            textAnchor="middle"
            fontSize={10}
            fontWeight={450}
            fill={axisTextColor}
          >
            {lab}
          </text>
        ) : null
      )}
    </svg>
  );
}
