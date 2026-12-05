import { priceStep, recommendedVk, type PriceStepResult } from "../pricing/priceStep";
import type { SortimentRow } from "./viewModel";

type StepRow = Pick<SortimentRow, "listingVk" | "perMonth" | "stockMonthsCover" | "lifecycle" | "market" | "sortiment">;

/** Der Preis-Schritt einer Sortiment-Zeile (+1, −1, halten). Eine Quelle für Preisrunde, Nachbestellen und Artikel: gezeigt = gebucht. */
export function rowPriceStep(row: StepRow): { price: number; recommended: number | null; step: PriceStepResult } | null {
  const price = row.listingVk;
  if (price == null || !(price > 0)) return null;
  const recommended = recommendedVk(row.market);
  const ladenhueter = !!row.lifecycle || row.sortiment?.status === "preis_senken" || row.sortiment?.status === "auslaufen" || row.sortiment?.status === "auslisten";
  const step = priceStep({ price, recommended, ladenhueter, paceMonth: row.perMonth ?? null, coverMonths: row.stockMonthsCover });
  return { price, recommended, step };
}
