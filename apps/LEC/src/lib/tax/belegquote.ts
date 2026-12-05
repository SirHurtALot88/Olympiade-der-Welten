import { REGEL_UST, REGELBESTEUERUNG_AB, ustAnteil } from "./regime";

/**
 * Belegquote (Plan P7): Wie viel vom Wareneinkauf kommt mit Umsatzsteuer-Rechnung (Belege „Händlerkarten“)? Nur dafür gibt es ab 2027
 * Vorsteuer. Ziel: mindestens 75 %. Jeder Punkt mehr senkt die Zahllast. Die Annahme der Kalkulation (REGEL_UST.ekMitRechnung = 50 %)
 * wird nie automatisch geändert, nach drei Monaten kommt nur ein Hinweis.
 */
export const BELEGQUOTE = { ziel: 0.75, warnUnter: 0.5, monateFuerHinweis: 3, hinweisAbweichung: 0.02 } as const;

export type QuoteTone = "good" | "warn" | "crit";

export interface QuoteMonth {
  /** JJJJ-MM */
  month: string;
  /** Summe der Händler-Belege (brutto, mit USt-Rechnung). */
  haendler: number;
  /** Wareneinkauf gesamt laut EÜR des Monats; null = noch keiner eingetragen. */
  wareneinkauf: number | null;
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
  const quote = inRegel && m.wareneinkauf !== null && m.wareneinkauf > 0 ? Math.min(1, m.haendler / m.wareneinkauf) : null;
  return { ...m, quote, tone: quote === null ? null : quoteTone(quote) };
}

/** Was ein Prozentpunkt mehr Belegquote im Jahr an Zahllast spart: Wareneinkauf des Vorjahres × 19/119 × 1 %. */
export function euroProPunkt(wareneinkaufVorjahr: number): number {
  return r2(Math.max(0, wareneinkaufVorjahr) * ustAnteil(REGEL_UST) * 0.01);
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
  const ware = have.reduce((s, r) => s + (r.wareneinkauf ?? 0), 0);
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
