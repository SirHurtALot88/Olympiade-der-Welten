import type { LatestQuote } from "../dashboard/marketComparison";

/**
 * "Markt prüfen" (Chris, 30.11.): die Cardmarket-Preisliste gilt für alle Sprachen und Zustände zusammen. Wo ihre Werte weit
 * auseinanderliegen oder sich schnell bewegen, sollte der Marktwert von Hand gegen die deutschen NM-Angebote geprüft werden.
 */
export const OVERRIDE_DAYS = 90;
/** Ab diesem Alter prüft LEC, ob die Preisliste vom Handwert abweicht (Hinweis „prüfen“). */
export const OVERRIDE_HINT_AFTER_DAYS = 30;
/** Abweichung der Preisliste vom Handwert, ab der der Hinweis erscheint. */
export const OVERRIDE_HINT_DRIFT = 0.1;
export const MOVE_THRESHOLD = 0.25;
/** Unter diesen Beträgen (je Artikel) sind Abweichungen Pfennigfuchserei und keine Meldung wert. */
export const MIN_DIFF_EUR = 1;
export const MIN_MOVE_VALUE_EUR = 2;

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const eur = (n: number) => `${n.toFixed(2).replace(".", ",")} €`;

export interface Volatility {
  text: string;
}

/** Preisliste unsicher: günstigstes Angebot oder Ø 1 Tag liegen weit unter (oder Ø 1 Tag weit über) der Mitte aus Trend, Ø 7 und Ø 30 Tage. */
export function assessVolatility(q: LatestQuote, packQty: number): Volatility | null {
  if (q.matchQuality === "mehrdeutig") return null;
  const core = [q.priceTrend, q.priceAvg7, q.priceAvg30].filter((v): v is number => v != null && v > 0);
  if (core.length < 2) return null;
  const mid = median(core);
  const pack = Math.max(1, packQty);
  const lines: string[] = [];
  if (q.priceFrom != null && q.priceFrom > 0 && q.priceFrom < mid * 0.5 && (mid - q.priceFrom) * pack >= MIN_DIFF_EUR) lines.push(`günstigstes Angebot ${eur(q.priceFrom)}`);
  if (q.priceAvg1 != null && q.priceAvg1 > 0 && (q.priceAvg1 < mid * 0.5 || q.priceAvg1 > mid * 1.7) && Math.abs(mid - q.priceAvg1) * pack >= MIN_DIFF_EUR) lines.push(`Ø 1 Tag ${eur(q.priceAvg1)}`);
  if (lines.length === 0) return null;
  return { text: `Preisliste unsicher: ${lines.join(" und ")} weichen stark von Trend/Ø 7/Ø 30 (${eur(mid)} je Karte) ab. Die Liste gilt für alle Sprachen und Zustände; bitte bei Cardmarket (Deutsch, NM) prüfen.` };
}

export interface PriceMove {
  pct: number;
  dir: "up" | "down";
}

/** Trend gegen Ø 30 Tage: mindestens 25 % Bewegung bei einem Artikelwert ab 2 €. */
export function priceMove(q: LatestQuote, packQty: number): PriceMove | null {
  if (q.matchQuality === "mehrdeutig") return null;
  const trend = q.priceTrend;
  const avg30 = q.priceAvg30;
  if (trend == null || avg30 == null || trend <= 0 || avg30 <= 0) return null;
  if (avg30 * Math.max(1, packQty) < MIN_MOVE_VALUE_EUR) return null;
  const pct = trend / avg30 - 1;
  if (Math.abs(pct) < MOVE_THRESHOLD) return null;
  return { pct, dir: pct > 0 ? "up" : "down" };
}

/** Marktwert von Hand: gilt 90 Tage (Chris, 15.12., vorher 180; bestehende Handwerte zählen ab ihrem Setzdatum ebenfalls nur noch 90 Tage). Der Marktabgleich läuft währenddessen weiter (listValue), wird nur nicht zum Rechnen genutzt; „zurücksetzen“ entfernt den Handwert, danach fällt LEC auf die Preisliste zurück. */
export function activeOverride(value: number | null | undefined, at: Date | null | undefined, now: Date = new Date()): { value: number; at: Date; until: Date } | null {
  if (value == null || !(value > 0) || !at) return null;
  const until = new Date(at.getTime() + OVERRIDE_DAYS * 86_400_000);
  return until.getTime() >= now.getTime() ? { value, at, until } : null;
}

/**
 * Hinweis zum Handwert: ab 30 Tagen, wenn die Preisliste inzwischen um mindestens 10 % anders liegt (Chris, 02.12.: „mit Hinweis“).
 * `listValue` ist der Marktwert, den die Preisliste allein ergäbe.
 */
export function overrideHint(value: number, at: Date, listValue: number | null | undefined, now: Date = new Date()): string | null {
  if (!(value > 0) || listValue == null || !(listValue > 0)) return null;
  const days = Math.floor((now.getTime() - at.getTime()) / 86_400_000);
  if (days < OVERRIDE_HINT_AFTER_DAYS) return null;
  const drift = listValue / value - 1;
  if (Math.abs(drift) < OVERRIDE_HINT_DRIFT) return null;
  const pct = Math.round(Math.abs(drift) * 100);
  return `Handwert seit ${days} Tagen, die Preisliste liegt inzwischen ${pct} % ${drift > 0 ? "darüber" : "darunter"}: prüfen?`;
}
