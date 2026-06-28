import { useEffect, useMemo, useRef, useState } from "react";
import { extent, smoothPath } from "../lib/chart";

type Props = {
  values: number[];
  color: string; // line colour (green when up, red when down)
  periodKey: string; // changing this replays the clip-path wipe
  scrubIndex: number | null; // index the user is holding, or null
  onScrub: (index: number | null) => void;
};

const HEIGHT = 220; // chart height in px
const PAD_Y = 18; // keep the line/dot clear of the top & bottom edges

// Robinhood's signature line: a smooth bezier curve drawn in real pixel space
// (not a stretched 0–1 viewBox) so the 2px stroke and round caps stay true and
// the drag hairline lands exactly under the finger. No fill — just the line on
// black, matching the reference.
export default function LineChart({
  values,
  color,
  periodKey,
  scrubIndex,
  onScrub,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(390);

  // Track the real rendered width so the path fills the screen edge-to-edge.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    setW(el.clientWidth || 390);
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = values.length;
  const [min, max] = useMemo(() => extent(values), [values]);

  const xAt = (i: number) => (n <= 1 ? 0 : (i / (n - 1)) * w);
  const yAt = (val: number) =>
    PAD_Y + (1 - (val - min) / (max - min || 1)) * (HEIGHT - 2 * PAD_Y);

  const pts = useMemo(
    () => values.map((val, i) => ({ x: xAt(i), y: yAt(val) })),
    [values, w, min, max]
  );

  // low tension → angular, volatile tick-data line (not a smooth arc)
  const line = useMemo(() => smoothPath(pts, 0.45), [pts]);

  // Map a clientX to the nearest data index.
  const indexFromX = (clientX: number): number => {
    const el = wrapRef.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    const ratio = (clientX - r.left) / (r.width || 1);
    return Math.max(0, Math.min(n - 1, Math.round(ratio * (n - 1))));
  };

  const onDown = (e: React.PointerEvent) => {
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      /* invalid/synthetic pointer id — fine, capture is a nicety */
    }
    onScrub(indexFromX(e.clientX));
  };
  const onMove = (e: React.PointerEvent) => {
    // Mouse: track on hover. Touch: only while a finger is down.
    if (e.pointerType === "mouse" || e.buttons > 0 || scrubIndex !== null) {
      onScrub(indexFromX(e.clientX));
    }
  };
  // Releasing a touch snaps back to the latest value; a mouse keeps showing the
  // cursor until it leaves the chart.
  const onUp = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") onScrub(null);
  };
  const onLeave = () => onScrub(null);

  const cursorX = scrubIndex != null ? xAt(scrubIndex) : 0;
  const cursorY = scrubIndex != null ? yAt(values[scrubIndex]) : 0;

  return (
    <div
      ref={wrapRef}
      className="rh-chart"
      style={{ height: HEIGHT }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerLeave={onLeave}
      onPointerCancel={onLeave}
    >
      <svg
        width={w}
        height={HEIGHT}
        viewBox={`0 0 ${w} ${HEIGHT}`}
        style={{ display: "block", overflow: "visible" }}
      >
        {/* faint dotted "previous close" baseline at the period's open */}
        <line className="rh-chart-base" x1={0} y1={yAt(values[0])} x2={w} y2={yAt(values[0])} />

        {/* Keyed by period so it remounts and re-runs the left→right wipe. */}
        <g key={periodKey} className="rh-wipe">
          <path
            d={line}
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {scrubIndex != null && (
          <g className="rh-cursor">
            {/* hairline colour comes from CSS (.rh-hair) — SVG presentation
                attributes don't resolve var() reliably inside a WebView */}
            <line className="rh-hair" x1={cursorX} y1={0} x2={cursorX} y2={HEIGHT} />
            <circle
              cx={cursorX}
              cy={cursorY}
              r={6}
              fill={color}
              stroke="#fff"
              strokeWidth={2}
            />
          </g>
        )}
      </svg>
    </div>
  );
}
