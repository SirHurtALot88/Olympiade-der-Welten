import type { SortimentRow } from "./viewModel";

/**
 * Sortiment-Zeilen für den Browser (U2, Review 02.12.): ausgeblendete Zeilen (bei eBay beendet, von Hand ausgeblendet) machen über die
 * Hälfte aller Artikel aus und werden nicht mehr mitgeschickt, sondern bei Bedarf über /api/sortiment-hidden nachgeladen.
 * Alle Zähler, die früher im Browser über ALLE Zeilen gebildet wurden, entstehen hier auf dem Server aus der vollen Liste,
 * damit sich keine Zahl ändert. Doppelte (findDuplicateGroups) und alle Aufgaben-Zähler (taskCounts) ignorieren ausgeblendete Zeilen
 * ohnehin und rechnen im Browser mit den sichtbaren Zeilen dasselbe.
 */
export interface SortimentCounts {
  /** Nicht ausgeblendete Artikel („x von n Artikeln“). */
  total: number;
  /** Nicht ausgeblendet, in Billbee geführt und bei eBay nicht als beendet gemeldet. */
  active: number;
  /** Nicht ausgeblendet und nicht mehr in Billbee. */
  discontinued: number;
  ladenhueter: number;
  /** Ausgeblendete insgesamt. */
  hidden: number;
  /** Bei eBay beendet, in Billbee noch geführt (auch ausgeblendete: der Filter „Bei eBay beendet“ zeigt sie alle). */
  ended: number;
  /** Zeilen mit Lebenszyklus-Maßnahme (auch ausgeblendete, wie der Filter es zeigt). */
  life: number;
  /** Mindestens ein Artikel hat einen bestätigten Shop-Preis. */
  shopSynced: boolean;
  /** Mindestens ein Artikel ist laut Kampagnenbericht bei eBay aktiv. */
  campaignSynced: boolean;
  /** Irgendein Artikel hat Bestand (sonst wird der Bestandsfilter nicht angewendet). */
  stockKnown: boolean;
}

export function sortimentCounts(rows: ReadonlyArray<SortimentRow>): SortimentCounts {
  const c: SortimentCounts = { total: 0, active: 0, discontinued: 0, ladenhueter: 0, hidden: 0, ended: 0, life: 0, shopSynced: false, campaignSynced: false, stockKnown: false };
  for (const r of rows) {
    if (r.hidden) c.hidden++;
    else {
      c.total++;
      if (r.active && r.ebayActive !== false) c.active++;
      if (!r.active) c.discontinued++;
      if (r.articleClass === "ladenhueter") c.ladenhueter++;
    }
    if (r.ebayEndedAt && r.active) c.ended++;
    if (r.lifecycle) c.life++;
    if (r.ebayListed) c.shopSynced = true;
    if (r.ebayActive === true) c.campaignSynced = true;
    if (r.stock > 0) c.stockKnown = true;
  }
  return c;
}

/** Sichtbare Zeilen plus Zähler über alle Zeilen. */
export function splitSortimentForClient(rows: ReadonlyArray<SortimentRow>): { visible: SortimentRow[]; counts: SortimentCounts } {
  return { visible: rows.filter((r) => r.hidden !== true), counts: sortimentCounts(rows) };
}

/** Die ausgeblendeten Zeilen (für das Nachladen). */
export function hiddenSortimentRows(rows: ReadonlyArray<SortimentRow>): SortimentRow[] {
  return rows.filter((r) => r.hidden === true);
}
