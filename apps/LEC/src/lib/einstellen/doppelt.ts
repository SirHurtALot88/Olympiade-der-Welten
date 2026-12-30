import type { EbayListing } from "../ebay/trading";
import { packCountOf } from "../billbee/map";
import { rarityFromTitle } from "../market/rarity";

/**
 * Doppelt-Sperre (Chris 27.12.2026: „wichtig ist, ob es bei eBay aktiv ist; da darf nichts doppelt sein“). Maßgeblich ist die echte Liste der
 * aktiven eBay-Angebote, nicht das Aktiv-Feld in LEC. Ein aktives Angebot sperrt den Entwurf, wenn es dieselbe Karte in derselben Version
 * und Packgröße ist: gleicher Set-Code (oder bei älteren Titeln ohne Code der gleiche Kartenname) und gleiche Seltenheit
 * (oder Seltenheit im Titel nicht erkennbar, dann lieber sperren). Andere Seltenheit = andere Version, keine Sperre.
 */
export interface DoppelTreffer {
  itemId: string;
  titel: string;
  grund: "code" | "name";
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9äöüß]+/g, " ").trim();

export function findeAktiveDoppelte(listings: readonly EbayListing[], e: { code: string; name: string; seltenheit: string | null; pack: number }): DoppelTreffer[] {
  const code = e.code.toUpperCase();
  const name = norm(e.name);
  const wunsch = e.seltenheit ? rarityFromTitle(`x ${e.seltenheit}`) ?? e.seltenheit : null;
  const out: DoppelTreffer[] = [];
  for (const l of listings) {
    if (packCountOf(l.title) !== Math.max(1, e.pack)) continue;
    const t = l.title.toUpperCase();
    const hatCode = t.includes(code);
    const hatName = !hatCode && name.length >= 6 && norm(l.title).includes(name) && !/\b[A-Z0-9]{2,5}-[A-Z]{0,4}\d{1,3}\b/.test(t);
    if (!hatCode && !hatName) continue;
    const r = rarityFromTitle(l.title);
    if (wunsch && r && r !== wunsch) continue;
    out.push({ itemId: l.itemId, titel: l.title, grund: hatCode ? "code" : "name" });
  }
  return out;
}

export const doppeltMeldung = (t: readonly DoppelTreffer[]) =>
  `Gesperrt: bei eBay ist diese Karte schon aktiv (${t.slice(0, 3).map((x) => `${x.itemId} „${x.titel}“`).join("; ")}). Menge dort erhöhen statt doppelt einstellen.`;
