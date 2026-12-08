/**
 * Forecast-Rechenmodell (Reiter "Forecast", 01.12.2026, Konzept docs/enterich-cards/FORECAST_KONZEPT_01_12.md).
 * Reine Funktionen, keine Datenbank. Basis ist die EÜR (Betriebseinnahmen): je Monat Umsatz, Wareneinkauf, Gebühren/Übrige (Zeile 60)
 * und Betriebskosten (alle übrigen Zeilen). Ist-Monate stammen aus der EÜR, alle anderen Monate rechnet das Modell aus den Stellschrauben
 * und den Anpassungen.
 */
import { UST_IN_BRUTTO, UST_SATZ } from "../tax/regime";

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
   * 1 = die eBay-Aktion läuft im Dezember 2026 (Ersparnis `aktion` bei den Gebühren), 0 = aus oder vorher beendet. Wird beim Laden aus den Einstellungen
   * (Karte „eBay-Gebühren: Aktion und Anzeigen“) gesetzt, ist kein Regler (Review F8).
   */
  aktionDez26: number;
  /**
   * Umsatzsteuer ab 2027 (Chris, 05.12.2026: Regelbesteuerung; seit 08.12.2026 mit Differenzbesteuerung in zwei Töpfen, siehe `diff`):
   * Zahllast = 19/119 × Umsatz + 19 % auf Entnahmen − Vorsteuer. Vorsteuer = 19/119 × Anteil mit Rechnung je Posten.
   * vstWE: Anteil des Wareneinkaufs mit USt-Rechnung (Händler, Displays) in %, der Rest privat oder von Kleinunternehmern.
   * vstZ: Anteil von Gebühren/Übrige (Zeile 60) mit USt (eBay-Gebühren und Anzeigen, Billbee, Lexware; ohne Konto und Porto) in %.
   * vstR: Anteil der übrigen Betriebskosten mit USt (Telefon, Verpackung, Beratung; ohne Miete, AfA, Zinsen) in %.
   * entnahme: Entnahmen je Monat zum Einkaufswert netto (Karten aus Displays für die eigene Sammlung), darauf 19 %.
   */
  vstWE: number;
  /**
   * Differenzbesteuerung mit zwei Töpfen ab 2027 (Chris, 08.12.2026): 1 = an, 0 = 19 % auf alles. Der Einkauf ohne Rechnung (privat, 100 − vstWE %)
   * ist § 25a: auf diese Ware zahlt Chris nur 19/119 der Marge, gerechnet wie die Gesamtdifferenz (Verkauf minus Einkauf des Zeitraums).
   */
  diff: number;
  vstZ: number;
  vstR: number;
  /**
   * Porto und Verpackung als Quote (Chris, 05.12.2026, Hebel 5): fallen je Sendung an und wachsen mit dem Umsatz, deshalb nicht Teil der festen Betriebskosten.
   * qPV: in % vom EÜR-Umsatz (nicht vom eBay-Umsatz, denn das Modell wendet sie auf den EÜR-Umsatz an), Voreinstellung 11,5
   * (BETRIEBSZAHLEN: 2026 ca. 2.880 € gegen EÜR-Umsatz von ca. 25.181 € = 11,4 %, 2025 2.870,60 € bei 24.181 € = 11,9 %; die 10,7 % der Tabelle beziehen sich auf den eBay-Festpreis-Umsatz).
   * Umsatzsteuer: vstR bleibt der Anteil mit Vorsteuer an ALLEN Betriebskosten (Porto eingeschlossen; so wurden die 40 % geeicht, Briefporto ist
   * frei). Deshalb keine eigene Vorsteuerquote für Porto, sonst würde der porto-freie Anteil doppelt abgezogen.
   */
  qPV: number;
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
  /** Der EÜR-Status des Monats ist „vorläufig“ (auch beim laufenden Monat). */
  vorlaeufig?: boolean;
  /** Laufender Monat: Ist bis heute plus Plan für den Rest des Monats. Zählt nicht als volles Ist (`ist` = false). */
  laufend?: boolean;
}

export type Year = 2026 | 2027 | 2028;
export const YEARS: Year[] = [2026, 2027, 2028];

