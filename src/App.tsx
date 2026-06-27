import { useEffect, useMemo, useRef, useState } from "react";
import BarChart from "./components/BarChart";
import { generateSeries, type Period } from "./lib/series";
import { formatMoney, formatCount, formatDelta, CURRENCIES } from "./lib/format";
import {
  fireNativeSale,
  initNativeNotifications,
  isNative,
  syncStatusBar,
} from "./lib/native";
import {
  BellIcon,
  ChevronDown,
  ChevronRight,
  FulfillIcon,
  HomeIcon,
  OrdersIcon,
  ProductsIcon,
  CustomersIcon,
  MoreIcon,
  CloseIcon,
  ShuffleIcon,
  ShopifyLogo,
} from "./components/icons";

type Theme = "light" | "dark";

// One configurable order preset: a dollar amount and the item count that
// goes with it. A preset is chosen at random for each sale notification.
type SalePreset = { amount: number; items: number };

type Settings = {
  storeName: string;
  currency: string; // symbol
  period: Period;
  theme: Theme;
  seed: number;
  ordersToFulfill: number;
  conversion: number; // %
  totals: Record<Period, number>;
  orders: Record<Period, number>;
  autoSales: boolean; // fire a sale notification on an interval
  salesInterval: number; // seconds between auto sales
  soundOn: boolean; // play the cha-ching
  liveTick: boolean; // bump the dashboard totals on each sale
  salePresets: SalePreset[]; // amounts (+item counts) picked at random per sale
};

const DEFAULTS: Settings = {
  storeName: "Luxe & Hide",
  currency: "$",
  period: "week",
  theme: "light",
  seed: 7,
  ordersToFulfill: 50,
  conversion: 2.8,
  totals: { today: 4820.75, yesterday: 5194.3, week: 55550, month: 129530 },
  orders: { today: 96, yesterday: 103, week: 1160, month: 5150 },
  autoSales: false,
  salesInterval: 7,
  soundOn: true,
  liveTick: true,
  salePresets: [
    { amount: 9.99, items: 1 },
    { amount: 19.99, items: 2 },
    { amount: 29.95, items: 3 },
  ],
};

const round2 = (n: number) => Math.round(n * 100) / 100;

const PERIODS: { key: Period; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
];

// Single source of truth for the real Android push-notification copy.
// Title shows the bracketed store name; the body carries the order line, so the
// two together read exactly as:
//   [Store Name] You have a new order for # items totaling $ from Online Store.
const saleTitle = (storeName: string) => `[${storeName}]`;
const saleBody = (items: number, amount: number, currency: string) =>
  `You have a new order for ${items} ${items === 1 ? "item" : "items"} totaling ${formatMoney(
    amount,
    currency
  )} from Online Store.`;

const STORAGE_KEY = "shopify-rev-mobile.v1";

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {}
  return DEFAULTS;
}

// distinct per-period offset so deltas + sparklines differ between periods.
// (string length collides — "today" and "month" are both 5 chars.)
const PERIOD_OFFSET: Record<Period, number> = {
  today: 17,
  yesterday: 43,
  week: 71,
  month: 109,
};

