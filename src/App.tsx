import { useEffect, useMemo, useRef, useState } from "react";
import LineChart from "./components/LineChart";
import Sparkline from "./components/Sparkline";
import {
  buildSeries,
  periodReturn,
  PERIODS,
  PERIOD_LABEL,
  scrubLabel,
  type PeriodKey,
} from "./lib/chart";
import { formatMoney, CURRENCIES } from "./lib/format";
import { isNative, syncStatusBar } from "./lib/native";
import {
  BellIcon,
  ChevronRight,
  CloseIcon,
  GearIcon,
  NavAccount,
  NavAtom,
  NavCrypto,
  NavInvesting,
  NavWallet,
  SearchIcon,
  ShuffleIcon,
  StarIcon,
} from "./components/icons";

// Robinhood's greens/reds are identical in both themes, so they live here as
// real hex (SVG strokes can't resolve a CSS var() through the WebView).
const GREEN = "#00c805";
const RED = "#ef4234";

type Theme = "light" | "dark";

type Stock = {
  ticker: string;
  shares: number; // shares owned — shown under the ticker, no logo
  price: number;
  change: number; // percent, signed — drives the price-box colour
};

type Settings = {
  buyingPower: number;
  period: PeriodKey;
  theme: Theme;
  currency: string; // symbol
  seed: number;
  crash: boolean; // flip everything red, chart closes below open
  stocks: Stock[];
};

const DEFAULTS: Settings = {
  buyingPower: 34.73,
  period: "1M",
  theme: "dark",
  currency: "$",
  seed: 42,
  crash: false,
  stocks: [
    { ticker: "AAPL", shares: 12, price: 187.42, change: 1.24 },
    { ticker: "TSLA", shares: 5, price: 248.5, change: -2.13 },
    { ticker: "NVDA", shares: 8, price: 121.79, change: 3.42 },
    { ticker: "AMZN", shares: 3, price: 178.22, change: 0.88 },
    { ticker: "MSFT", shares: 6, price: 422.86, change: 0.54 },
  ],
};

const STORAGE_KEY = "robinhood-clone.v1";

// Merge saved JSON over DEFAULTS so newly-added fields always have a fallback,
// and normalise each stock so older saves (which had name/colour but no shares)
// still load cleanly.
function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const merged = { ...DEFAULTS, ...JSON.parse(raw) } as Settings;
      merged.stocks = (merged.stocks?.length ? merged.stocks : DEFAULTS.stocks).map(
        (st: Partial<Stock>) => ({
          ticker: st.ticker ?? "TICK",
          shares: st.shares ?? 1,
          price: st.price ?? 0,
          change: st.change ?? 0,
        })
      );
      return merged;
    }
  } catch {}
  return DEFAULTS;
}

// FNV-ish hash so each ticker gets a stable, distinct sparkline shape.
function tickerSeed(t: string): number {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
  return h >>> 0;
}

// The Investing value is the sum of the holdings: Σ (shares × price).
function holdingsValue(stocks: Stock[]): number {
  return stocks.reduce((sum, st) => sum + st.shares * st.price, 0);
}

