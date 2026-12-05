import { dayKey } from "../orders/days";
import { reportDays } from "./roas";
import type { PeriodStats } from "./step";

/** Ein Bericht mit der Zeile eines Angebots (Schnappschuss). */
export interface OfferPeriod {
  periodStart: Date;
  periodEnd: Date;
  adImpressions: number;
  adSold: number;
  organicSold: number;
}

const stats = (p: OfferPeriod): PeriodStats => ({
  days: reportDays(p.periodStart, p.periodEnd),
  adImpressions: p.adImpressions,
  adSold: p.adSold,
  organicSold: p.organicSold,
  periodStart: dayKey(p.periodStart.toISOString()),
});

/**
 * Wählt für einen Satz die passenden Berichte: `current` ist der neueste Bericht, dessen Zeitraum NACH dem Satzdatum beginnt (nur dann gehören die Zahlen
 * zum Satz); `before` der neueste Bericht, der vor der Änderung endete (Stand vor der Änderung). Ohne Satzdatum zählt jeder Bericht, `before` entfällt.
 * `periods`: die Berichtszeilen des Angebots, beliebige Reihenfolge.
 */
export function pickPeriods(periods: OfferPeriod[], rateSinceDay: string | null): { current: PeriodStats | null; before: PeriodStats | null } {
  const desc = [...periods].sort((a, b) => b.periodEnd.getTime() - a.periodEnd.getTime());
  if (rateSinceDay === null) return { current: desc[0] ? stats(desc[0]) : null, before: null };
  const cur = desc.find((p) => dayKey(p.periodStart.toISOString()) >= rateSinceDay);
  const bef = desc.find((p) => dayKey(p.periodEnd.toISOString()) <= rateSinceDay);
  return { current: cur ? stats(cur) : null, before: bef ? stats(bef) : null };
}