export interface Model {
  rows: Record<Year, Row[]>;
  /** Vorjahr je Jahr (2025 echt, 2027 gegen 2026 usw.). */
  py: Record<Year, Row[]>;
  /** Fixanteil der Betriebskosten je Monat: Schnitt der Ist-Monate 2026 von (Betriebskosten − Porto-und-Verpackung-Quote × Umsatz), nie negativ. */
  baseFix: number;
  /** Umsatz je Monat des Basisjahres 2026, auf dem das Monatsmuster 2027/2028 beruht (Ist bzw. laufender Monat, sonst `u26`). */
  baseU: number[];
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

// Umsatzsteuersatz und Brutto-Anteil kommen aus tax/regime.ts (eine Quelle).

/**
 * Umsatzsteuer-Zahllast eines Monats ab 2027 (alle Beträge brutto, wie in der EÜR). Negativ = Erstattung. Mit `diff` (zwei Töpfe) zählt
 * der private Einkauf wie bei der Gesamtdifferenz nach § 25a Abs. 4 gegen den Umsatz; ohne `diff` 19 % auf alles.
 * R sind alle Betriebskosten (Fixanteil plus Porto und Verpackung); vstR ist der Anteil mit Vorsteuer an allen zusammen.
 */
export function zahllast(U: number, WE: number, Z: number, R: number, s: Pick<Settings, "vstWE" | "vstZ" | "vstR" | "entnahme"> & { diff?: number }): number {
  // § 25a: der private Einkauf mindert die Bemessungsgrundlage (Steuer nur auf die Marge); Händler- und Display-Ware bleibt regulär mit Vorsteuer.
  const privat = (s.diff ?? 0) >= 0.5 ? (WE * (100 - s.vstWE)) / 100 : 0;
  const ust = (U - privat) * UST_IN_BRUTTO + s.entnahme * UST_SATZ;
  const vst = UST_IN_BRUTTO * ((WE * s.vstWE) / 100 + (Z * s.vstZ) / 100 + (R * s.vstR) / 100);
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

const berlinParts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" });
/** Jahr, Monat (0 = Januar) und Tag des Monats in Berliner Zeit (der Server läuft in UTC). */
export function berlinYmd(now: Date): { y: number; m: number; d: number } {
  const p = Object.fromEntries(berlinParts.formatToParts(now).map((x) => [x.type, x.value]));
  return { y: Number(p.year), m: Number(p.month) - 1, d: Number(p.day) };
}

/**
 * Anteil des Monats, der beim LAUFENDEN vorläufigen Monat schon vorbei ist (Tag ÷ Tage im Monat, Berliner Zeit), sonst null.
 * Ein vorläufiger Zwischenstand wird nicht mit dem Tage-Faktor hochgerechnet (Review F2: am Monatsanfang riesiger Faktor, ein einzelner
 * Einkauf wird versechsfacht, die Betriebskosten fehlen). Stattdessen gilt: Ist bis heute plus der Plan für den Rest des Monats.
 */
export function istAnteil(e: Pick<EuerMonat, "jahr" | "monat" | "status">, now: Date | null): number | null {
  if (!now || e.status !== "vorlaeufig") return null;
  const t = berlinYmd(now);
  if (e.jahr !== t.y || e.monat !== t.m) return null;
  const tage = new Date(Date.UTC(e.jahr, e.monat + 1, 0)).getUTCDate();
  return Math.min(1, Math.max(1 / tage, t.d / tage));
}

interface Plan {
  U: number;
  WE: number;
  Z: number;
  R: number;
  PV: number;
}

export function buildModel(euer: EuerMonat[], s: Settings, adj: Adjustment[], factors: Factors = flatFactors(), now: Date | null = null): Model {
  const by = (y: number) => {
    const map = new Map<number, EuerMonat>();
    for (const e of euer) if (e.jahr === y) map.set(e.monat, e);
    return map;
  };
  const e25 = by(2025);
  const e26 = by(2026);
  // Fixanteil: Ist-Betriebskosten ohne den Porto-und-Verpackung-Anteil (Quote × Umsatz des Monats), nie negativ. Der laufende, noch unvollständige Monat zählt nicht mit.
  const fixMonate = [...e26.values()].filter((e) => istAnteil(e, now) === null);
  const baseFix = fixMonate.length ? Math.max(0, sum(fixMonate.map((e) => e.betriebskosten - (s.qPV / 100) * e.umsatz)) / fixMonate.length) : 0;

  /** Plan eines Monats aus den Stellschrauben und Anpassungen. Wareneinkauf und Gebühren folgen dem angepassten Umsatz über die Quoten (Review F1). */
  // Preis-Anpassungen (tag "preis") heben den Umsatz bei gleicher Stückzahl: Gebühren wachsen mit, Einkauf und Porto nicht.
  const mengenAdj = adj.filter((a) => a.tag !== "preis");
  const plan = (y: Year, m: number, ub: number): Plan => {
    const U = adjusted(adj, "Umsatz", y, m, ub);
    const Umenge = adjusted(mengenAdj, "Umsatz", y, m, ub);
    const qWE = y === 2026 ? s.qWE26 : y === 2027 ? s.qWE27 : s.qWE28;
    const qZ = y === 2026 ? s.qZ26 : y === 2027 ? s.qZ27 : s.qZ28;
    // eBay-Aktion: Dezember 2026 nur, wenn sie laut Einstellungen läuft (Review F8); 2027 in den ersten aktionM Monaten.
    const aktion = y === 2026 ? (m === 11 && s.aktionDez26 >= 0.5 ? s.aktion : 0) : y === 2027 && m < s.aktionM ? s.aktion : 0;
    const WE = adjusted(adj, "Wareneinkauf", y, m, (Umenge * qWE) / 100);
    const Z = adjusted(adj, "Gebühren/Übrige", y, m, Math.max(0, (U * qZ) / 100 - aktion));
    // Betriebskosten = Fixanteil (+ Nebenkosten-Aufschlag) + Porto und Verpackung als Quote vom Umsatz des Monats.
    const PV = (Umenge * s.qPV) / 100;
    const R = adjusted(adj, "Fixkosten", y, m, baseFix + (s.auf / 12) * (y - 2026) + PV);
    return { U, WE, Z, R, PV };
  };

  /** Zeile eines Monats: Ist aus der EÜR, laufender vorläufiger Monat gemischt, sonst Plan. */
  const zeile = (y: Year, m: number, e: EuerMonat | undefined, ub: number): Row => {
    const nachUst = (U: number, WE: number, Z: number, R: number) => (y >= 2027 ? zahllast(U, WE, Z, R, s) : 0);
    if (!e) {
      const p = plan(y, m, ub);
      return makeRow(y, m, false, p.U, p.WE, p.Z, p.R, nachUst(p.U, p.WE, p.Z, p.R), p.PV);
    }
    const w = istAnteil(e, now);
    const vorl = e.status === "vorlaeufig";
    if (w === null) {
      const r = makeRow(y, m, true, e.umsatz, e.wareneinkauf, e.gebuehren, e.betriebskosten, nachUst(e.umsatz, e.wareneinkauf, e.gebuehren, e.betriebskosten));
      return vorl ? { ...r, vorlaeufig: true } : r;
    }
    const p = plan(y, m, ub);
    const rest = 1 - w;
    const U = e.umsatz + rest * p.U;
    const WE = e.wareneinkauf + rest * p.WE;
    const Z = e.gebuehren + rest * p.Z;
    const R = e.betriebskosten + rest * p.R;
    return { ...makeRow(y, m, false, U, WE, Z, R, nachUst(U, WE, Z, R), rest * p.PV), vorlaeufig: true, laufend: true };
  };

  const r26: Row[] = [];
  const baseU: number[] = [];
  for (let m = 0; m < 12; m++) {
    const e = e26.get(m);
    const row = zeile(2026, m, e, s.u26);
    r26.push(row);
    baseU.push(e ? row.U : s.u26);
  }
  const share27 = monthShares(patternBase(baseU, s), s.gl27, factors[2027]);
  const share28 = monthShares(patternBase(baseU, s), s.gl28, factors[2028]);

  const rows = { 2026: r26, 2027: [] as Row[], 2028: [] as Row[] } as Record<Year, Row[]>;
  let prev = sum(r26.map((r) => r.U));
  for (const y of [2027, 2028] as const) {
    const g = (y === 2027 ? s.g27 : s.g28) / 100;
    const ey = by(y);
    const share = y === 2027 ? share27 : share28;
    // Ist-Monate des Jahres ersetzen den Plan, der Rest rechnet weiter aus dem Vorjahresmuster.
    rows[y] = Array.from({ length: 12 }, (_, m) => zeile(y, m, ey.get(m), prev * share[m] * (1 + g)));
    prev = sum(rows[y].map((r) => r.U));
  }
  const py25: Row[] = Array.from({ length: 12 }, (_, m) => {
    const e = e25.get(m);
    return e ? makeRow(2025, m, true, e.umsatz, e.wareneinkauf, e.gebuehren, e.betriebskosten) : makeRow(2025, m, true, 0, 0, 0, 0);
  });
  return { rows, py: { 2026: py25, 2027: rows[2026], 2028: rows[2027] }, baseFix, baseU };
}

/** Obergrenze für einen Monat im Budget-Muster: das 1,5-Fache des Medians der Monate. */
export const BUDGET_AUSREISSER = 1.5;

/**
 * Dämpft Ausreißer nach oben im Monatsmuster des Budgets (Review F7): jeder Monat über dem 1,5-Fachen des Medians wird auf diese Grenze
 * gekappt. Der Januar 2025 (5.110 € bei einem Median von etwa 1.800 €) trug Auszahlungen aus dem Dezember 2024 (Zuflussprinzip) und hätte sonst
 * 21 % des Jahresziels als Januar-Budget bekommen. Die Summe wird danach wieder auf das Ziel skaliert.
 */
export function dampfeAusreisser(v: number[], faktor = BUDGET_AUSREISSER): number[] {
  const sorted = v.filter((x) => x > 0).sort((a, b) => a - b);
  if (!sorted.length) return v;
  const mid = sorted.length / 2;
  const median = sorted.length % 2 ? sorted[Math.floor(mid)] : (sorted[mid - 1] + sorted[mid]) / 2;
  const cap = median * faktor;
  return v.map((x) => Math.min(x, cap));
}

/** Budget 2026 je Monat (festgeschrieben oder Vorschlag): Ziel nach Vorjahresmuster (Ausreißer gedämpft), Wareneinkauf 38 %, Gebühren/Übrige 34 %, Betriebskosten = Fixanteil + Porto-Quote × Budget-Umsatz. */
export interface BudgetYear {
  U: number[];
  WE: number[];
  Z: number[];
  R: number[];
}
export const BUDGET_QWE = 38;
export const BUDGET_QZ = 34;

export function defaultBudget(py25: Row[], ziel26: number, baseFix: number, qPV: number): BudgetYear {
  const muster = dampfeAusreisser(py25.map((r) => r.U));
  const tot = sum(muster) || 1;
  const U = muster.map((u) => (u * ziel26) / tot);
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