export default function App() {
  const native = isNative();

  const [s, setS] = useState<Settings>(loadSettings);
  const [sheet, setSheet] = useState(false);
  const [tab, setTab] = useState(0); // active bottom-nav tab
  const [scrubIndex, setScrubIndex] = useState<number | null>(null);

  // `display` is the number shown at the top: it follows the finger while
  // scrubbing and eases back to the latest value on release.
  const [display, setDisplay] = useState<number>(() => holdingsValue(loadSettings().stocks));
  const displayRef = useRef(display);
  useEffect(() => {
    displayRef.current = display;
  }, [display]);
  const rafRef = useRef<number | null>(null);

  // persist + keep native status-bar icons readable
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch {}
  }, [s]);
  useEffect(() => {
    syncStatusBar(s.theme);
  }, [s.theme]);
  useEffect(() => () => void (rafRef.current && cancelAnimationFrame(rafRef.current)), []);

  // Everything is derived from the holdings so the numbers add up:
  //  • Investing value = Σ (shares × price)
  //  • Today's $/% change = the aggregate day move of those positions, where
  //    each stock's previous close = price / (1 + change%/100)
  // The 1D / LIVE graph then opens and closes on exactly those numbers.
  const current = useMemo(() => holdingsValue(s.stocks), [s.stocks]);
  const dayReturn = useMemo(() => {
    let now = 0;
    let prev = 0;
    for (const st of s.stocks) {
      const ch = s.crash ? -Math.abs(st.change) : st.change;
      now += st.shares * st.price;
      prev += st.shares * (st.price / (1 + ch / 100));
    }
    return prev > 0 ? now / prev - 1 : 0;
  }, [s.stocks, s.crash]);

  const ret = periodReturn(s.period, dayReturn, s.crash);
  const values = useMemo(
    () => buildSeries(s.period, current, ret, s.seed),
    [s.period, current, ret, s.seed]
  );
  const open = values[0];
  const lineColor = current >= open ? GREEN : RED;

  // When the curve changes (and we're not actively scrubbing) snap the headline
  // number to the latest value.
  useEffect(() => {
    if (scrubIndex == null) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      setDisplay(current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, s.period, s.seed, s.crash]);

  // 200ms ease-out tween used for the snap-back on release.
  const animateTo = (target: number) => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const from = displayRef.current;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 200);
      const eased = 1 - Math.pow(1 - k, 2);
      setDisplay(from + (target - from) * eased);
      rafRef.current = k < 1 ? requestAnimationFrame(tick) : null;
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const handleScrub = (i: number | null) => {
    if (i == null) {
      setScrubIndex(null);
      animateTo(current);
    } else {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setScrubIndex(i);
      setDisplay(values[i]);
    }
  };

  // change is relative to the start of the period (or the scrubbed point). It's
  // plain text — green/red number + percent, then the period label — no pill.
  const delta = display - open;
  const pct = open ? (delta / open) * 100 : 0;
  const up = delta >= 0;
  const periodName =
    scrubIndex != null
      ? scrubLabel(s.period, scrubIndex / (values.length - 1))
      : PERIOD_LABEL[s.period];

  // ---- mutators ----
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) =>
    setS((p) => ({ ...p, [k]: v }));
  const setPeriod = (p: PeriodKey) => {
    setScrubIndex(null);
    set("period", p);
  };
  const updateStock = (i: number, key: keyof Stock, v: string | number) =>
    setS((p) => ({
      ...p,
      stocks: p.stocks.map((st, idx) => (idx === i ? { ...st, [key]: v } : st)),
    }));
  const addStock = () =>
    setS((p) => ({
      ...p,
      stocks: [...p.stocks, { ticker: "TICK", shares: 1, price: 100, change: 0.5 }],
    }));
  const removeStock = (i: number) =>
    setS((p) => ({ ...p, stocks: p.stocks.filter((_, idx) => idx !== i) }));

  // icon-only bottom nav; the last tab (account) opens the customize sheet.
  const navItems = [
    { icon: (a: boolean) => <NavInvesting filled={a} />, key: "invest" },
    { icon: () => <NavCrypto />, key: "crypto" },
    { icon: () => <NavAtom />, key: "atom" },
    { icon: () => <NavWallet />, key: "wallet" },
    { icon: () => <NavAccount />, key: "account" },
  ];

  return (
    <div className={`stage${native ? " native" : ""}`}>
      <div className="app" data-theme={s.theme}>
        <div className="screen">
          {/* Empty reserved band for the device's own status bar (clock, wifi,
              battery). We never draw fake icons — the phone owns that space. */}
          <div className="rh-statusbar" />

          {/* scrolling content */}
          <div className="rh-scroll">
            {/* search + notifications, top-right */}
            <div className="rh-topicons">
              <button className="rh-iconbtn" aria-label="Search" onClick={() => setTab(0)}>
                <SearchIcon size={24} />
              </button>
              <button className="rh-iconbtn rh-bellwrap" aria-label="Notifications">
                <BellIcon size={24} />
                <span className="rh-bell-dot" />
              </button>
            </div>

            {/* title + Try Gold */}
            <div className="rh-headrow">
              <h1 className="rh-section-title">Investing</h1>
              <button className="rh-gold">
                <StarIcon size={15} /> Try Gold
              </button>
            </div>

            {/* portfolio value + plain change line */}
            <div className="rh-value">{formatMoney(display, s.currency)}</div>
            <div className="rh-change">
              <span className={`rh-chg-main ${up ? "up" : "down"}`}>
                <span className="rh-arrow">{up ? "▲" : "▼"}</span>{" "}
                {formatMoney(Math.abs(delta), s.currency)} ({Math.abs(pct).toFixed(2)}%)
              </span>
              <span className="rh-chg-period">{periodName}</span>
            </div>

            {/* the signature chart */}
            <LineChart
              values={values}
              color={lineColor}
              periodKey={s.period}
              scrubIndex={scrubIndex}
              onScrub={handleScrub}
            />

            {/* time-period selector + gear */}
            <div className="rh-periods">
              {PERIODS.map((p) => (
                <button
                  key={p}
                  className={`rh-period ${s.period === p ? "active" : ""}`}
                  onClick={() => setPeriod(p)}
                >
                  {p}
                </button>
              ))}
              <button
                className="rh-gear"
                aria-label="Customize"
                onClick={() => setSheet(true)}
              >
                <GearIcon size={20} />
              </button>
            </div>

            <div className="rh-divline" />

            {/* buying power */}
            <button className="rh-buying">
              <span className="rh-buying-label">Buying power</span>
              <span className="rh-buying-val">{formatMoney(s.buyingPower, s.currency)}</span>
              <ChevronRight size={20} />
            </button>

            {/* watchlist — Robinhood "Stocks & ETFs": no logo, ticker over a
                shares line, sparkline, then the price inside a green/red box */}
            <div className="rh-stocks-head">
              <span>Stocks &amp; ETFs</span>
            </div>

            <div className="rh-stocks">
              {s.stocks.map((st, i) => {
                const ch = s.crash ? -Math.abs(st.change) : st.change;
                const stUp = ch >= 0;
                return (
                  <button className="rh-row" key={`${st.ticker}-${i}`}>
                    <span className="rh-row-id">
                      <span className="rh-ticker">{st.ticker}</span>
                      <span className="rh-shares">
                        {st.shares} {st.shares === 1 ? "share" : "shares"}
                      </span>
                    </span>
                    <span className="rh-row-spark">
                      <Sparkline seed={tickerSeed(st.ticker) + s.seed} color={stUp ? GREEN : RED} up={stUp} />
                    </span>
                    <span className={`rh-price-box ${stUp ? "up" : "down"}`}>
                      {formatMoney(st.price, s.currency)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="rh-foot">Robinhood-style demo · not a real brokerage</div>
          </div>

          {/* pinned icon-only bottom nav */}
          <div className="rh-nav">
            {navItems.map((n, i) => {
              const isAccount = n.key === "account";
              const active = isAccount ? sheet : tab === i && !sheet;
              return (
                <button
                  key={n.key}
                  className={`rh-nav-item ${active ? "active" : ""}`}
                  onClick={() => (isAccount ? setSheet(true) : setTab(i))}
                >
                  {n.icon(active)}
                </button>
              );
            })}
          </div>

          {/* Empty reserved band for the device's own home indicator. */}
          <div className="rh-home-indicator" />

          {/* customization sheet */}
          {sheet && (
            <div className="rh-sheet-overlay" onClick={() => setSheet(false)}>
              <div className="rh-sheet" onClick={(e) => e.stopPropagation()}>
                <div className="rh-grab" />
                <div className="rh-sheet-head">
                  <h3>Customize</h3>
                  <button className="rh-sheet-close" onClick={() => setSheet(false)}>
                    <CloseIcon size={20} />
                  </button>
                </div>

                <div className="rh-row2">
                  <div className="rh-field">
                    <label>Investing value</label>
                    <div className="rh-readonly">{formatMoney(current, s.currency)}</div>
                  </div>
                  <div className="rh-field">
                    <label>Buying power</label>
                    <input
                      type="number"
                      value={s.buyingPower}
                      min={0}
                      step="0.01"
                      onChange={(e) => set("buyingPower", Math.max(0, Number(e.target.value)))}
                    />
                  </div>
                </div>
                <p className="rh-hint">
                  Investing value = sum of your holdings (shares × price). Today's
                  change is their real aggregate day move — edit the stocks below to
                  change it.
                </p>

                <div className="rh-row2">
                  <div className="rh-field">
                    <label>Theme</label>
                    <div className="rh-toggle">
                      <button className={s.theme === "dark" ? "on" : ""} onClick={() => set("theme", "dark")}>
                        Dark
                      </button>
                      <button className={s.theme === "light" ? "on" : ""} onClick={() => set("theme", "light")}>
                        Light
                      </button>
                    </div>
                  </div>
                  <div className="rh-field">
                    <label>Currency</label>
                    <select value={s.currency} onChange={(e) => set("currency", e.target.value)}>
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.symbol}>
                          {c.symbol} {c.code}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="rh-row2">
                  <div className="rh-field">
                    <label>Simulate crash</label>
                    <div className="rh-toggle">
                      <button className={s.crash ? "on danger" : ""} onClick={() => set("crash", true)}>
                        On
                      </button>
                      <button className={!s.crash ? "on" : ""} onClick={() => set("crash", false)}>
                        Off
                      </button>
                    </div>
                  </div>
                  <div className="rh-field">
                    <label>Graph shape</label>
                    <button
                      className="rh-shuffle"
                      onClick={() => set("seed", Math.floor(Math.random() * 100000))}
                    >
                      <ShuffleIcon /> Shuffle
                    </button>
                  </div>
                </div>

                <div className="rh-divider">
                  <span>Stocks</span>
                </div>

                <div className="rh-stock-cols">
                  <label>Ticker</label>
                  <label>Shares</label>
                  <label>Price</label>
                  <label>Chg %</label>
                  <span />
                </div>
                {s.stocks.map((st, i) => (
                  <div className="rh-stock-edit" key={i}>
                    <input
                      value={st.ticker}
                      maxLength={5}
                      onChange={(e) => updateStock(i, "ticker", e.target.value.toUpperCase())}
                    />
                    <input
                      type="number"
                      value={st.shares}
                      min={0}
                      onChange={(e) => updateStock(i, "shares", Math.max(0, Number(e.target.value)))}
                    />
                    <input
                      type="number"
                      value={st.price}
                      step="0.01"
                      onChange={(e) => updateStock(i, "price", Math.max(0, Number(e.target.value)))}
                    />
                    <input
                      type="number"
                      value={st.change}
                      step="0.01"
                      onChange={(e) => updateStock(i, "change", Number(e.target.value))}
                    />
                    <button
                      className="rh-stock-del"
                      onClick={() => removeStock(i)}
                      disabled={s.stocks.length <= 1}
                      aria-label="Remove stock"
                    >
                      <CloseIcon size={15} />
                    </button>
                  </div>
                ))}
                <button className="rh-stock-add" onClick={addStock}>
                  + Add stock
                </button>

                <div className="rh-sheet-actions">
                  <button onClick={() => setS(DEFAULTS)}>Reset</button>
                  <button className="primary" onClick={() => setSheet(false)}>
                    Done
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
