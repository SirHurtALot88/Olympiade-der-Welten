/**
 * Forecast-Rechenmodell (Reiter "Forecast", 01.12.2026, Konzept docs/enterich-cards/FORECAST_KONZEPT_01_12.md).
 * Reine Funktionen, keine Datenbank. Basis ist die EÜR (Betriebseinnahmen): je Monat Umsatz, Wareneinkauf, Gebühren/Übrige (Zeile 60)
 * und Betriebskosten (alle übrigen Zeilen). Ist-Monate stammen aus der EÜR, alle anderen Monate rechnet das Modell aus den Stellschrauben
 * und den Anpassungen.
 */
export const POSTEN = ["Umsatz", "Wareneinkauf", "Gebühren/Übrige", "Fixkosten"] as const;
export type Posten = (typeof POSTEN)[number];

export interface Adjustment {
  on: boolean;
  t: Posten;
  /** abs = EUR je Monat addieren, pct = Monatswert um Prozent verändern. */
  mode: "abs" | "pct";
  v: number;
  /** "YYYY-MM" */
  from: string;
  to: string;
  note: string;
  /** Schnell-Anpassung, zu der diese Zeile gehört (Kachel an/aus), sonst eigene Anpassung. */
  tag?: string;
}

export interface Settings {
  /** Umsatz je Forecast-Monat 2026 (Monate ohne EÜR-Zahl). */
  u26: number;
  qWE26: number;
  qZ26: number;
  g27: number;
  g28: number;
  qWE27: number;
  qWE28: number;
  qZ27: number;
  qZ28: number;
  /** Nebenkosten-Aufschlag je Jahr (EUR). */
  auf: number;
  /** eBay-Aktion: Ersparnis je Monat (EUR) bei den eBay-Gebühren (Zeile 60), im Dezember 2026 und in den ersten aktionM Monaten 2027. */
  aktion: number;
  aktionM: number;
  /**
   * Umsatzsteuer ab 2027 (Chris, 05.12.2026: Regelbesteuerung, 19 % auf alles, keine Differenzbesteuerung):
   * Zahllast = 19/119 × Umsatz + 19 % auf Entnahmen − Vorsteuer. Vorsteuer = 19/119 × Anteil mit Rechnung je Posten.
   * vstWE: Anteil des Wareneinkaufs mit USt-Rechnung (Händler, Displays) in %, der Rest privat oder von Kleinunternehmern.
   * vstZ: Anteil von Gebühren/Übrige (Zeile 60) mit USt (eBay-Gebühren und Anzeigen, Billbee, Lexware; ohne Konto und Porto) in %.
   * vstR: Anteil der übrigen Betriebskosten mit USt (Telefon, Verpackung, Beratung; ohne Miete, AfA, Zinsen) in %.
   * entnahme: Entnahmen je Monat zum Einkaufswert netto (Karten aus Displays für die eigene Sammlung), darauf 19 %.
   */
  vstWE: number;
  vstZ: number;
  vstR: number;
  /**
   * Porto und Verpackung als Quote (Chris, 05.12.2026, Hebel 5): fallen je Sendung an und wachsen mit dem Umsatz, deshalb nicht Teil der festen Betriebskosten.
   * qPV: in % vom Umsatz, Voreinstellung 10,7 (BETRIEBSZAHLEN: 2026 ca. 2.880 € = 10,7 %, 2025 2.870 € bei 24.181 € = 11,9 %).
   * vstPV: Anteil von Porto und Verpackung mit USt in %. Briefporto der Deutschen Post ist umsatzsteuerfrei, nur das Verpackungsmaterial hat Vorsteuer
   * (Annahme: etwa 1/10 der Summe), daher 10 %. Die Vorsteuer vstR wirkt nur auf den Fixanteil der Betriebskosten.
   */
  qPV: number;
  vstPV: number;
  entnahme: number;
  /** Glättung der Monatsverteilung 2027/2028 in Prozent: 0 = Vorjahresmuster, 100 = alle Monate gleich. */
  gl27: number;
  gl28: number;
  /** Normalwerte für das Monatsmuster: Januar und September 2026 (Urlaub) gelten für 2027/2028 nicht als Vorbild. 0 = echter Wert. */
  musterJan: number;
  musterSep: number;
  ziel26: number;
  ziel27: number;
  ziel28: number;
}

export interface EuerMonat {
  jahr: number;
  /** 0 = Januar */
  monat: number;
  umsatz: number;
  wareneinkauf: number;
  gebuehren: number;
  betriebskosten: number;
  status: string;
}

