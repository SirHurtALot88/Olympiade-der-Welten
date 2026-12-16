/**
 * Nachbestellen: wann ist ein Artikel faellig, und lohnt es sich ueberhaupt?
 *
 * Faellig (Chris, 12./13.11.):
 *  - Bestand auf/unter dem Mindestbestand aus Billbee -> immer faellig (bewusst gesetzt),
 *  - sonst rechnerisch: Artikel hat im letzten Jahr verkauft UND ist ausverkauft oder reicht nur noch <= 1,5 Monate.
 * Nie bei Gewinn <= 0 je Stueck (heutiger Preis, heutiger EK): dort sagt das Urteil im Drawer "Nein", die Aufgabe darf nicht anders sagen.
 * Lohnt sich (nur fuer die rechnerische Faelligkeit): mindestens 2 Verkaeufe im Jahr, ODER ein Verkauf, der je Stueck
 * mindestens 3 € Deckungsbeitrag bringt. Kleine Artikel muessen sich also mehrfach verkaufen, teure mit gutem Gewinn
 * reichen auch einzeln. Nie verkaufte Artikel werden nicht vorgeschlagen (oft frisch eingestellt oder noch falsch bepreist).
 * Die Grenzen sind am echten Bestand gemessen (11.2026: etwa die Haelfte der rechnerisch faelligen Artikel besteht).
 * Zurueckgestellt ("erstmal nicht nachbestellen"): bis zum gesetzten Datum nicht faellig.
 */
export const REORDER_RULES = {
  coverMonthsDue: 1.5,
  /** Bestellmenge ohne Soll-Bestand: so viele Monate Verkaufstempo sollen danach im Lager sein */
  orderCoverMonths: 3,
  minUnitsPerYear: 2,
  minUnitProfitSingleSale: 3,
  defaultSnoozeDays: 90,
} as const;

export type ReorderReason = "mindestbestand" | "ausverkauft" | "reichweite";

export interface ReorderInput {
  active: boolean;
  stock: number;
  minStock: number | null;
  desiredStock: number | null;
  /** Verkaufte Stueck in 365 Tagen */
  units365: number;
  /** Verkaufte Stueck insgesamt (Historie) */
  unitsAll: number;
  /** Reichweite in Monaten; null ohne Tempo */
  coverMonths: number | null;
  /** Verkaufstempo in Stueck pro Monat; null/0 ohne Tempo */
  paceMonth?: number | null;
  /** Deckungsbeitrag (DB II) je Stueck, null wenn unbekannt */
  unitProfit: number | null;
  snoozeUntil: Date | null;
  /** Abgehakt als ausgelaufen (Einkauf): ohne Verkauf nach diesem Zeitpunkt nie faellig. */
  discontinuedAt?: Date | null;
  /** Zeitpunkt des letzten Verkaufs, null = keiner. */
  lastSoldAt?: Date | null;
  /** "Gerade nachbestellt": solange gesetzt, kein Nachbestell-Hinweis (setzt sich zurueck, wenn der Bestand steigt). */
  reordered?: { at: Date; qty: number | null } | null;
  now: Date;
}

export interface ReorderResult {
  due: boolean;
  reason: ReorderReason | null;
  qty: number | null;
  snoozedUntil: string | null;
  /** "Gerade nachbestellt" seit (ISO) und Menge. */
  reorderedAt: string | null;
  reorderedQty: number | null;
  /** Warum der Artikel NICHT vorgeschlagen wird, obwohl er rechnerisch knapp ist (fuer den Drawer). */
  skipReason: string | null;
}

/**
 * Die EINE Bestellmenge (Artikelseite, Aufgaben und Einkauf-Radar): Soll-Bestand aus Billbee, sonst so viel, dass danach
 * `orderCoverMonths` Monate Tempo im Lager sind (gerundet, nicht aufgerundet: bei 1,1 Stück je Monat 3 statt 4), mindestens Mindestbestand + 1.
 */
