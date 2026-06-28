// Hand-drawn icon set for the Robinhood clone. All 24×24, stroke = currentColor
// so colour is driven entirely by the parent (white when a nav tab is active,
// grey otherwise). `filled` swaps the fill in for the active state.

type P = { size?: number; strokeWidth?: number; filled?: boolean };

const base = (size = 24) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  xmlns: "http://www.w3.org/2000/svg",
});

export const BellIcon = ({ size = 22, strokeWidth = 1.7, filled = false }: P) => (
  <svg {...base(size)}>
    <path
      d="M18 8.5a6 6 0 1 0-12 0c0 5-2 6.5-2 6.5h16s-2-1.5-2-6.5Z"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill={filled ? "currentColor" : "none"}
    />
    <path
      d="M10.3 19a2 2 0 0 0 3.4 0"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const SearchIcon = ({ size = 22, strokeWidth = 1.9 }: P) => (
  <svg {...base(size)}>
    <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth={strokeWidth} />
    <path d="m20 20-3.6-3.6" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const ChevronRight = ({ size = 20, strokeWidth = 1.8 }: P) => (
  <svg {...base(size)}>
    <path
      d="m9 6 6 6-6 6"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// ⊕ add button next to the "Stocks" heading.
export const PlusCircle = ({ size = 20, strokeWidth = 1.7 }: P) => (
  <svg {...base(size)}>
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth={strokeWidth} />
    <path d="M12 8v8M8 12h8" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const CloseIcon = ({ size = 22, strokeWidth = 2 }: P) => (
  <svg {...base(size)}>
    <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
  </svg>
);

export const ShuffleIcon = ({ size = 18, strokeWidth = 1.8 }: P) => (
  <svg {...base(size)}>
    <path
      d="M4 7h3l10 10h3M4 17h3l3-3M14 7h6m0 0-2.5-2.5M20 7l-2.5 2.5M20 17l-2.5 2.5M20 17l-2.5-2.5"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// Gear that sits at the end of the time-period row and opens the customize sheet.
export const GearIcon = ({ size = 20, strokeWidth = 1.7 }: P) => (
  <svg {...base(size)}>
    <circle cx="12" cy="12" r="3.1" stroke="currentColor" strokeWidth={strokeWidth} />
    <path
      d="M12 2.6v2.2M12 19.2v2.2M4.4 4.4l1.6 1.6M18 18l1.6 1.6M2.6 12h2.2M19.2 12h2.2M4.4 19.6l1.6-1.6M18 6l1.6-1.6"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
  </svg>
);

// Filled star for the gold "Try Gold" chip.
export const StarIcon = ({ size = 15 }: P) => (
  <svg {...base(size)}>
    <path
      d="M12 2.5l2.9 5.9 6.5.95-4.7 4.58 1.1 6.47L12 17.9l-5.8 3.05 1.1-6.47-4.7-4.58 6.5-.95L12 2.5Z"
      fill="currentColor"
    />
  </svg>
);

/* ---------- bottom-nav glyphs (icon-only) ---------- */

// Investing — an upward line chart with an arrow head.
export const NavInvesting = ({ size = 26, filled = false }: P) => (
  <svg {...base(size)}>
    <path
      d="M3 16.5l4.7-4.7 3 3 5.8-6"
      stroke="currentColor"
      strokeWidth={filled ? 2.4 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M14 8.8h3.5v3.4"
      stroke="currentColor"
      strokeWidth={filled ? 2.4 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// Crypto — a coin (ring with an inner mark).
export const NavCrypto = ({ size = 26 }: P) => (
  <svg {...base(size)}>
    <circle cx="12" cy="12" r="8.4" stroke="currentColor" strokeWidth={1.9} />
    <path d="M12 7.5v9M9.6 9.6h3.4a1.9 1.9 0 0 1 0 3.8H9.6h3.6a1.9 1.9 0 0 1 0 3.8H9.6" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// Robinhood "atom" — two crossed orbits with a nucleus.
export const NavAtom = ({ size = 26 }: P) => (
  <svg {...base(size)}>
    <ellipse cx="12" cy="12" rx="10" ry="4.2" stroke="currentColor" strokeWidth={1.8} transform="rotate(45 12 12)" />
    <ellipse cx="12" cy="12" rx="10" ry="4.2" stroke="currentColor" strokeWidth={1.8} transform="rotate(-45 12 12)" />
    <circle cx="12" cy="12" r="1.7" fill="currentColor" />
  </svg>
);

// Spending / cash — stacked cards.
export const NavWallet = ({ size = 26 }: P) => (
  <svg {...base(size)}>
    <rect x="2.4" y="8.6" width="15.2" height="10" rx="2.2" stroke="currentColor" strokeWidth={1.8} />
    <path d="M6.4 8.6V6.4a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-1.4" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
    <path d="M2.6 12.2h15" stroke="currentColor" strokeWidth={1.6} />
  </svg>
);

// Account — a plain person silhouette.
export const NavAccount = ({ size = 26 }: P) => (
  <svg {...base(size)}>
    <circle cx="12" cy="8.4" r="3.9" stroke="currentColor" strokeWidth={1.9} />
    <path d="M4.5 20c0-4.1 3.4-7 7.5-7s7.5 2.9 7.5 7" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" />
  </svg>
);
