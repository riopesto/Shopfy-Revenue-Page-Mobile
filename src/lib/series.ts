// Generates realistic, seeded sales distributions that sum to a target total,
// plus a clean auto-scaled Y axis. Shapes mimic the Shopify mobile home chart.

export type Period = "today" | "yesterday" | "week" | "month";

export type Series = {
  groups: number[][]; // bar values, grouped (clusters share an x label)
  compare: number[][]; // previous-period values, same shape (ghost overlay)
  labels: string[]; // one label per group ("" to hide)
  yMax: number; // top gridline value (all bars fit under it)
  ticks: number[]; // y axis tick values incl 0
  total: number; // actual summed total of all bars
};

// --- deterministic RNG (mulberry32) ---
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth hour-of-day retail demand curve (0..23). Low overnight, midday + evening peaks.
const HOUR_WEIGHTS = [
  4, 3, 2, 2, 2, 3, 6, 10, 14, 18, 21, 23, 24, 23, 21, 20, 21, 23, 25, 23, 19,
  13, 9, 6,
];

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
// e-commerce: strong start of week, softer weekend.
const WEEKDAY_WEIGHTS = [1.08, 1.12, 1.04, 1.0, 0.96, 0.82, 0.88];

function niceAxis(rawMax: number): { yMax: number; ticks: number[] } {
  if (rawMax <= 0) rawMax = 1;
  const rough = rawMax / 3;
  const exp = Math.floor(Math.log10(rough));
  const base = Math.pow(10, exp);
  const f = rough / base;
  let nf: number;
  if (f <= 1) nf = 1;
  else if (f <= 2) nf = 2;
  else if (f <= 2.5) nf = 2.5;
  else if (f <= 5) nf = 5;
  else nf = 10;
  const step = nf * base;
  let count = 3;
  while (step * count < rawMax) count++;
  const yMax = step * count;
  const ticks: number[] = [];
  for (let i = 0; i <= count; i++) ticks.push(step * i);
  return { yMax, ticks };
}

// Scale grouped raw weights so the grand total equals `total`.
function normalize(groups: number[][], total: number): number[][] {
  let sum = 0;
  for (const g of groups) for (const v of g) sum += v;
  if (sum <= 0) return groups;
  const k = total / sum;
  return groups.map((g) => g.map((v) => v * k));
}

export function generateSeries(
  period: Period,
  total: number,
  seed: number
): Series {
  const rand = rng(seed * 2654435761 + period.length * 97);
  const jitter = (lo: number, hi: number) => lo + rand() * (hi - lo);

  let groups: number[][] = [];
  let labels: string[] = [];

  if (period === "today" || period === "yesterday") {
    // 24 hourly bars, one per group, labels every 6h.
    for (let h = 0; h < 24; h++) {
      const w = HOUR_WEIGHTS[h] * jitter(0.78, 1.22);
      groups.push([Math.max(0, w)]);
      labels.push(
        h === 0
          ? "12AM"
          : h === 6
          ? "6AM"
          : h === 12
          ? "12PM"
          : h === 18
          ? "6PM"
          : ""
      );
    }
  } else if (period === "week") {
    // 7 day-groups, 3 clustered bars each -> the textured Shopify look.
    for (let d = 0; d < 7; d++) {
      const dayW = WEEKDAY_WEIGHTS[d] * jitter(0.9, 1.1);
      const cluster: number[] = [];
      for (let b = 0; b < 3; b++) cluster.push(dayW * jitter(0.45, 1.25));
      groups.push(cluster);
      labels.push(WEEKDAY_LABELS[d]);
    }
  } else {
    // month: ~30 daily bars, labels every 5 days, gentle weekly + upward trend.
    const days = 30;
    for (let d = 1; d <= days; d++) {
      const weekend = d % 7 === 6 || d % 7 === 0 ? 0.8 : 1;
      const trend = 0.82 + (d / days) * 0.4; // ramps up across the month
      const w = weekend * trend * jitter(0.7, 1.25);
      groups.push([Math.max(0, w)]);
      labels.push(d % 5 === 0 ? String(d) : "");
    }
  }

  groups = normalize(groups, total);

  // Previous-period comparison set: same shape, generally a bit lower so the
  // current period reads as "up and to the right". Seeded → stable per render.
  const cmpRand = rng(seed * 1013904223 + period.length * 31 + 7);
  const compare = groups.map((g) =>
    g.map((v) => v * (0.58 + cmpRand() * 0.4))
  );

  let rawMax = 0;
  for (const g of groups) for (const v of g) if (v > rawMax) rawMax = v;
  const { yMax, ticks } = niceAxis(rawMax);

  let sum = 0;
  for (const g of groups) for (const v of g) sum += v;

  return { groups, compare, labels, yMax, ticks, total: sum };
}
