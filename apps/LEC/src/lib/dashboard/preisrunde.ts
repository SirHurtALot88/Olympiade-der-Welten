import { rowPriceStep } from "./rowPriceStep";
import type { StepAction } from "../pricing/priceStep";
import type { SortimentRow } from "./viewModel";

/**
 * Preisrunde (Plan P6): alle aktiven Artikel mit Bestand, bei denen der 1-€-Schritt nicht „halten“ ist, als Liste zum Abarbeiten
 * (Billbee bleibt der Ort der Preisänderung). Eigener Weg, nicht über die Aufgaben-Reiter (tasks.ts).
 */
export interface PreisrundeZeile {
  articleId: string;
  name: string;
  billbeeId: string | null;
  ebayItemId: string | null;
  alt: number;
  neu: number;
  action: Exclude<StepAction, "halten">;
  recommended: number | null;
  reason: string;
  stock: number;
}

type RundeRow = Pick<SortimentRow, "articleId" | "nameRaw" | "active" | "hidden" | "stock" | "ebayItemId" | "listingVk" | "perMonth" | "stockMonthsCover" | "lifecycle" | "market" | "sortiment">;

export function buildPreisrunde(rows: RundeRow[], billbeeIds: ReadonlyMap<string, string | null>): PreisrundeZeile[] {
  const out: PreisrundeZeile[] = [];
  for (const r of rows) {
    if (!r.active || r.hidden || r.stock <= 0) continue;
    const ps = rowPriceStep(r);
    if (!ps || ps.step.action === "halten") continue;
    out.push({ articleId: r.articleId, name: r.nameRaw, billbeeId: billbeeIds.get(r.articleId) ?? null, ebayItemId: r.ebayItemId, alt: ps.price, neu: ps.step.newPrice, action: ps.step.action, recommended: ps.recommended, reason: ps.step.reason, stock: r.stock });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, "de"));
}