export interface Row {
  y: number;
  m: number;
  ist: boolean;
  U: number;
  WE: number;
  Z: number;
  R: number;
  /** Davon Porto und Verpackung (nur Forecast-Monate, Quote × Umsatz; in Ist-Monaten 0, dort steckt es ungetrennt in R). */
  PV: number;
  /** Umsatzsteuer-Zahllast (ab 2027). */
  Zl: number;
  /** Ergebnis vor Umsatzsteuer. */
  E: number;
  /** Ergebnis nach Umsatzsteuer. */
  En: number;
}

export type Year = 2026 | 2027 | 2028;
export const YEARS: Year[] = [2026, 2027, 2028];

export interface Model {
  rows: Record<Year, Row[]>;
  /** Vorjahr je Jahr (2025 echt, 2027 gegen 2026 usw.). */
  py: Record<Year, Row[]>;
  /** Fixanteil der Betriebskosten je Monat: Schnitt der Ist-Monate 2026 von (Betriebskosten − Porto-und-Verpackung-Quote × Umsatz), nie negativ. */
  baseFix: number;
}

export interface Totals {
  U: number;
  WE: number;
  Z: number;
  R: number;
  PV: number;
  Zl: number;
  E: number;
  En: number;
  /** Marge in Prozent: (Umsatz - Wareneinkauf - Gebühren) / Umsatz. */
  mar: number;
  /** Wareneinkauf-Quote in Prozent. */
  weq: number;
}

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** Gewichtung je Monat (Faktor, 1 = unverändert) für 2027 und 2028. */
export interface Factors {
  2027: number[];
  2028: number[];
}
export const flatFactors = (): Factors => ({ 2027: Array(12).fill(1), 2028: Array(12).fill(1) });
export const FACTOR_MIN = 0.2;
export const FACTOR_MAX = 3;

/**
 * Anteil jedes Monats am Jahresumsatz (Summe 1). Basis ist das Muster des Ist-Jahres, gemischt mit einer gleichmäßigen Verteilung
 * (Glättung in Prozent), danach mit dem Monatsfaktor gewichtet und neu auf 1 gerechnet: wer einen Monat hochzieht, nimmt den anderen
 * Monaten anteilig etwas weg, die Jahressumme bleibt gleich.
 */
export function monthShares(baseU: number[], glaettung: number, factors: number[]): number[] {
  const tot = sum(baseU) || 1;
  const g = Math.min(100, Math.max(0, glaettung)) / 100;
  const raw = baseU.map((u, m) => ((1 - g) * (u / tot) + g / 12) * (factors[m] ?? 1));
  const sr = sum(raw) || 1;
  return raw.map((x) => x / sr);
}

/** Umsatzsteuersatz ab 2027 und der darin steckende Anteil eines Bruttobetrags. */
export const UST_SATZ = 0.19;
export const UST_IN_BRUTTO = UST_SATZ / (1 + UST_SATZ);

/**
 * Umsatzsteuer-Zahllast eines Monats bei Regelbesteuerung (alle Beträge brutto, wie in der EÜR). Negativ = Erstattung.
 * R sind alle Betriebskosten, pv davon Porto und Verpackung: darauf gilt die kleine Vorsteuerquote vstPV, auf den Rest (R − pv) vstR.
 */
export function zahllast(U: number, WE: number, Z: number, R: number, s: Pick<Settings, "vstWE" | "vstZ" | "vstR" | "entnahme"> & Partial<Pick<Settings, "vstPV">>, pv = 0): number {
  const ust = U * UST_IN_BRUTTO + s.entnahme * UST_SATZ;
  const vst = UST_IN_BRUTTO * ((WE * s.vstWE) / 100 + (Z * s.vstZ) / 100 + ((R - pv) * s.vstR) / 100 + (pv * (s.vstPV ?? 0)) / 100);
  return ust - vst;
}

export function makeRow(y: number, m: number, ist: boolean, U: number, WE: number, Z: number, R: number, Zl = 0, PV = 0): Row {
  const E = U - WE - Z - R;
  return { y, m, ist, U, WE, Z, R, PV, Zl, E, En: E - Zl };
}

function monthKey(s: string): number {
  const [yy, mm] = s.split("-");
  return Number(yy) * 12 + (Number(mm) - 1);
}

