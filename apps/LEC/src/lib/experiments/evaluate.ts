/**
 * Auswertung eines Tests (Chris, 05.12.2026): Stück, Umsatz und DB je Tag je Gruppe im Testzeitraum, gegen die Vergleichsgruppe und gegen die eigenen
 * Wochen davor (gleiche Länge). Reine Rechnung auf Verkäufen (`Sale`); Laden in `load.ts`.
 */

export interface TestSale {
  articleId: string;
  soldAt: Date;
  qty: number;
  unitPrice: number;
}

export interface GroupStats {
  articles: number;
  /** Stück je Tag, Umsatz je Tag (Brutto), DB je Tag nach Anzeigengebühr (siehe `dbPerSale`). */
  pieces: number;
  revenue: number;
  db: number;
  piecesPerDay: number;
  revenuePerDay: number;
  dbPerDay: number;
}

export interface WindowStats {
  from: Date;
  to: Date;
  days: number;
  a: GroupStats;
  b: GroupStats;
}

export interface TestEvaluation {
  /** Testzeitraum. */
  during: WindowStats;
  /** Gleich lange Zeit direkt davor. */
  before: WindowStats;
  /** Änderung je Gruppe gegen die eigenen Wochen davor (Bruch, +0,1 = zehn Prozent mehr); null ohne Basis. */
  vsBefore: { a: Delta; b: Delta };
  /** Gruppe A gegen Gruppe B im Testzeitraum und im Zeitraum davor; der Unterschied der beiden Differenzen ist der eigentliche Testeffekt. */
  aVsB: { during: Delta; before: Delta };
}

export interface Delta {
  pieces: number | null;
  revenue: number | null;
  db: number | null;
}

const DAY = 86_400_000;
const rel = (now: number, base: number): number | null => (base > 0 ? now / base - 1 : null);
const relDelta = (x: GroupStats, base: GroupStats): Delta => ({ pieces: rel(x.piecesPerDay, base.piecesPerDay), revenue: rel(x.revenuePerDay, base.revenuePerDay), db: base.dbPerDay > 0 ? x.dbPerDay / base.dbPerDay - 1 : null });

function groupStats(sales: TestSale[], ids: Set<string>, from: Date, to: Date, dbPerSale: (s: TestSale) => number): GroupStats {
  let pieces = 0, revenue = 0, db = 0;
  for (const s of sales) {
    if (!ids.has(s.articleId) || s.soldAt < from || s.soldAt >= to) continue;
    pieces += s.qty;
    revenue += s.qty * s.unitPrice;
    db += dbPerSale(s);
  }
  const days = Math.max(1, (to.getTime() - from.getTime()) / DAY);
  return { articles: ids.size, pieces, revenue, db, piecesPerDay: pieces / days, revenuePerDay: revenue / days, dbPerDay: db / days };
}

/**
 * `from`/`to`: Testzeitraum (`to` ausgeschlossen). `dbPerSale(sale, group)` liefert den DB der Verkaufszeile nach Anzeigengebühr; die Gruppe ist wichtig,
 * weil A im Test einen anderen Satz hat als B.
 */
export function evaluateTest(
  sales: TestSale[],
  groupA: string[],
  groupB: string[],
  from: Date,
  to: Date,
  dbPerSale: (s: TestSale, group: "a" | "b") => number
): TestEvaluation {
  const a = new Set(groupA);
  const b = new Set(groupB);
  const len = to.getTime() - from.getTime();
  const beforeFrom = new Date(from.getTime() - len);
  const win = (f: Date, t: Date): WindowStats => ({
    from: f,
    to: t,
    days: Math.max(1, Math.round((t.getTime() - f.getTime()) / DAY)),
    a: groupStats(sales, a, f, t, (s) => dbPerSale(s, "a")),
    b: groupStats(sales, b, f, t, (s) => dbPerSale(s, "b")),
  });
  const during = win(from, to);
  const before = win(beforeFrom, from);
  return {
    during,
    before,
    vsBefore: { a: relDelta(during.a, before.a), b: relDelta(during.b, before.b) },
    aVsB: { during: relDelta(during.a, during.b), before: relDelta(before.a, before.b) },
  };
}
