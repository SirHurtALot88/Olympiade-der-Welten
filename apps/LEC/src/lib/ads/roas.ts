/**
 * ROAS-Verlauf aus den Berichts-Schnappschüssen (Chris, 05.12.2026): Anzeigenumsatz ÷ Anzeigengebühr je Bericht, dazu gemessener Satz,
 * Anteil der Anzeigenverkäufe, Impressionen und Tempo. Bei Basis-Anzeigen ist der ROAS fast 100 ÷ Satz und sagt wenig; aussagekräftiger ist das
 * Tempo bei sinkendem Satz. Premium- und externe Anzeigen kosten je Klick bzw. extern und werden nur mitgetrackt (aus dem Verkaufsbericht).
 */

export interface AdReportSummary {
  id: string;
  periodStart: Date;
  periodEnd: Date;
  adImpressions: number;
  adClicks: number;
  adSold: number;
  organicSold: number;
  adRevenue: number;
  adFees: number;
  organicImpressions: number;
  measuredAdRate: number | null;
}

/** Verkaufsbericht (Gebühren je Angebot, summiert je Import) für den Abgleich der übrigen Anzeigenarten. */
export interface ListingFactBatch {
  reportFrom: Date;
  reportTo: Date;
  adFeesPremium: number;
  adFeesExternal: number;
}

export interface RoasRow {
  id: string;
  periodStart: Date;
  periodEnd: Date;
  days: number;
  adRevenue: number;
  adFees: number;
  /** Anzeigenumsatz ÷ Gebühr; null ohne Gebühr. */
  roas: number | null;
  measuredAdRate: number | null;
  /** Anteil der Anzeigenverkäufe an allen Verkäufen (Anzeige + organisch); null ohne Verkäufe. */
  adShare: number | null;
  adImpressions: number;
  organicImpressions: number;
  /** Anzeigenverkäufe je Tag. */
  adTempo: number;
  /** Alle Verkäufe (Anzeige + organisch) je Tag. */
  totalTempo: number;
  /** Premium- und externe Anzeigenkosten aus dem Verkaufsbericht, der diesen Zeitraum am stärksten überlappt; null = keiner dabei. */
  other: { premium: number; external: number; from: Date; to: Date } | null;
}

const DAY = 86_400_000;
export const reportDays = (start: Date, end: Date): number => Math.max(1, Math.round((end.getTime() - start.getTime()) / DAY) + 1);

/** Der Verkaufsbericht, der den Zeitraum am stärksten überlappt; ohne Überlappung null. */
export function overlappingFacts(start: Date, end: Date, batches: ListingFactBatch[]): RoasRow["other"] {
  let best: { b: ListingFactBatch; overlap: number } | null = null;
  for (const b of batches) {
    const overlap = Math.min(end.getTime(), b.reportTo.getTime()) - Math.max(start.getTime(), b.reportFrom.getTime());
    if (overlap > 0 && (!best || overlap > best.overlap)) best = { b, overlap };
  }
  if (!best) return null;
  return { premium: best.b.adFeesPremium, external: best.b.adFeesExternal, from: best.b.reportFrom, to: best.b.reportTo };
}

/** Verlauf, neuester Bericht zuerst. */
export function buildRoasHistory(reports: AdReportSummary[], facts: ListingFactBatch[]): RoasRow[] {
  return [...reports]
    .sort((a, b) => b.periodEnd.getTime() - a.periodEnd.getTime())
    .map((r) => {
      const days = reportDays(r.periodStart, r.periodEnd);
      const all = r.adSold + r.organicSold;
      return {
        id: r.id,
        periodStart: r.periodStart,
        periodEnd: r.periodEnd,
        days,
        adRevenue: r.adRevenue,
        adFees: r.adFees,
        roas: r.adFees > 0 ? r.adRevenue / r.adFees : null,
        measuredAdRate: r.measuredAdRate,
        adShare: all > 0 ? r.adSold / all : null,
        adImpressions: r.adImpressions,
        organicImpressions: r.organicImpressions,
        adTempo: r.adSold / days,
        totalTempo: all / days,
        other: overlappingFacts(r.periodStart, r.periodEnd, facts),
      };
    });
}