export function bestellMengeFuer(a: { stock: number; desiredStock: number | null; minStock: number | null }, paceMonth: number): number {
  if (a.desiredStock !== null && a.desiredStock > a.stock) return a.desiredStock - a.stock;
  const byPace = Math.round(Math.max(0, paceMonth) * REORDER_RULES.orderCoverMonths);
  const target = Math.max(byPace, (a.minStock ?? 0) + 1, 1);
  return Math.max(1, target - Math.max(a.stock, 0));
}

export function assessReorder(i: ReorderInput): ReorderResult {
  const none: ReorderResult = { due: false, reason: null, qty: null, snoozedUntil: null, reorderedAt: i.reordered ? i.reordered.at.toISOString() : null, reorderedQty: i.reordered?.qty ?? null, skipReason: null };
  if (!i.active) return none;
  // Abgehakt („Ausgelaufen“) und seitdem nicht mehr verkauft: kein Nachkauf-Hinweis. Ein spaeterer Verkauf macht den Artikel wieder normal.
  if (i.discontinuedAt && !(i.lastSoldAt && i.lastSoldAt.getTime() > i.discontinuedAt.getTime())) return none;
  const snoozed = i.snoozeUntil !== null && i.snoozeUntil.getTime() > i.now.getTime();
  const snoozedUntil = snoozed ? i.snoozeUntil!.toISOString() : null;
  const qtyFor = (stock: number) => bestellMengeFuer({ stock, desiredStock: i.desiredStock, minStock: i.minStock }, i.paceMonth ?? 0);

  const belowMin = (i.minStock ?? 0) > 0 && i.stock <= (i.minStock as number);
  const computedBasis = i.units365 > 0 && (i.stock <= 0 || (i.coverMonths !== null && i.coverMonths <= REORDER_RULES.coverMonthsDue));

  if (!belowMin && !computedBasis) return { ...none, snoozedUntil };
  if (snoozed) return { ...none, snoozedUntil };
  // Gerade nachbestellt: nichts mehr vorschlagen, bis der Bestand steigt.
  if (i.reordered) return none;

  // Nachkauf nur bei Gewinn (F6): dieselbe Bedingung wie `reorderVerdict` ("Bei heutigem Preis bleibt nichts uebrig"). Unbekannter Gewinn (null) sperrt nicht.
  if (i.unitProfit !== null && i.unitProfit <= 0) {
    return { ...none, skipReason: `Nicht zum Nachbestellen vorgeschlagen: bei heutigem Preis bleibt nichts übrig (${i.unitProfit.toFixed(2).replace(".", ",")} € je Stück nach Gebühr, Porto und Einkauf).` };
  }

  if (belowMin) return { due: true, reason: "mindestbestand", qty: qtyFor(i.stock), snoozedUntil: null, reorderedAt: none.reorderedAt, reorderedQty: none.reorderedQty, skipReason: null };

  const worth = i.units365 >= REORDER_RULES.minUnitsPerYear || (i.units365 >= 1 && (i.unitProfit ?? 0) >= REORDER_RULES.minUnitProfitSingleSale);
  if (!worth) {
    return {
      ...none,
      skipReason: `Nicht zum Nachbestellen vorgeschlagen: ${i.units365} Verkauf im Jahr mit ${i.unitProfit !== null ? `${i.unitProfit.toFixed(2).replace(".", ",")} €` : "unbekanntem"} Gewinn je Stück (Grenze: ${REORDER_RULES.minUnitsPerYear} Verkäufe im Jahr oder ${REORDER_RULES.minUnitProfitSingleSale} € je Stück).`,
    };
  }
  return { due: true, reason: i.stock <= 0 ? "ausverkauft" : "reichweite", qty: qtyFor(i.stock), snoozedUntil: null, reorderedAt: none.reorderedAt, reorderedQty: none.reorderedQty, skipReason: null };
}
