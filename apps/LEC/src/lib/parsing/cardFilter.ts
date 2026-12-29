import { hasSetCode } from "./setCode";

/**
 * Privatverkaeufe (Elektronik, Schmuck, Muenzen ueber denselben Shop-Account)
 * ausfiltern (KONZEPT.md Abschnitt 12.3 / Entscheidungen Abschnitt 11):
 * "als Karte gilt nur, was Set-Code/Yu-Gi-Oh-Marker traegt". Bundles ohne
 * eigenen Set-Code ("250 YuGiOh! Karten Sammlung") tragen den Marker im
 * Namen und werden damit korrekt erkannt.
 */
const YUGIOH_MARKER = /yu[\s-]?gi[\s-]?oh/i;
/** Pokemon (mit und ohne Akzent): zweites Spiel im Shop, hat keine Yu-Gi-Oh-Set-Codes (Chris, 14.10.). */
const POKEMON_MARKER = /pok[eéè]mon/i;

/** Magic: The Gathering (Chris, 29.12.2026: soll bei einem Einstieg im Sortiment und in den Zahlen mitlaufen). */
const MAGIC_MARKER = /magic[:\s]+the[\s-]+gathering|\bmtg\b/i;

/** Yu-Gi-Oh, Pokemon oder Magic; alles andere (Zubehoer anderer Spiele, Elektronik, Schmuck ...) nicht. */
export function isCardArticleName(name: string): boolean {
  return hasSetCode(name) || YUGIOH_MARKER.test(name) || POKEMON_MARKER.test(name) || MAGIC_MARKER.test(name);
}

/** Pokemon-Artikel (ohne Yu-Gi-Oh-Marker im Titel). */
export function isPokemonArticleName(name: string): boolean {
  return POKEMON_MARKER.test(name) && !YUGIOH_MARKER.test(name);
}

/** Kartenspiel eines Artikels (Chris, 29.12.2026: Sortiment und Zahlen nach Spiel filtern). Alles ohne Pokemon-/Magic-Marker zaehlt als Yu-Gi-Oh. */
export type Spiel = "yugioh" | "pokemon" | "magic";
export const SPIELE: readonly Spiel[] = ["yugioh", "pokemon", "magic"];
export const SPIEL_NAMEN: Record<Spiel, string> = { yugioh: "Yu-Gi-Oh!", pokemon: "Pokémon", magic: "Magic" };

export function spielVonName(name: string): Spiel {
  if (YUGIOH_MARKER.test(name) || hasSetCode(name)) return "yugioh";
  if (POKEMON_MARKER.test(name)) return "pokemon";
  if (MAGIC_MARKER.test(name)) return "magic";
  return "yugioh";
}

/** Filterwert aus der URL (?spiel=pokemon); alles andere = kein Filter (alle Spiele). */
export function parseSpielParam(v: string | string[] | undefined | null): Spiel | null {
  const s = Array.isArray(v) ? v[0] : v;
  return SPIELE.includes(s as Spiel) ? (s as Spiel) : null;
}
