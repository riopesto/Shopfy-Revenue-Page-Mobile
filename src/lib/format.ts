// Robinhood-style number + currency formatting.
//
// The hero portfolio value, buying power and stock prices are always shown in
// full (commas + 2 decimals) — that's the look in the real app, e.g.
// "$12,345.67", "$2,847.00", "$187.42". `formatMoney` therefore defaults to
// full precision; pass `compact` when you explicitly want K/M abbreviation
// (handy for very large numbers or tight spaces).

export type Currency = { symbol: string; code: string };

// Symbols offered in the customize sheet's currency dropdown.
export const CURRENCIES: Currency[] = [
  { symbol: "$", code: "USD" },
  { symbol: "€", code: "EUR" },
  { symbol: "£", code: "GBP" },
  { symbol: "¥", code: "JPY" },
];

function withCommas(n: number, decimals = 2): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

// Strip a trailing ".00"/".0" so compact whole values read "$10K" not "$10.00K".
function trimZeros(s: string): string {
  return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
}

// Money. Full precision by default; abbreviates to K/M above 10,000 when
// `compact` is set.
export function formatMoney(value: number, symbol = "$", compact = false): string {
  const sign = value < 0 ? "-" : "";
  const v = Math.abs(value);

  if (compact) {
    if (v >= 1_000_000) return `${sign}${symbol}${trimZeros((v / 1_000_000).toFixed(2))}M`;
    if (v >= 10_000) return `${sign}${symbol}${trimZeros((v / 1_000).toFixed(2))}K`;
  }
  return `${sign}${symbol}${withCommas(v)}`;
}

// Signed money for the change pill, e.g. "+$234.56" / "-$118.20".
export function signedMoney(value: number, symbol = "$"): string {
  const s = value >= 0 ? "+" : "-";
  return `${s}${symbol}${withCommas(Math.abs(value))}`;
}

// Signed percentage, e.g. "+1.94%" / "-0.62%".
export function signedPct(pct: number): string {
  const s = pct >= 0 ? "+" : "-";
  return `${s}${Math.abs(pct).toFixed(2)}%`;
}
