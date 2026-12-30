import type { SortimentRow } from "./viewModel";
import { findDuplicateGroups } from "./board";
import { taskCounts, type TaskKey } from "./tasks";
import { istAuslistAusgeblendet } from "./auslisten";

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

/**
 * Ruhende Zeilen (Chris 12.12.2026: „das erste Laden dauert sehr lange“): ausgelaufen (nicht mehr in Billbee), ohne Bestand, ohne Markierung,
 * ohne festgehaltene Fenster und ohne Lebenszyklus-Maßnahme. Das ist über die Hälfte des Sortiments; die Liste zeigt sie nur mit „Ausgelaufene“
 * (oder per Direktlink), und in keinen Zähler der Seite gehen sie anders ein als über `dupGroups`/`taskCounts`, die hier auf dem Server entstehen.
 */
export const istRuhend = (r: SortimentRow, now: number = Date.now()): boolean =>
  r.hidden !== true && ((!r.active && r.stock <= 0 && !r.delistMarkedAt && r.windowsFixed !== true && !r.lifecycle) || istAuslistAusgeblendet(r, now));

/** Sichtbare Zeilen (ohne ausgeblendete und ruhende) plus Zähler, Doppelte und Aufgaben-Zähler über alle Zeilen. */
export function splitSortimentForClient(rows: ReadonlyArray<SortimentRow>): {
  visible: SortimentRow[];
  counts: SortimentCounts;
  dupGroups: Record<string, string>;
  tasks: Record<TaskKey, number>;
  ruhend: number;
} {
  const nichtAusgeblendet = rows.filter((r) => r.hidden !== true);
  const dup = findDuplicateGroups(nichtAusgeblendet);
  const now = Date.now();
  const visible = nichtAusgeblendet.filter((r) => !istRuhend(r, now));
  return {
    visible,
    counts: sortimentCounts(rows),
    dupGroups: Object.fromEntries(dup),
    tasks: taskCounts(nichtAusgeblendet, new Set(dup.keys())),
    ruhend: nichtAusgeblendet.length - visible.length,
  };
}

/** Die ruhenden Zeilen (für das Nachladen bei „Ausgelaufene“). */
export function ruhendeSortimentRows(rows: ReadonlyArray<SortimentRow>): SortimentRow[] {
  const now = Date.now();
  return rows.filter((r) => istRuhend(r, now));
}

/** Die ausgeblendeten Zeilen (für das Nachladen). */
export function hiddenSortimentRows(rows: ReadonlyArray<SortimentRow>): SortimentRow[] {
  return rows.filter((r) => r.hidden === true);
}

/**
 * Zeile für die Liste im Browser: ohne die Felder, die nur der Artikel-Drawer liest (`ranks`, `today.heute`; Stand der Prüfung 29.12.2026,
 * zusammen rund 10 % der Seitengröße). Der Drawer holt sie beim Öffnen aus /api/sortiment-row. Kein Wert wird gerundet oder verändert.
 */
export function zeileFuerListe(r: SortimentRow): SortimentRow {
  const { ranks: _ranks, ...rest } = r;
  if (!rest.today?.heute) return rest;
  const { heute: _heute, ...today } = rest.today;
  return { ...rest, today };
}
