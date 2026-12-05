import { assessClearance, type ClearanceItem } from "./clearance";
import { ekOrMarketOf } from "./kennzahlen";
import { tageSeitVerkaufVonZeile } from "./ladenhueter";
import type { SortimentRow } from "./viewModel";

type ClearRow = Pick<SortimentRow, "articleId" | "nameRaw" | "active" | "hidden" | "stock" | "ek" | "currentEk" | "listingVk" | "market" | "lastSoldAt" | "windows" | "listedDays">;

export interface AbverkaufZeile extends ClearanceItem {
  articleId: string;
  name: string;
  ek: number;
  /** Kein EK hinterlegt: der Cardmarket-Marktwert gilt als EK (Chris, 03.12.), `bound` ist dann geschätzt. */
  ekGeschaetzt: boolean;
  price: number;
  marketValue: number | null;
  daysSinceSale: number | null;
}

/** Tage seit dem letzten Verkauf; null = nie verkauft. Eine Quelle in `ladenhueter.ts`. */
export const daysSinceSaleOf = tageSeitVerkaufVonZeile;

/** Die Abverkaufsliste: Ladenhüter mit Bestand und Vorschlag, größtes gebundenes Geld zuerst. Gebunden = Bestand × EK oder, ohne EK, × Marktwert (wie das Kapital-Panel). */
export function buildAbverkauf(rows: ClearRow[], now: Date): AbverkaufZeile[] {
  const out: AbverkaufZeile[] = [];
  for (const r of rows) {
    const e = ekOrMarketOf(r);
    const price = r.listingVk ?? 0;
    const marketValue = r.market?.value != null && r.market.value > 0 ? r.market.value : null;
    const daysSinceSale = tageSeitVerkaufVonZeile(r, now);
    const item = assessClearance({ active: r.active, hidden: !!r.hidden, stock: r.stock, ek: e.ek, price, marketValue, daysSinceSale, listedDays: r.listedDays ?? null });
    if (item) out.push({ ...item, articleId: r.articleId, name: r.nameRaw, ek: e.ek, ekGeschaetzt: e.estimated, price, marketValue, daysSinceSale });
  }
  return out.sort((a, b) => b.bound - a.bound);
}