/** Wert eines Monats nach allen aktiven Anpassungen des Postens, der Reihe nach (Prozent multipliziert, absolut addiert). */
export function adjusted(adj: Adjustment[], t: Posten, y: number, m: number, v: number): number {
  const k = y * 12 + m;
  let r = v;
  for (const a of adj) {
    if (!a.on || a.t !== t) continue;
    if (k < monthKey(a.from) || k > monthKey(a.to)) continue;
    r = a.mode === "pct" ? r * (1 + a.v / 100) : r + a.v;
  }
  return r;
}

export function totals(rows: Row[]): Totals {
  const U = sum(rows.map((r) => r.U));
  const WE = sum(rows.map((r) => r.WE));
  const Z = sum(rows.map((r) => r.Z));
  return { U, WE, Z, R: sum(rows.map((r) => r.R)), PV: sum(rows.map((r) => r.PV)), Zl: sum(rows.map((r) => r.Zl)), E: sum(rows.map((r) => r.E)), En: sum(rows.map((r) => r.En)), mar: U ? ((U - WE - Z) / U) * 100 : 0, weq: U ? (WE / U) * 100 : 0 };
}

export type Metric = "U" | "E" | "M" | "Q";
/** Kennzahl eines Monats: Umsatz, Ergebnis, Marge in Prozent oder Wareneinkauf-Quote in Prozent. */
export function metricValue(r: Row, k: Metric): number {
  if (k === "U") return r.U;
  if (k === "E") return r.E;
  if (k === "M") return r.U ? ((r.U - r.WE - r.Z) / r.U) * 100 : 0;
  return r.U ? (r.WE / r.U) * 100 : 0;
}

/** Basis für das Monatsmuster 2027/2028: der schwache Januar und der September mit Urlaub werden durch Normalwerte ersetzt (0 = Ist). */
export function patternBase(baseU: number[], s: Pick<Settings, "musterJan" | "musterSep">): number[] {
  return baseU.map((u, m) => (m === 0 && s.musterJan > 0 ? s.musterJan : m === 8 && s.musterSep > 0 ? s.musterSep : u));
}

/**
 * Ein vorläufiger Ist-Wert des LAUFENDEN Monats ist ein Zwischenstand: Umsatz, Wareneinkauf und Gebühren werden auf den ganzen Monat
 * hochgerechnet (Tage im Monat ÷ Tage bisher), die Betriebskosten bleiben (fallen nicht gleichmäßig an). Andere Monate bleiben, wie sie sind.
 */
export function hochrechnen(e: EuerMonat, now: Date | null): EuerMonat {
  if (!now || e.status !== "vorlaeufig" || e.jahr !== now.getFullYear() || e.monat !== now.getMonth()) return e;
  const tage = new Date(e.jahr, e.monat + 1, 0).getDate();
  const f = tage / Math.max(1, now.getDate());
  if (f <= 1) return e;
  return { ...e, umsatz: e.umsatz * f, wareneinkauf: e.wareneinkauf * f, gebuehren: e.gebuehren * f };
}

