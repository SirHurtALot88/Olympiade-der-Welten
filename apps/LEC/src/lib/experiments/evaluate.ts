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

/** Testeffekt auf die Stückzahl mit 95-%-Bereich (Differenz-in-Differenzen auf Verkaufszahlen, Poisson). */
export interface Effekt {
  /** (A/B im Test) ÷ (A/B davor) − 1; +0,2 = A liegt um 20 % besser als vor dem Test, gemessen an B. */
  effekt: number;
  low: number;
  high: number;
  /** Der Bereich schließt 0 aus: der Effekt ist vom Zufall zu unterscheiden. */
  erkennbar: boolean;
}

/**
 * Echte Unsicherheit statt fester Schwelle „20 Verkäufe“: SE von ln(Effekt) ≈ √(1/a_t + 1/b_t + 1/a_v + 1/b_v) (Verkaufszahlen als Poisson-Zählungen).
 * Beispiel: je 20 Verkäufe in allen vier Zellen → Bereich Faktor 0,42 bis 2,4: Effekte unter etwa 140 % sind nicht erkennbar. Null, wenn eine Zelle leer ist.
 */
export function effektMitBereich(ev: Pick<TestEvaluation, "during" | "before">): Effekt | null {
  const aT = ev.during.a.pieces, bT = ev.during.b.pieces, aV = ev.before.a.pieces, bV = ev.before.b.pieces;
  if (!(aT > 0 && bT > 0 && aV > 0 && bV > 0)) return null;
  const ln = Math.log(aT / bT) - Math.log(aV / bV);
  const se = Math.sqrt(1 / aT + 1 / bT + 1 / aV + 1 / bV);
  const low = Math.exp(ln - 1.96 * se) - 1;
  const high = Math.exp(ln + 1.96 * se) - 1;
  return { effekt: Math.exp(ln) - 1, low, high, erkennbar: low > 0 || high < 0 };
}
