import { useEffect, useMemo, useRef, useState } from "react";
import BarChart from "./components/BarChart";
import { generateSeries, type Period } from "./lib/series";
import { formatMoney, formatCount, formatDelta, CURRENCIES } from "./lib/format";
import { fireNativeSale, initNativeNotifications } from "./lib/native";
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
};

type Sale = { id: number; orderNo: string; amount: number };

const round2 = (n: number) => Math.round(n * 100) / 100;

// realistic single-order amount, skewed toward smaller orders with the odd big one
function realisticSaleAmount(): number {
  const v = 14 + Math.pow(Math.random(), 1.9) * 300; // ~14..314
  const endings = [0, 0, 0, 0.5, 0.95, 0.99];
  return Math.floor(v) + endings[Math.floor(Math.random() * endings.length)];
}

const PERIODS: { key: Period; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
];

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
  const [s, setS] = useState<Settings>(loadSettings);
  const [sheet, setSheet] = useState(false);
  const [tab, setTab] = useState(0);
  const [controlsHidden, setControlsHidden] = useState(false);
  const [hint, setHint] = useState(false);
  const [notif, setNotif] = useState<Sale | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const dismissRef = useRef<number | undefined>(undefined);
  const orderSeqRef = useRef<number>(1043);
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

  // fire one Shopify-style sale: banner + sound + (optional) live dashboard bump + native push
  const triggerSale = () => {
    const amount = realisticSaleAmount();
    orderSeqRef.current += 1;
    const orderNo = `#${orderSeqRef.current}`;
    const id = Date.now();

    setNotif({ id, orderNo, amount });
    playChaChing();

    if (s.liveTick) {
      setS((p) => ({
        ...p,
        totals: { ...p.totals, [p.period]: round2(p.totals[p.period] + amount) },
        orders: { ...p.orders, [p.period]: p.orders[p.period] + 1 },
      }));
    }

    // real Android notification (no-op on web)
    fireNativeSale(
      "Cha-ching! You made a sale 💰",
      `${s.storeName} · Order ${orderNo} · ${formatMoney(amount, s.currency)}`
    );

    if (dismissRef.current) window.clearTimeout(dismissRef.current);
    dismissRef.current = window.setTimeout(
      () => setNotif((n) => (n && n.id === id ? null : n)),
      5200
    );
  };
  saleRef.current = triggerSale; // keep the interval/hotkey pointed at the latest closure

  // auto sales loop
  useEffect(() => {
    if (!s.autoSales) return;
    const ms = Math.max(2, s.salesInterval) * 1000;
    const t = window.setInterval(() => saleRef.current(), ms);
    return () => window.clearInterval(t);
  }, [s.autoSales, s.salesInterval]);

  // hotkeys: "h" hide controls · "s" fire a sale (handy when screen-recording)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement?.tagName;
      if (el === "INPUT" || el === "SELECT" || el === "TEXTAREA") return;
      if (e.key === "h" || e.key === "H") setControlsHidden((v) => !v);
      if (e.key === "s" || e.key === "S") saleRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const hideControls = () => {
    setSheet(false);
    setControlsHidden(true);
    setHint(true);
    window.setTimeout(() => setHint(false), 3600);
  };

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

  const navItems = [
    { icon: (a: boolean) => <HomeIcon filled={a} />, label: "Home" },
    { icon: () => <OrdersIcon />, label: "Orders" },
    { icon: () => <ProductsIcon />, label: "Products" },
    { icon: () => <CustomersIcon />, label: "Customers" },
    { icon: () => <MoreIcon />, label: "More" },
  ];

  return (
    <div className="stage">
      <div className="app" data-theme={s.theme}>
        <div className="phone">
          <div className="notch" />
          <div className="screen">
            {/* Shopify sale heads-up notification */}
            {notif && (
              <div className="push" onClick={() => setNotif(null)} role="status">
                <span className="push-ic">
                  <ShopifyLogo size={38} />
                </span>
                <div className="push-main">
                  <div className="push-head">
                    <span className="push-app">Shopify</span>
                    <span className="push-sep">·</span>
                    <span className="push-time">now</span>
                  </div>
                  <div className="push-title">Cha-ching! You made a sale 💰</div>
                  <div className="push-body">
                    Order {notif.orderNo} · {formatMoney(notif.amount, s.currency)}
                  </div>
                </div>
              </div>
            )}

            {/* status bar */}
            <div className="statusbar">
              <span className="time">9:41</span>
              <StatusIcons />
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
              {/* customize entry point — plain text link, not part of the real UI */}
              {!controlsHidden && (
                <button className="customize-link" onClick={() => setSheet(true)} aria-label="Customize">
                  Customize
                </button>
              )}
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

            {/* bottom nav */}
            <div className="nav">
              {navItems.map((n, i) => (
                <button
                  key={n.label}
                  className={`nav-item ${tab === i ? "active" : ""}`}
                  onClick={() => setTab(i)}
                >
                  {n.icon(tab === i)}
                  <span>{n.label}</span>
                </button>
              ))}
            </div>
            <div className="home-indicator">
              <i />
            </div>

            {controlsHidden && (
              <button
                className="restore-hotspot"
                onClick={() => setControlsHidden(false)}
                aria-label="Show controls"
              />
            )}
            {hint && (
              <div className="hint-toast">
                Controls hidden · press <b>H</b> or tap the corner to show
              </div>
            )}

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
                  <button className="hide-controls-btn" onClick={hideControls}>
                    Hide button for a clean screenshot
                  </button>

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