// tiny seeded rng for sparklines/deltas
function srng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Sparkline({ seed, color }: { seed: number; color: string }) {
  const W = 100;
  const H = 32;
  const pts = useMemo(() => {
    const r = srng(seed);
    const n = 16;
    const vals: number[] = [];
    let v = 0.45;
    for (let i = 0; i < n; i++) {
      v = Math.min(0.95, Math.max(0.08, v + (r() - 0.42) * 0.28));
      vals.push(v);
    }
    return vals.map((val, i) => ({
      x: (i / (n - 1)) * W,
      y: H - val * (H - 4) - 2,
    }));
  }, [seed]);

  const line = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const area = `${line} L${W} ${H} L0 ${H} Z`;

  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} width="100%" height="32" preserveAspectRatio="none">
      <defs>
        <linearGradient id={`g${seed}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.15" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#g${seed})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Tile({
  label,
  value,
  delta,
  seed,
}: {
  label: string;
  value: string;
  delta: number;
  seed: number;
}) {
  const pos = delta >= 0;
  return (
    <div className="tile">
      <p className="tl">{label}</p>
      <p className="tv">{value}</p>
      <span className={`td ${pos ? "pos" : "neg"}`}>
        {pos ? "▲" : "▼"} {formatDelta(delta).replace("-", "")}
      </span>
      <Sparkline seed={seed} color="var(--shopify-green)" />
    </div>
  );
}

const StatusIcons = () => (
  <div className="right">
    <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor">
      <rect x="0" y="7" width="3" height="5" rx="1" />
      <rect x="4.5" y="5" width="3" height="7" rx="1" />
      <rect x="9" y="2.5" width="3" height="9.5" rx="1" />
      <rect x="13.5" y="0" width="3" height="12" rx="1" />
    </svg>
    <svg width="17" height="12" viewBox="0 0 17 12" fill="currentColor">
      <path d="M8.5 2.4c2.3 0 4.4.9 6 2.4l-1.3 1.4A6.6 6.6 0 0 0 8.5 4.4 6.6 6.6 0 0 0 3.8 6.2L2.5 4.8a8.6 8.6 0 0 1 6-2.4Z" />
      <path d="M8.5 6.1c1.3 0 2.5.5 3.4 1.4l-1.4 1.4A2.9 2.9 0 0 0 8.5 8a2.9 2.9 0 0 0-2 .9L5.1 7.5A4.8 4.8 0 0 1 8.5 6.1Z" />
      <circle cx="8.5" cy="10.4" r="1.4" />
    </svg>
    <svg width="26" height="13" viewBox="0 0 26 13" fill="none">
      <rect x="0.6" y="0.6" width="22" height="11.8" rx="3" stroke="currentColor" strokeOpacity="0.5" strokeWidth="1.1" />
      <rect x="2.2" y="2.2" width="17.5" height="8.6" rx="1.8" fill="currentColor" />
      <rect x="23.4" y="4" width="1.8" height="5" rx="0.9" fill="currentColor" fillOpacity="0.5" />
    </svg>
  </div>
);

export default function App() {
  const native = isNative(); // true on Android/iOS, false in browser

  const [s, setS] = useState<Settings>(loadSettings);
  const [sheet, setSheet] = useState(false);
  const [tab, setTab] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const saleRef = useRef<() => void>(() => {});

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch {}
  }, [s]);

  // prepare native channel/permission once (no-op in the browser)
  useEffect(() => {
    initNativeNotifications();
  }, []);

  // keep the device status-bar icons readable against the current theme
  useEffect(() => {
    syncStatusBar(s.theme);
  }, [s.theme]);

  // play the bundled cha-ching (reused element so rapid sales don't stack)
  const playChaChing = () => {
    if (!s.soundOn) return;
    try {
      if (!audioRef.current) {
        const a = new Audio("/cha-ching.mp3");
        a.preload = "auto";
        audioRef.current = a;
      }
      audioRef.current.currentTime = 0;
      void audioRef.current.play();
    } catch {}
  };

  // fire one sale: sound + (optional) live dashboard bump + real native push
  const triggerSale = () => {
    // pick one of the user's configured presets at random
    const presets = s.salePresets.length ? s.salePresets : DEFAULTS.salePresets;
    const { amount, items } = presets[Math.floor(Math.random() * presets.length)];

    playChaChing();

    if (s.liveTick) {
      setS((p) => ({
        ...p,
        totals: { ...p.totals, [p.period]: round2(p.totals[p.period] + amount) },
        orders: { ...p.orders, [p.period]: p.orders[p.period] + 1 },
      }));
    }

    // real Android system notification
    fireNativeSale(saleTitle(s.storeName), saleBody(items, amount, s.currency));
  };
  saleRef.current = triggerSale; // keep the interval/hotkey pointed at the latest closure

  // auto sales loop
  useEffect(() => {
    if (!s.autoSales) return;
    const ms = Math.max(2, s.salesInterval) * 1000;
    const t = window.setInterval(() => saleRef.current(), ms);
    return () => window.clearInterval(t);
  }, [s.autoSales, s.salesInterval]);

  // hotkey: "s" fires a sale (handy when screen-recording the ad)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement?.tagName;
      if (el === "INPUT" || el === "SELECT" || el === "TEXTAREA") return;
      if (e.key === "s" || e.key === "S") saleRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const total = s.totals[s.period];
  const ordersCount = s.orders[s.period];

  const series = useMemo(
    () => generateSeries(s.period, total, s.seed),
    [s.period, total, s.seed]
  );

  const sessions = Math.round(ordersCount / (s.conversion / 100));
  const aov = ordersCount > 0 ? total / ordersCount : 0;
  const tileSeed = s.seed + PERIOD_OFFSET[s.period];

  // seeded deltas — biased positive for an "up and to the right" ad look
  const deltas = useMemo(() => {
    const r = srng(s.seed * 13 + PERIOD_OFFSET[s.period]);
    const mk = () => Math.round(r() * 52 + 8); // +8..+60
    return { sessions: mk(), orders: mk(), conv: Math.round(r() * 22 + 3), aov: mk() };
  }, [s.seed, s.period]);

  const fulfillText =
    s.ordersToFulfill >= 50 ? "50+" : String(s.ordersToFulfill);

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) =>
    setS((p) => ({ ...p, [k]: v }));

  const setTotal = (v: number) =>
    setS((p) => ({ ...p, totals: { ...p.totals, [p.period]: v } }));
  const setOrders = (v: number) =>
    setS((p) => ({ ...p, orders: { ...p.orders, [p.period]: v } }));

  // sale-preset editor
  const addPreset = () =>
    setS((p) => ({ ...p, salePresets: [...p.salePresets, { amount: 0, items: 1 }] }));
  const removePreset = (i: number) =>
    setS((p) => ({ ...p, salePresets: p.salePresets.filter((_, idx) => idx !== i) }));
  const updatePreset = (i: number, key: keyof SalePreset, v: number) =>
    setS((p) => ({
      ...p,
      salePresets: p.salePresets.map((pr, idx) => (idx === i ? { ...pr, [key]: v } : pr)),
    }));

  const navItems = [
    { icon: (a: boolean) => <HomeIcon filled={a} />, label: "Home" },
    { icon: () => <OrdersIcon />, label: "Orders" },
    { icon: () => <ProductsIcon />, label: "Products" },
    { icon: () => <CustomersIcon />, label: "Customers" },
    { icon: () => <MoreIcon />, label: "More" },
  ];

  return (
    <div className={`stage${native ? " native" : ""}`}>
      <div className="app" data-theme={s.theme}>
        <div className="phone">
          {!native && <div className="notch" />}
          <div className="screen">
            {/* Status-bar band: in the browser it shows a fake clock/icons; on a
                real device it stays as empty reserved space so the phone's own
                clock, battery and wifi sit here instead of overlapping the app. */}
            <div className="statusbar">
              {!native && (
                <>
                  <span className="time">9:41</span>
                  <StatusIcons />
                </>
              )}
            </div>

            {/* header */}
            <div className="header">
              <div className="store-chip">
                <div className="store-ava">
                  {s.storeName.trim().charAt(0).toUpperCase() || "S"}
                </div>
                <span className="store-name">{s.storeName}</span>
                <ChevronDown size={17} />
              </div>
              <div className="spacer" />
              <button className="icon-btn bell-wrap" aria-label="Notifications">
                <BellIcon />
                <span className="bell-dot" />
              </button>
            </div>

            {/* scroll body */}
            <div className="body">
              <div className="segmented">
                {PERIODS.map((p) => (
                  <button
                    key={p.key}
                    className={`seg ${s.period === p.key ? "active" : ""}`}
                    onClick={() => set("period", p.key)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* hero sales card */}
              <div className="card sales-card">
                <p className="sales-label">Total sales</p>
                <p className="sales-value">{formatMoney(total, s.currency)}</p>
                <p className="sales-sub">{formatCount(ordersCount)} orders</p>
                <button className="view-btn">View dashboard</button>
                <div className="chart-wrap">
                  <BarChart
                    series={series}
                    barColor="var(--bar)"
                    gridColor="var(--grid)"
                    axisTextColor="var(--faint)"
                  />
                </div>
                <div className="fulfill">
                  <span className="fi">
                    <FulfillIcon />
                  </span>
                  <span className="ft">
                    <b>{fulfillText} orders</b> to fulfill
                  </span>
                  <span className="fc">
                    <ChevronRight />
                  </span>
                </div>
              </div>

              {/* metric tiles */}
              <div className="tiles">
                <Tile label="Sessions" value={formatCount(sessions)} delta={deltas.sessions} seed={tileSeed + 1} />
                <Tile label="Total orders" value={formatCount(ordersCount)} delta={deltas.orders} seed={tileSeed + 2} />
                <Tile
                  label="Conversion rate"
                  value={`${s.conversion.toFixed(2)}%`}
                  delta={deltas.conv}
                  seed={tileSeed + 3}
                />
                <Tile
                  label="Average order value"
                  value={formatMoney(aov, s.currency)}
                  delta={deltas.aov}
                  seed={tileSeed + 4}
                />
              </div>
            </div>

            {/* bottom nav — "More" (3 dots) opens the customize sheet */}
            <div className="nav">
              {navItems.map((n, i) => {
                const isMore = n.label === "More";
                const active = isMore ? sheet : tab === i && !sheet;
                return (
                  <button
                    key={n.label}
                    className={`nav-item ${active ? "active" : ""}`}
                    onClick={() => (isMore ? setSheet(true) : setTab(i))}
                  >
                    {n.icon(active)}
                    <span>{n.label}</span>
                  </button>
                );
              })}
            </div>
            {/* Home-indicator band: fake pill in the browser; on a real device it
                stays as empty reserved space for the phone's own home bar. */}
            <div className="home-indicator">{!native && <i />}</div>

            {/* settings sheet */}
            {sheet && (
              <div className="sheet-overlay" onClick={() => setSheet(false)}>
                <div className="sheet" onClick={(e) => e.stopPropagation()}>
                  <button className="sheet-close" onClick={() => setSheet(false)}>
                    <CloseIcon />
                  </button>
                  <div className="sheet-grab" />
                  <h3>Customize dashboard</h3>
                  <p className="sub">
                    Editing <b>{PERIODS.find((p) => p.key === s.period)?.label}</b>. Tweak the numbers, the graph follows.
                  </p>

                  <div className="field">
                    <label>Store name</label>
                    <input
                      type="text"
                      value={s.storeName}
                      onChange={(e) => set("storeName", e.target.value)}
                    />
                  </div>

                  <div className="row2">
                    <div className="field">
                      <label>Total sales ({s.currency})</label>
                      <input
                        type="number"
                        value={total}
                        min={0}
                        onChange={(e) => setTotal(Math.max(0, Number(e.target.value)))}
                      />
                    </div>
                    <div className="field">
                      <label>Orders</label>
                      <input
                        type="number"
                        value={ordersCount}
                        min={0}
                        onChange={(e) => setOrders(Math.max(0, Number(e.target.value)))}
                      />
                    </div>
                  </div>

                  <div className="row2">
                    <div className="field">
                      <label>Currency</label>
                      <select value={s.currency} onChange={(e) => set("currency", e.target.value)}>
                        {CURRENCIES.map((c) => (
                          <option key={c.code} value={c.symbol}>
                            {c.symbol} {c.code}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label>Conversion rate (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={s.conversion}
                        min={0}
                        onChange={(e) => set("conversion", Math.max(0, Number(e.target.value)))}
                      />
                    </div>
                  </div>

                  <div className="field">
                    <label>Orders to fulfill</label>
                    <input
                      type="number"
                      value={s.ordersToFulfill}
                      min={0}
                      onChange={(e) => set("ordersToFulfill", Math.max(0, Number(e.target.value)))}
                    />
                  </div>

                  <div className="field">
                    <label>Period</label>
                    <div className="seg-toggle">
                      {PERIODS.map((p) => (
                        <button
                          key={p.key}
                          className={s.period === p.key ? "on" : ""}
                          onClick={() => set("period", p.key)}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="field">
                    <label>Theme</label>
                    <div className="seg-toggle">
                      <button className={s.theme === "light" ? "on" : ""} onClick={() => set("theme", "light")}>
                        Light
                      </button>
                      <button className={s.theme === "dark" ? "on" : ""} onClick={() => set("theme", "dark")}>
                        Dark
                      </button>
                    </div>
                  </div>

                  <div className="sale-divider">
                    <span>Sale notifications</span>
                  </div>

                  <button className="trigger-sale-btn" onClick={triggerSale}>
                    <ShopifyLogo size={22} /> Trigger a sale — cha-ching 💰
                  </button>

                  <div className="preset-editor">
                    <div className="preset-head">
                      <span>Order presets</span>
                      <span className="preset-hint">picked at random per sale</span>
                    </div>
                    <div className="preset-cols">
                      <label>Amount</label>
                      <label>Items</label>
                      <span />
                    </div>
                    {s.salePresets.map((pr, i) => (
                      <div className="preset-row" key={i}>
                        <div className="preset-amount">
                          <span className="preset-cur">{s.currency}</span>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={pr.amount}
                            onChange={(e) =>
                              updatePreset(i, "amount", Math.max(0, Number(e.target.value)))
                            }
                          />
                        </div>
                        <input
                          className="preset-items"
                          type="number"
                          min={1}
                          value={pr.items}
                          onChange={(e) =>
                            updatePreset(i, "items", Math.max(1, Math.round(Number(e.target.value))))
                          }
                        />
                        <button
                          className="preset-del"
                          onClick={() => removePreset(i)}
                          disabled={s.salePresets.length <= 1}
                          aria-label="Remove preset"
                        >
                          <CloseIcon />
                        </button>
                      </div>
                    ))}
                    <button className="preset-add" onClick={addPreset}>
                      + Add amount
                    </button>
                  </div>

                  <div className="row2">
                    <div className="field">
                      <label>Auto sales</label>
                      <div className="seg-toggle">
                        <button className={s.autoSales ? "on" : ""} onClick={() => set("autoSales", true)}>
                          On
                        </button>
                        <button className={!s.autoSales ? "on" : ""} onClick={() => set("autoSales", false)}>
                          Off
                        </button>
                      </div>
                    </div>
                    <div className="field">
                      <label>Every (seconds)</label>
                      <input
                        type="number"
                        min={2}
                        value={s.salesInterval}
                        onChange={(e) => set("salesInterval", Math.max(2, Number(e.target.value)))}
                      />
                    </div>
                  </div>

                  <div className="row2">
                    <div className="field">
                      <label>Sound</label>
                      <div className="seg-toggle">
                        <button className={s.soundOn ? "on" : ""} onClick={() => set("soundOn", true)}>
                          On
                        </button>
                        <button className={!s.soundOn ? "on" : ""} onClick={() => set("soundOn", false)}>
                          Off
                        </button>
                      </div>
                    </div>
                    <div className="field">
                      <label>Live totals</label>
                      <div className="seg-toggle">
                        <button className={s.liveTick ? "on" : ""} onClick={() => set("liveTick", true)}>
                          On
                        </button>
                        <button className={!s.liveTick ? "on" : ""} onClick={() => set("liveTick", false)}>
                          Off
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="sale-divider">
                    <span>Dashboard</span>
                  </div>

                  <div className="sheet-actions">
                    <button onClick={() => set("seed", Math.floor(Math.random() * 100000))}>
                      <ShuffleIcon /> Shuffle graph
                    </button>
                    <button
                      className="primary"
                      onClick={() => setSheet(false)}
                    >
                      Done
                    </button>
                  </div>

                  <div className="sheet-actions" style={{ marginTop: 10 }}>
                    <button
                      onClick={() => {
                        setS(DEFAULTS);
                      }}
                    >
                      Reset to defaults
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
