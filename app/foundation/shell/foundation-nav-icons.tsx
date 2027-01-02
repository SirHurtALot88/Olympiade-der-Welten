import type { ReactNode } from "react";

import type { FoundationNavGroup } from "@/lib/foundation/foundation-nav-config";

/** Symbole der sechs Menübereiche und des Zahnrads (24er-Raster, eine Strichstärke, `currentColor`), wie in der Skizze vom 2.1. */
const PFADE: Record<FoundationNavGroup["id"], ReactNode> = {
  today: <path d="M3 11l9-7 9 7M6 9.5V20h12V9.5" />,
  matchday: (
    <>
      <ellipse cx="12" cy="12" rx="9" ry="6" />
      <rect x="8" y="9.5" width="8" height="5" rx="2" />
    </>
  ),
  squad: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 19c0-4 3-6 6-6s6 2 6 6M16 6a3 3 0 010 5M17 13.5c2.5.6 4 2.5 4 5.5" />
    </>
  ),
  market: <path d="M4 9h15l-4-4M20 15H5l4 4" />,
  club: <path d="M4 20V9l8-5 8 5v11zM9 20v-6h6v6" />,
  league: <path d="M5 20v-7h4v7M10 20V5h4v15M15 20v-10h4v10" />,
  system: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2 2M16.4 16.4l2 2M5.6 18.4l2-2M16.4 7.6l2-2" />
    </>
  ),
};

export function FoundationAreaIcon({ areaId }: { areaId: FoundationNavGroup["id"] }) {
  return (
    <svg className="oly-menue-symbol" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {PFADE[areaId]}
    </svg>
  );
}