export function buildModel(euer: EuerMonat[], s: Settings, adj: Adjustment[], factors: Factors = flatFactors(), now: Date | null = null): Model {
  const by = (y: number) => {
    const map = new Map<number, EuerMonat>();
    for (const e0 of euer) if (e0.jahr === y) map.set(e0.monat, hochrechnen(e0, now));
    return map;
  };
  const e26 = by(2026);
  const e25 = by(2025);
  const ist26 = [...e26.values()];
  // Fixanteil: Ist-Betriebskosten ohne den Porto-und-Verpackung-Anteil (Quote × Umsatz des Monats), nie negativ.
  const baseFix = ist26.length ? Math.max(0, sum(ist26.map((e) => e.betriebskosten - (s.qPV / 100) * e.umsatz)) / ist26.length) : 0;
  const baseU = Array.from({ length: 12 }, (_, m) => e26.get(m)?.umsatz ?? s.u26);
  const share27 = monthShares(patternBase(baseU, s), s.gl27, factors[2027]);
  const share28 = monthShares(patternBase(baseU, s), s.gl28, factors[2028]);

  const r26: Row[] = [];
  for (let m = 0; m < 12; m++) {
    const e = e26.get(m);
    if (e) {
      r26.push(makeRow(2026, m, true, e.umsatz, e.wareneinkauf, e.gebuehren, e.betriebskosten));
      continue;
    }
    const ub = baseU[m];
    const U = adjusted(adj, "Umsatz", 2026, m, ub);
    const PV = (U * s.qPV) / 100;
    r26.push(
      makeRow(
        2026,
        m,
        false,
        U,
        adjusted(adj, "Wareneinkauf", 2026, m, (ub * s.qWE26) / 100),
        adjusted(adj, "Gebühren/Übrige", 2026, m, Math.max(0, (ub * s.qZ26) / 100 - (m === 11 ? s.aktion : 0))),
        adjusted(adj, "Fixkosten", 2026, m, baseFix + PV),
        0,
        PV
      )
    );
  }
  const rows = { 2026: r26, 2027: [] as Row[], 2028: [] as Row[] } as Record<Year, Row[]>;
  let prev = sum(r26.map((r) => r.U));
  for (const y of [2027, 2028] as const) {
    const g = (y === 2027 ? s.g27 : s.g28) / 100;
    const qWE = y === 2027 ? s.qWE27 : s.qWE28;
    const qZ = y === 2027 ? s.qZ27 : s.qZ28;
    const arr: Row[] = [];
    const share = y === 2027 ? share27 : share28;
    for (let m = 0; m < 12; m++) {
      const ub = prev * share[m] * (1 + g);
      const U = adjusted(adj, "Umsatz", y, m, ub);
      const WE = adjusted(adj, "Wareneinkauf", y, m, (ub * qWE) / 100);
      const Z = adjusted(adj, "Gebühren/Übrige", y, m, Math.max(0, (ub * qZ) / 100 - (y === 2027 && m < s.aktionM ? s.aktion : 0)));
      // Betriebskosten = Fixanteil (+ Nebenkosten-Aufschlag) + Porto und Verpackung als Quote vom Umsatz des Monats.
      const PV = (U * s.qPV) / 100;
      const R = adjusted(adj, "Fixkosten", y, m, baseFix + (s.auf / 12) * (y - 2026) + PV);
      arr.push(makeRow(y, m, false, U, WE, Z, R, zahllast(U, WE, Z, R, s, PV), PV));
    }
    rows[y] = arr;
    prev = sum(arr.map((r) => r.U));
  }
  const py25: Row[] = Array.from({ length: 12 }, (_, m) => {
    const e = e25.get(m);
    return e ? makeRow(2025, m, true, e.umsatz, e.wareneinkauf, e.gebuehren, e.betriebskosten) : makeRow(2025, m, true, 0, 0, 0, 0);
  });
  return { rows, py: { 2026: py25, 2027: rows[2026], 2028: rows[2027] }, baseFix };
}

/** Budget 2026 je Monat (festgeschrieben oder Vorschlag): Ziel nach Vorjahresmuster, Wareneinkauf 38 %, Gebühren/Übrige 34 %, Betriebskosten = Fixanteil + Porto-Quote × Budget-Umsatz. */
export interface BudgetYear {
  U: number[];
  WE: number[];
  Z: number[];
  R: number[];
}
export const BUDGET_QWE = 38;
export const BUDGET_QZ = 34;

export function defaultBudget(py25: Row[], ziel26: number, baseFix: number, qPV: number): BudgetYear {
  const tot = sum(py25.map((r) => r.U)) || 1;
  const U = py25.map((r) => (r.U * ziel26) / tot);
  return { U, WE: U.map((u) => (u * BUDGET_QWE) / 100), Z: U.map((u) => (u * BUDGET_QZ) / 100), R: U.map((u) => baseFix + (u * qPV) / 100) };
}

export function budgetRows(b: BudgetYear): Row[] {
  return b.U.map((u, m) => makeRow(2026, m, false, u, b.WE[m], b.Z[m], b.R[m]));
}

/** Friert den aktuellen Forecast eines Jahres als Budget ein. */
export function freezeBudget(rows: Row[]): BudgetYear {
  return { U: rows.map((r) => r.U), WE: rows.map((r) => r.WE), Z: rows.map((r) => r.Z), R: rows.map((r) => r.R) };
}

/** Wirkung der aktiven Anpassungen: Differenz zu einem Lauf ohne Anpassungen, je Jahr. */
export function adjustmentEffect(euer: EuerMonat[], s: Settings, adj: Adjustment[], factors: Factors = flatFactors(), now: Date | null = null): Record<Year, { dU: number; dE: number; E: number }> {
  const withAdj = buildModel(euer, s, adj, factors, now);
  const without = buildModel(euer, s, [], factors, now);
  const out = {} as Record<Year, { dU: number; dE: number; E: number }>;
  for (const y of YEARS) {
    const a = totals(withAdj.rows[y]);
    const b = totals(without.rows[y]);
    out[y] = { dU: a.U - b.U, dE: a.E - b.E, E: a.E };
  }
  return out;
}
