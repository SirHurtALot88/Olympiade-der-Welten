/**
 * Bestandsbewegungen eines Artikels für das Detail-Fenster (Chris, 01.12.2026): Ein Abgang, zu dem es einen Verkauf oder eine Bestellung gibt
 * (3 Tage davor bis 1 Tag danach), ist ein **Verkauf** und kein ungeklärter Abgang. Nur der Rest bleibt „ungeklärt“. Die Liste läuft vom neuesten
 * zum ältesten Eintrag, damit oben der aktuelle Bestand steht.
 */
export interface StockLogEntry {
  at: string;
  before: number;
  after: number;
  /** EK je Stück, der beim Zugang galt (neuer EK); null/fehlt bei Abgängen und älteren Einträgen. */
  ek?: number | null;
}
export interface SaleLike {
  soldAt: string;
  qty: number;
}
export type StockMoveKind = "zugang" | "abgang" | "verkauf" | "abgleich";
export interface StockMove {
  at: string;
  kind: StockMoveKind;
  /** Änderung der Menge (negativ bei Abgang und Verkauf). */
  delta: number;
  before: number;
  after: number;
  ek?: number | null;
}

const DAY = 86_400_000;

/**
 * `log` darf in beliebiger Reihenfolge kommen; bei gleichem Zeitstempel entscheidet die Kette (Nachher des einen = Vorher des anderen),
 * bei einem Kreis der aktuelle Bestand (`currentStock`), sonst die Eingabereihenfolge (neueste zuerst, wie die Schnittstelle sie liefert).
 */
export function classifyStockLog(log: StockLogEntry[], sales: SaleLike[], currentStock?: number): StockMove[] {
  const indexed = log.map((e, i) => ({ e, i, t: new Date(e.at).getTime() }));
  indexed.sort((a, b) => {
    if (a.t !== b.t) return a.t - b.t;
    if (a.e.after === b.e.before && b.e.after !== a.e.before) return -1;
    if (b.e.after === a.e.before && a.e.after !== b.e.before) return 1;
    // Kreis (zum Beispiel 0 → 1 und 1 → 0 zugleich): der Eintrag, der beim aktuellen Bestand endet, ist der spätere.
    if (currentStock !== undefined && a.e.after !== b.e.after) {
      if (a.e.after === currentStock) return 1;
      if (b.e.after === currentStock) return -1;
    }
    return b.i - a.i;
  });
  const used = new Map<SaleLike, number>();
  const out: StockMove[] = [];
  for (const { e, t } of indexed) {
    const delta = e.after - e.before;
    if (delta === 0) {
      out.push({ at: e.at, kind: "abgleich", delta, before: e.before, after: e.after });
      continue;
    }
    if (delta > 0) {
      out.push({ at: e.at, kind: "zugang", delta, before: e.before, after: e.after, ek: e.ek ?? null });
      continue;
    }
    let rest = -delta;
    for (const x of sales) {
      if (rest <= 0) break;
      const ts = new Date(x.soldAt).getTime();
      const free = x.qty - (used.get(x) ?? 0);
      if (ts > t + DAY || ts < t - 3 * DAY || free <= 0) continue;
      const take = Math.min(rest, free);
      used.set(x, (used.get(x) ?? 0) + take);
      rest -= take;
    }
    const sold = -delta - rest;
    if (sold > 0) out.push({ at: e.at, kind: "verkauf", delta: -sold, before: e.before, after: e.before - sold });
    if (rest > 0) out.push({ at: e.at, kind: "abgang", delta: -rest, before: e.before - sold, after: e.after });
  }
  return out.reverse();
}
