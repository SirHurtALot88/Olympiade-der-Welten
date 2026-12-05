import { seedFromText, splitByLot } from "./split";

/**
 * Ehrlichkeitsprobe (Chris, 05.12.2026): Bringen Anzeigen überhaupt etwas, oder kaufen die Leute die Renner sowieso? 50 Renner werden per Los in zwei
 * Gruppen zu 25 geteilt; Gruppe A läuft 4 Wochen mit dem Mindestsatz 2 %, Gruppe B normal. Ausgewertet wird Stück, Umsatz und DB je Tag gegen die
 * Vergleichsgruppe und gegen die eigenen 4 Wochen davor. Empfohlen ab Februar (der Januar ist durch die Preisrunde gestört).
 */
export const HONESTY_KIND = "ehrlichkeit";
export const HONESTY_NAME = "Ehrlichkeitsprobe Anzeigen";
export const HONESTY_COUNT = 50;
export const HONESTY_WEEKS = 4;
/** Satz der Gruppe A im Test (eBay-Untergrenze). */
export const HONESTY_RATE_A = 2;
/** Erster Monat, ab dem der Test empfohlen wird (Februar 2027). */
export const HONESTY_RECOMMENDED_FROM = "2027-02-01";

export interface RennerCandidate {
  articleId: string;
  /** Verkaufte Stück in den letzten 90 Tagen. */
  sold90: number;
  stock: number;
  /** Im Bericht aktiv und mit eBay-Artikelnummer. */
  offerActive: boolean;
}

/** Die Renner: die Artikel mit den meisten Verkäufen in 90 Tagen, die Bestand haben und ein aktives Angebot. Gleichstand entscheidet die Artikel-ID (stabil). */
export function pickRenner(items: RennerCandidate[], count: number = HONESTY_COUNT): string[] {
  return items
    .filter((i) => i.offerActive && i.stock > 0 && i.sold90 > 0)
    .sort((a, b) => b.sold90 - a.sold90 || (a.articleId < b.articleId ? -1 : 1))
    .slice(0, count)
    .map((i) => i.articleId);
}

/** Saatwert aus Name und Starttag: der Start eines Tests ergibt immer dieselbe Aufteilung. */
export const honestySeed = (startDay: string): number => seedFromText(`${HONESTY_KIND}|${startDay}`);

/** Plan eines Starts: Gruppen per Los. */
export function planHonesty(renner: string[], startDay: string): { a: string[]; b: string[]; seed: number } {
  const seed = honestySeed(startDay);
  const { a, b } = splitByLot(renner, seed);
  return { a, b, seed };
}

/** Ob der Start empfohlen ist (ab Februar 2027); davor erscheint ein Hinweis, kein Verbot. */
export const honestyRecommended = (today: string): boolean => today >= HONESTY_RECOMMENDED_FROM;
