import { istPrivatTitel } from "./regel";

/**
 * Privatverkäufe (Chris, 23.12.2026): alles, was nicht zu Sammelkarten gehört (Thomas Sabo, Kopfhörer, Smartwatch ...), bekommt keine Rechnung und
 * gehört nicht in den Gewerbe-Umsatz. Eine Position ist privat, wenn ihr Titel nicht nach Sammelkarten aussieht und ein vorhandener Artikel
 * in LEC kein Kartenartikel ist. Eine Bestellung ist nur privat, wenn ALLE Positionen privat sind (gemischte Bestellungen zählen normal).
 */
export function istPrivatePosition(p: { title: string; articleIsCard?: boolean | null }): boolean {
  if (p.articleIsCard === true) return false;
  return istPrivatTitel(p.title);
}

export function istPrivateBestellung(items: readonly { title: string; articleIsCard?: boolean | null }[]): boolean {
  return items.length > 0 && items.every(istPrivatePosition);
}
