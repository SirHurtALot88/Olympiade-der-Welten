import { REGEL_UST, REGELBESTEUERUNG_AB, UST_IN_BRUTTO, ustAnteil } from "./regime";

/**
 * Belegquote (Plan P7): Wie viel vom Wareneinkauf kommt mit Umsatzsteuer-Rechnung (Belege „Händlerkarten“ UND „Display“, R6: eine Definition
 * für die Tabelle und den Differenz-Vergleich)? Nur dafür gibt es ab 2027
 * Vorsteuer. Ziel: mindestens 75 %. Jeder Punkt mehr senkt die Zahllast. Die Annahme der Kalkulation (REGEL_UST.ekMitRechnung = 50 %)
 * wird nie automatisch geändert, nach drei Monaten kommt nur ein Hinweis.
 */
export const BELEGQUOTE = { ziel: 0.75, warnUnter: 0.5, monateFuerHinweis: 3, hinweisAbweichung: 0.02 } as const;

export type QuoteTone = "good" | "warn" | "crit";

export interface QuoteMonth {
  /** JJJJ-MM */
  month: string;
  /** Summe der Händler- und Display-Belege (brutto, mit USt-Rechnung). */
  haendler: number;
  /** Wareneinkauf gesamt laut EÜR des Monats; null = noch keiner eingetragen. Ab 2027 netto (siehe `wareneinkaufBrutto`). */
  wareneinkauf: number | null;
}

/**
 * Wareneinkauf des Monats auf BRUTTO-Basis, damit er zu den Brutto-Belegen passt (R7). Bis 2026 steht die EÜR brutto (Kleinunternehmer).
 * Ab 2027 steht sie netto, die Vorsteuer in einer eigenen Zeile: Händlerware ist dann netto eingetragen, Privatware unverändert.
 * Brutto = EÜR netto + Belege brutto × 19/119 (Beispiel: 595 € Händler brutto + 500 € privat → EÜR 1.000 € netto → 1.095 € brutto).
 */
export function wareneinkaufBrutto(month: string, euerWare: number, belegeBrutto: number): number {
  return `${month}-01` >= REGELBESTEUERUNG_AB ? euerWare + Math.max(0, belegeBrutto) * UST_IN_BRUTTO : euerWare;
}

export interface QuoteRow extends QuoteMonth {
  /** Anteil 0..1, null ohne Wareneinkauf. Über 1 wird auf 1 begrenzt (Belege können einen anderen Monat treffen). */
  quote: number | null;
  tone: QuoteTone | null;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

export const quoteTone = (q: number): QuoteTone => (q >= BELEGQUOTE.ziel ? "good" : q >= BELEGQUOTE.warnUnter ? "warn" : "crit");

/** Quote eines Monats; nur ab Regelbesteuerung (Monate vor 2027 haben keine Vorsteuer, null). */
export function quoteRow(m: QuoteMonth): QuoteRow {
  const inRegel = `${m.month}-01` >= REGELBESTEUERUNG_AB;
  const basis = m.wareneinkauf !== null && m.wareneinkauf > 0 ? wareneinkaufBrutto(m.month, m.wareneinkauf, m.haendler) : 0;
  const quote = inRegel && basis > 0 ? Math.min(1, m.haendler / basis) : null;
  return { ...m, quote, tone: quote === null ? null : quoteTone(quote) };
}

/** Was ein Prozentpunkt mehr Belegquote im Jahr an Zahllast spart: Wareneinkauf des Vorjahres × 19/119 × 1 %. */
export function euroProPunkt(wareneinkaufVorjahr: number): number {
  return r2(Math.max(0, wareneinkaufVorjahr) * ustAnteil(REGEL_UST) * 0.01);
}

/** Ersparnis pro Jahr, wenn die Belegquote von `istQuote` (0..1) auf das Ziel (75 %) steigt: fehlende Punkte × Euro je Punkt. */
export function ersparnisBeiZiel(istQuote: number, wareneinkaufVorjahr: number): { istProzent: number; punkte: number; euro: number } {
  const ist = Math.min(1, Math.max(0, istQuote)) * 100;
  const punkte = Math.max(0, BELEGQUOTE.ziel * 100 - ist);
  return { istProzent: ist, punkte, euro: r2(punkte * euroProPunkt(wareneinkaufVorjahr)) };
}

export interface QuoteHint {
  monate: number;
  ist: number;
  annahme: number;
  text: string;
}

/** Hinweis, wenn die Quote drei Monate vorliegt und von der Annahme der Kalkulation abweicht; sonst null. Setzt nichts automatisch. */
export function annahmeHinweis(rows: QuoteRow[]): QuoteHint | null {
  const have = rows.filter((r) => r.quote !== null);
  if (have.length < BELEGQUOTE.monateFuerHinweis) return null;
  const haendler = have.reduce((s, r) => s + r.haendler, 0);
  const ware = have.reduce((s, r) => s + wareneinkaufBrutto(r.month, r.wareneinkauf ?? 0, r.haendler), 0);
  if (!(ware > 0)) return null;
  const ist = Math.min(1, haendler / ware);
  const annahme = REGEL_UST.ekMitRechnung;
  if (Math.abs(ist - annahme) < BELEGQUOTE.hinweisAbweichung) return null;
  const p = (v: number) => `${Math.round(v * 100)} %`;
  return { monate: have.length, ist, annahme, text: `Annahme in der Kalkulation (${p(annahme)}) auf Ist (${p(ist)}, ${have.length} Monate) setzen?` };
}

/**
 * Faustregel beim Einkauf: Der Händler-Bruttopreis enthält 19 % Umsatzsteuer, die du ab 2027 als Vorsteuer zurückbekommst.
 * Ein Privatkauf lohnt also nur bis Händlerpreis ÷ 1,19 (rund 16 % günstiger).
 */
export const privatLohntBis = (haendlerBrutto: number): number => r2(haendlerBrutto / (1 + REGEL_UST.satz));
export const PRIVAT_TIPP = "Ab 2027: Vom Händler mit Rechnung bekommst du 19 % Vorsteuer zurück.";

/** Belegquote des Jahres bis jetzt, gewichtet (Summe Belege durch Summe Wareneinkauf brutto der Monate mit Quote); null ohne solche Monate. Für „Heute“. */
export function jahresQuote(rows: readonly QuoteRow[]): { quote: number; tone: QuoteTone; monate: number } | null {
  const have = rows.filter((r) => r.quote !== null);
  const ware = have.reduce((s, r) => s + wareneinkaufBrutto(r.month, r.wareneinkauf ?? 0, r.haendler), 0);
  if (have.length === 0 || !(ware > 0)) return null;
  const quote = Math.min(1, have.reduce((s, r) => s + r.haendler, 0) / ware);
  return { quote, tone: quoteTone(quote), monate: have.length };
}
