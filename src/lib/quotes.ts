// Live, key-less stock quotes.
//
// Yahoo Finance exposes this data for free but doesn't send CORS headers, so a
// browser / Capacitor WebView can't call it directly — we route through a public
// CORS proxy. It's read-only public market data: no auth, no secrets, just the
// ticker symbol goes out. If the proxy or Yahoo is unreachable the caller keeps
// the last cached price.

export type Quote = { price: number; changePct: number };

const proxied = (url: string) =>
  `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;

export async function fetchQuote(symbol: string): Promise<Quote> {
  const sym = symbol.trim().toUpperCase();
  const yahoo = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    sym
  )}?interval=1d&range=1d`;
  const res = await fetch(proxied(yahoo));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const meta = data?.chart?.result?.[0]?.meta;
  const price = meta?.regularMarketPrice;
  if (typeof price !== "number") throw new Error(`no quote for ${sym}`);
  const prev =
    typeof meta.chartPreviousClose === "number"
      ? meta.chartPreviousClose
      : typeof meta.previousClose === "number"
      ? meta.previousClose
      : price;
  return { price, changePct: prev ? ((price - prev) / prev) * 100 : 0 };
}
