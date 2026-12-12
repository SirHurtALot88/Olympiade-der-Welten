import { priceStep, recommendedVk, type PriceStepResult } from "../pricing/priceStep";
import { istLadenhueterZeile } from "./ladenhueter";
import type { SortimentRow } from "./viewModel";

type StepRow = Pick<SortimentRow, "listingVk" | "perMonth" | "stockMonthsCover" | "lifecycle" | "market" | "sortiment"> & Partial<Pick<SortimentRow, "lastSoldAt" | "windows" | "listedDays">>;

/** Der Preis-Schritt einer Sortiment-Zeile (+1, −1, halten). Eine Quelle für Preisrunde, Nachbestellen und Artikel: gezeigt = gebucht. */
export function rowPriceStep(row: StepRow): { price: number; recommended: number | null; step: PriceStepResult } | null {
  const price = row.listingVk;
  if (price == null || !(price > 0)) return null;
  const recommended = recommendedVk(row.market, price);
  // Anheben gesperrt (Chris, P6) bei Ladenhüter nach der einen Definition und in der Vorstufe (Lebenszyklus: Preis senken, Auslaufen, Auslisten); Senken ist erlaubt.
  const ladenhueter = (row.windows !== undefined && istLadenhueterZeile({ lastSoldAt: row.lastSoldAt, listedDays: row.listedDays, windows: row.windows })) || !!row.lifecycle || row.sortiment?.status === "preis_senken" || row.sortiment?.status === "auslaufen" || row.sortiment?.status === "auslisten";
  const step = priceStep({ price, recommended, ladenhueter, paceMonth: row.perMonth ?? null, coverMonths: row.stockMonthsCover });
  return { price, recommended, step };
}
