import type { CampaignReport, CampaignRow } from "../traffic/campaign";
import type { TrafficListing } from "./analytics";
import type { AdListingRow } from "./marketing";
import type { EbayListing } from "./trading";

/**
 * Baut aus den drei eBay-Quellen denselben `CampaignReport` wie der CSV-Import (P8b, Chris 05.12.2026):
 * Anzeigenbericht (Marketing API), Traffic gesamt (Analytics API), aktive Angebote mit Preis und Bestand (GetMyeBaySelling)
 * und die eigenen Verkaeufe aus `Sale`. Reine Rechnung ohne Datenbank und ohne Netz.
 * Organisch = gesamt minus Anzeigen, nie negativ.
 */

export interface CampaignApiInput {
  periodStart: Date;
  periodEnd: Date;
  /** Aktive Angebote bei eBay (Preis, Bestand, Titel). */
  listings: EbayListing[];
  ads: AdListingRow[];
  traffic: TrafficListing[];
  /** Verkaufte Stueck je eBay-Artikelnummer im Zeitraum (aus `Sale`); null = nicht verfuegbar, dann zaehlt `TRANSACTION` aus dem Traffic. */
  salesByItem: Map<string, number> | null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const nonNeg = (n: number) => (n > 0 ? n : 0);

export function buildCampaignFromApi(input: CampaignApiInput): CampaignReport {
  const listing = new Map(input.listings.map((l) => [l.itemId, l]));
  const ads = new Map(input.ads.map((a) => [a.itemId, a]));
  const traffic = new Map(input.traffic.map((t) => [t.itemId, t]));
  const ids = new Set<string>([...listing.keys(), ...ads.keys()]);
  const rows: CampaignRow[] = [];
  for (const itemId of ids) {
    const l = listing.get(itemId);
    const a = ads.get(itemId);
    const t = traffic.get(itemId);
    const adImpressions = a?.impressions ?? 0;
    const adClicks = a?.clicks ?? 0;
    const adSold = a?.sold ?? 0;
    const totalSold = input.salesByItem ? (input.salesByItem.get(itemId) ?? 0) : (t?.transactions ?? 0);
    rows.push({
      itemId,
      title: l?.title ?? "",
      // Nicht (mehr) in der Liste der aktiven Angebote = beendet; die Anzeigengebuehr ist trotzdem angefallen.
      active: !!l,
      status: l ? "Aktiv" : "Beendet",
      price: l?.price ?? null,
      stock: l?.quantity ?? null,
      adImpressions,
      adClicks,
      adSold,
      organicSold: nonNeg(totalSold - adSold),
      organicClicks: nonNeg((t?.views ?? 0) - adClicks),
      organicImpressions: nonNeg((t?.impressions ?? 0) - adImpressions),
      adRevenue: round2(a?.revenue ?? 0),
      adFees: round2(a?.fees ?? 0),
    });
  }
  return { periodStart: input.periodStart, periodEnd: input.periodEnd, rows };
}
