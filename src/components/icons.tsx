type P = { size?: number; className?: string; strokeWidth?: number };

const base = (size = 24) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  xmlns: "http://www.w3.org/2000/svg",
});

export const BellIcon = ({ size = 22, strokeWidth = 1.7 }: P) => (
  <svg {...base(size)}>
    <path
      d="M18 8.5a6 6 0 1 0-12 0c0 5-2 6.5-2 6.5h16s-2-1.5-2-6.5Z"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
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

export const SearchIcon = ({ size = 22, strokeWidth = 1.8 }: P) => (
  <svg {...base(size)}>
    <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth={strokeWidth} />
    <path
      d="m20 20-3.6-3.6"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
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

export const ChevronDown = ({ size = 18, strokeWidth = 1.8 }: P) => (
  <svg {...base(size)}>
    <path
      d="m6 9 6 6 6-6"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// tray with down arrow — "orders to fulfill"
export const FulfillIcon = ({ size = 22, strokeWidth = 1.7 }: P) => (
  <svg {...base(size)}>
    <path
      d="M4 14v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12 4v8m0 0 3-3m-3 3-3-3"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const HomeIcon = ({ size = 24, filled = false }: P & { filled?: boolean }) => (
  <svg {...base(size)}>
    <path
      d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1v-8.5Z"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinejoin="round"
      fill={filled ? "currentColor" : "none"}
    />
  </svg>
);

export const OrdersIcon = ({ size = 24, filled = false }: P & { filled?: boolean }) => (
  <svg {...base(size)}>
    <path
      d="M6 8h12l-1 11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1L6 8Z"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinejoin="round"
      fill={filled ? "currentColor" : "none"}
    />
    <path
      d="M9 9V7a3 3 0 0 1 6 0v2"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
    />
  </svg>
);

export const ProductsIcon = ({ size = 24, filled = false }: P & { filled?: boolean }) => (
  <svg {...base(size)}>
    <path
      d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Z"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinejoin="round"
      fill={filled ? "currentColor" : "none"}
    />
    <path d="M4 7.5 12 12l8-4.5M12 12v9" stroke="currentColor" strokeWidth={1.7} strokeLinejoin="round" />
  </svg>
);

export const CustomersIcon = ({ size = 24, filled = false }: P & { filled?: boolean }) => (
  <svg {...base(size)}>
    <circle cx="12" cy="8" r="3.4" stroke="currentColor" strokeWidth={1.7} fill={filled ? "currentColor" : "none"} />
    <path
      d="M5.5 19a6.5 6.5 0 0 1 13 0"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      fill={filled ? "currentColor" : "none"}
    />
  </svg>
);

export const MoreIcon = ({ size = 24 }: P) => (
  <svg {...base(size)}>
    <circle cx="5" cy="12" r="1.7" fill="currentColor" />
    <circle cx="12" cy="12" r="1.7" fill="currentColor" />
    <circle cx="19" cy="12" r="1.7" fill="currentColor" />
  </svg>
);

export const GearIcon = ({ size = 22, strokeWidth = 1.7 }: P) => (
  <svg {...base(size)}>
    <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth={strokeWidth} />
    <path
      d="M12 2.5v2M12 19.5v2M4.5 4.5l1.4 1.4M18.1 18.1l1.4 1.4M2.5 12h2M19.5 12h2M4.5 19.5l1.4-1.4M18.1 5.9l1.4-1.4"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
    />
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

// Full-colour Shopify app icon: green rounded tile + white shopping bag + green "S".
export const ShopifyLogo = ({ size = 40 }: P) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Shopify">
    <defs>
      <linearGradient id="shopTile" x1="24" y1="1" x2="24" y2="47" gradientUnits="userSpaceOnUse">
        <stop stopColor="#95BF47" />
        <stop offset="1" stopColor="#5E8E3E" />
      </linearGradient>
    </defs>
    <rect width="48" height="48" rx="11" fill="url(#shopTile)" />
    {/* handle */}
    <path d="M19.3 17.2 V14.4 a4.7 4.7 0 0 1 9.4 0 V17.2" stroke="#fff" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    {/* bag body */}
    <path d="M15.2 17.1 h17.6 l-1.28 19.9 a2.9 2.9 0 0 1 -2.9 2.7 H19.38 a2.9 2.9 0 0 1 -2.9 -2.7 Z" fill="#fff" />
    {/* green "S" */}
    <path
      d="M27.2 23.7 C25.7 22.3 22.2 21.8 20.9 23.9 C19.6 26 21.9 27.3 24.1 28.1 C26.3 28.9 28.5 30.3 27.2 32.4 C25.9 34.5 22.4 34 21 32.6"
      stroke="#5E8E3E"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </svg>
);

// Monochrome white shopping-bag silhouette — status bar / Android small icon.
export const ShopifyBagGlyph = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M9.55 8.45 V7.05 a2.45 2.45 0 0 1 4.9 0 V8.45" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M7.55 8.4 h8.9 l-0.64 10.5 a1.5 1.5 0 0 1 -1.5 1.4 H9.69 a1.5 1.5 0 0 1 -1.5 -1.4 Z" />
  </svg>
);
