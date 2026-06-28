// Seeded, deterministic data for the Robinhood-style line chart, plus the
// Catmull-Rom → cubic-bezier path builder that gives the signature smooth curve.
//
// Same seed + period always produces the same curve (mulberry32). Every series
// is engineered to *end* exactly at the current portfolio value; its first
// point is the period's "open", so the change pill = current − open.

export type PeriodKey = "LIVE" | "1D" | "1W" | "1M" | "3M" | "YTD" | "1Y" | "ALL";

// Tabs shown in the selector (LIVE … 1Y); a gear button sits after these.
export const PERIODS: PeriodKey[] = ["LIVE", "1D", "1W", "1M", "3M", "YTD", "1Y"];

// Label shown after the change amount for each period ("Past Month", etc.).
export const PERIOD_LABEL: Record<PeriodKey, string> = {
  LIVE: "Today",
  "1D": "Today",
  "1W": "Past Week",
  "1M": "Past Month",
  "3M": "Past 3 Months",
  YTD: "Year to Date",
  "1Y": "Past Year",
  ALL: "All Time",
};

// ---- deterministic RNG (mulberry32) ----
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fold the period name into the base seed so each tab draws a distinct curve.
function seedFor(seed: number, period: PeriodKey): number {
  let h = (seed >>> 0) ^ 0x811c9dc5;
  for (let i = 0; i < period.length; i++) {
    h = Math.imul(h ^ period.charCodeAt(i), 0x01000193);
  }
  return h >>> 0;
}

const POINTS = 80;

// Net gain over the period, relative to that period's opening value. Longer
// windows trend further up. Crash mode negates these (period closes red).
// Net gain over the period, relative to that period's opening value. 1M is tuned
// so the default headline reads ≈ "$1,550.11 (32.93%) Past Month" like the
// reference (pct === return); the rest stay larger so longer windows trend up
// further. Crash mode bounds + negates these.
const BASE_RETURN: Record<PeriodKey, number> = {
  LIVE: 0.013,
  "1D": 0.0194,
  "1W": 0.071,
  "1M": 0.3293,
  "3M": 0.46,
  YTD: 0.62,
  "1Y": 0.95,
  ALL: 1.9,
};

// Peak intra-period wobble as a fraction of the opening value. Tuned high enough
// that the line reads as energetic, jagged real-market data rather than a tidy
// arc — closer to the reference screenshot.
const VOLATILITY: Record<PeriodKey, number> = {
  LIVE: 0.024,
  "1D": 0.032,
  "1W": 0.05,
  "1M": 0.095,
  "3M": 0.11,
  YTD: 0.12,
  "1Y": 0.15,
  ALL: 0.13,
};

// The fractional gain a period's graph should show, relative to its open.
// "Today" (1D / LIVE) uses the real aggregate day return derived from the
// holdings, so the chart and the stock rows agree to the cent. Longer windows
// use a synthetic (but bounded) trend. In crash mode a drawdown can't exceed
// −100%, so it's scaled + capped rather than naively negated.
export function periodReturn(
  period: PeriodKey,
  dayReturn: number,
  crash: boolean
): number {
  if (period === "LIVE" || period === "1D") return dayReturn;
  return crash
    ? -Math.min(0.55, 0.18 + BASE_RETURN[period] * 0.25)
    : BASE_RETURN[period];
}

// Generate the price path. Returns POINTS values; the last equals `current` and
// the first equals current / (1 + ret) — the period's open.
export function buildSeries(
  period: PeriodKey,
  current: number,
  ret: number,
  seed: number
): number[] {
  const n = POINTS;
  const open = current / (1 + ret);
  const rnd = mulberry32(seedFor(seed, period));

  // Two octaves: a broad low-frequency swing for the overall shape plus a fast
  // high-frequency jitter for the jagged, volatile tick-data texture of the
  // reference. Together they wander but never run away.
  const walk = new Array<number>(n);
  let lf = 0;
  let hf = 0;
  for (let i = 0; i < n; i++) {
    lf = lf * 0.95 + (rnd() * 2 - 1);
    hf = hf * 0.28 + (rnd() * 2 - 1);
    walk[i] = lf + hf * 0.9;
  }

  // Detrend so the walk contributes nothing at the two endpoints, then find its
  // peak so we can scale the wobble to an exact dollar amplitude.
  const w0 = walk[0];
  const w1 = walk[n - 1];
  let peak = 1e-6;
  for (let i = 0; i < n; i++) {
    const p = i / (n - 1);
    walk[i] -= w0 + (w1 - w0) * p;
    if (Math.abs(walk[i]) > peak) peak = Math.abs(walk[i]);
  }

  const wobble = VOLATILITY[period] * open;
  // The intraday tabs (LIVE / 1D) get a session signature: an opening dip, a
  // late-morning/lunch trough (~41% through), then an afternoon rally to close.
  const dip = period === "1D" || period === "LIVE" ? 0.011 * open : 0;

  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const p = i / (n - 1);
    const trend = open + (current - open) * p;
    const dev = (walk[i] / peak) * wobble;
    const shape = dip ? -dip * Math.sin(Math.PI * Math.pow(p, 0.78)) : 0;
    out[i] = trend + dev + shape;
  }
  // Pin the endpoints exactly (guards against float drift in the shaping above).
  out[0] = open;
  out[n - 1] = current;
  return out;
}

// Min/max with a little vertical headroom so the line never kisses the edges.
export function extent(values: number[]): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const pad = (max - min || Math.abs(max) || 1) * 0.12;
  return [min - pad, max + pad];
}

// Catmull-Rom spline expressed as SVG cubic-bezier ("C") segments. `tension`
// controls how round the corners are: 1 = fully smooth (used by the mini
// sparklines), lower values pull the control points in toward the vertices so
// the line reads as angular tick data — the spiky intraday look of the chart.
export function smoothPath(pts: { x: number; y: number }[], tension = 1): string {
  if (pts.length < 2) return pts.length ? `M ${pts[0].x} ${pts[0].y}` : "";
  const k = tension / 6;
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1x = p1.x + (p2.x - p0.x) * k;
    const c1y = p1.y + (p2.y - p0.y) * k;
    const c2x = p2.x - (p3.x - p1.x) * k;
    const c2y = p2.y - (p3.y - p1.y) * k;
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

// Human label for the scrubbed point: a clock time on 1D, a date otherwise.
export function scrubLabel(period: PeriodKey, frac: number): string {
  if (period === "1D" || period === "LIVE") {
    // US market session 9:30 AM → 4:00 PM = 390 minutes.
    const mins = Math.round(frac * 390);
    let h = 9 + Math.floor((30 + mins) / 60);
    const m = (30 + mins) % 60;
    const ampm = h >= 12 ? "PM" : "AM";
    const hh = h > 12 ? h - 12 : h;
    return `${hh}:${m.toString().padStart(2, "0")} ${ampm}`;
  }
  const spanDays: Record<Exclude<PeriodKey, "1D" | "LIVE">, number> = {
    "1W": 7,
    "1M": 30,
    "3M": 91,
    YTD: dayOfYear(),
    "1Y": 365,
    ALL: 365 * 5,
  };
  const days = spanDays[period as Exclude<PeriodKey, "1D" | "LIVE">];
  const d = new Date();
  d.setDate(d.getDate() - Math.round((1 - frac) * days));
  const withYear = period === "1Y" || period === "ALL";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
  });
}

function dayOfYear(): number {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  return Math.max(1, Math.round((now.getTime() - start.getTime()) / 86400000));
}
