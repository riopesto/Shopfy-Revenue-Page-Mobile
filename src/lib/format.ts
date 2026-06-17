// Shopify-style number + currency formatting.

export type Currency = {
  symbol: string;
  code: string;
};

export const CURRENCIES: Currency[] = [
  { symbol: "$", code: "USD" },
  { symbol: "£", code: "GBP" },
  { symbol: "€", code: "EUR" },
  { symbol: "A$", code: "AUD" },
  { symbol: "C$", code: "CAD" },
  { symbol: "₹", code: "INR" },
];

function withCommas(n: number, decimals: number): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

// Strip a trailing ".00" / ".0" so compact values read like "$10K" not "$10.00K"
// only when they're whole. Shopify keeps up to 2 sig decimals: 55.55K, 129.53K, 5K.
function trimZeros(s: string): string {
  if (s.includes(".")) {
    s = s.replace(/0+$/, "").replace(/\.$/, "");
  }
  return s;
}

// Compact money the way the Shopify mobile home card does it.
// >= 1,000,000 -> M ; >= 10,000 -> K ; otherwise full with 2 decimals + commas.
export function formatMoney(value: number, symbol = "$"): string {
  const sign = value < 0 ? "-" : "";
  const v = Math.abs(value);

  if (v >= 1_000_000) {
    return `${sign}${symbol}${trimZeros((v / 1_000_000).toFixed(2))}M`;
  }
  if (v >= 10_000) {
    return `${sign}${symbol}${trimZeros((v / 1_000).toFixed(2))}K`;
  }
  return `${sign}${symbol}${withCommas(v, 2)}`;
}

// Orders / counts: >= 1000 -> "1.16K", else integer.
export function formatCount(value: number): string {
  const v = Math.abs(value);
  if (v >= 1000) {
    return `${trimZeros((v / 1000).toFixed(2))}K`;
  }
  return String(Math.round(v));
}

// Axis tick labels: short money (no decimals unless needed): 2K, 4K, 10k, 250
export function formatAxis(value: number, symbol = ""): string {
  const v = Math.abs(value);
  if (v >= 1_000_000) return `${symbol}${trimZeros((v / 1_000_000).toFixed(1))}M`;
  if (v >= 1000) return `${symbol}${trimZeros((v / 1000).toFixed(v % 1000 === 0 ? 0 : 1))}K`;
  return `${symbol}${Math.round(v)}`;
}

// Percentage delta with sign, e.g. +42% / -46%
export function formatDelta(pct: number): string {
  const rounded = Math.round(pct);
  return `${rounded >= 0 ? "+" : ""}${rounded}%`;
}
