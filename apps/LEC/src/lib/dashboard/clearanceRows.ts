import { assessClearance, CLEARANCE, type ClearanceItem } from "./clearance";
import type { SortimentRow } from "./viewModel";

type ClearRow = Pick<SortimentRow, "articleId" | "nameRaw" | "active" | "hidden" | "stock" | "ek" | "currentEk" | "listingVk" | "market" | "lastSoldAt" | "windows">;

export interface AbverkaufZeile extends ClearanceItem {
  articleId: string;
  name: string;
  ek: number;
  price: number;
  marketValue: number | null;
  daysSinceSale: number | null;
}

/** Tage seit dem letzten Verkauf; null = nie verkauft. Fehlt der Zeitpunkt, aber es gab Verkäufe, entscheidet das 365-Tage-Fenster. */
export function daysSinceSaleOf(r: Pick<SortimentRow, "lastSoldAt" | "windows">, now: Date): number | null {
  if (r.lastSoldAt) return Math.floor((now.getTime() - new Date(r.lastSoldAt).getTime()) / 86_400_000);
  if ((r.windows["365"]?.qty ?? 0) > 0) return 0;
  if ((r.windows.all?.qty ?? 0) > 0) return CLEARANCE.staleDays + 1;
  return null;
}

/** Die Abverkaufsliste: Ladenhüter mit Bestand und Vorschlag, größtes gebundenes Geld zuerst. */
export function buildAbverkauf(rows: ClearRow[], now: Date): AbverkaufZeile[] {
  const out: AbverkaufZeile[] = [];
  for (const r of rows) {
    const ek = r.currentEk != null && r.currentEk > 0 ? r.currentEk : r.ek;
    const price = r.listingVk ?? 0;
    const marketValue = r.market?.value != null && r.market.value > 0 ? r.market.value : null;
    const daysSinceSale = daysSinceSaleOf(r, now);
    const item = assessClearance({ active: r.active, hidden: !!r.hidden, stock: r.stock, ek, price, marketValue, daysSinceSale });
    if (item) out.push({ ...item, articleId: r.articleId, name: r.nameRaw, ek, price, marketValue, daysSinceSale });
  }
  return out.sort((a, b) => b.bound - a.bound);
}
