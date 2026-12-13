import { cardmarketKaufLink } from "./link";
import { anzeigeName, type GefragtKarte, type Seltenheit } from "./gefragt";

/**
 * Kaufen-Knopf: Cardmarket-Link zum günstigsten Druck in der Spanne (Direktlink, wo der Druck bekannt ist, sonst die Suche nach dem Set-Code).
 * Der Code wird deutsch gebildet (RA01-EN008 -> RA01-DE008), weil Chris deutsche Karten kauft; ohne Treffer ist es die Suche.
 */
export function gefragtKaufLink(karte: Pick<GefragtKarte, "nameDe" | "nameEn">, seltenheiten: Seltenheit[]): string | null {
  const s = seltenheiten[0];
  if (!s) return null;
  const setCode = s.setCode.toUpperCase().replace(/-EN(?=[A-Z]?\d)/, "-DE");
  return cardmarketKaufLink({ setCode, nameRaw: `Yu-Gi-Oh! ${anzeigeName(karte)} ${setCode} ${s.rarity}`, codeName: null });
}
