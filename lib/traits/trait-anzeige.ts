/**
 * TRAIT-ANZEIGE: deutsche Namen der Wesenszüge.
 *
 * Die Kennungen (`"Fearless"`, `"FanFavorite"` …) bleiben englisch in Daten, Spielstand, Rechenwegen und
 * Vergleichen. Nur die sichtbare Anzeige geht durch `traitAnzeige`; React-Keys und Filter bleiben auf der Kennung.
 */

export const TRAITS_SAMMELBEGRIFF = "Wesenszüge";
export const TRAIT_EINZAHL = "Wesenszug";

export const TRAIT_ANZEIGE: Readonly<Record<string, string>> = {
  Altruistic: "Selbstlos",
  Ambitious: "Ehrgeizig",
  Caring: "Fürsorglich",
  Cool: "Abgeklärt",
  Diligent: "Fleißig",
  Disciplined: "Diszipliniert",
  Eloquent: "Redegewandt",
  Fair: "Fair",
  FanFavorite: "Fanliebling",
  Fearless: "Furchtlos",
  FiredUp: "Feurig",
  Flexible: "Vielseitig",
  Healthy: "Robust",
  Loyal: "Treu",
  Motivated: "Motiviert",
  Relaxed: "Gelassen",
  Resourceful: "Findig",
  Sexy: "Sexy",
  Timid: "Schüchtern",
  Cheater: "Betrügerisch",
  ColdBlooded: "Kaltblütig",
  Cruel: "Grausam",
  Devious: "Hinterhältig",
  Diva: "Diva",
  Egomaniac: "Selbstverliebt",
  FaintHearted: "Feige",
  Feisty: "Rauflustig",
  Gambler: "Zocker",
  Lazy: "Faul",
  Manipulative: "Intrigant",
  Mercenary: "Käuflich",
  Obsessive: "Besessen",
  Paranoid: "Paranoid",
  Renegade: "Aufsässig",
  Scandalous: "Skandalnudel",
  Vindictive: "Rachsüchtig",
};

function schluessel(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

const NACH_SCHLUESSEL: ReadonlyMap<string, string> = new Map(
  Object.entries(TRAIT_ANZEIGE).map(([kennung, name]) => [schluessel(kennung), name]),
);

/** Deutscher Anzeigename; unbekannte Traits kommen unverändert zurück, leere Eingabe gibt "". */
export function traitAnzeige(trait: string | null | undefined): string {
  if (!trait) return "";
  return NACH_SCHLUESSEL.get(schluessel(trait)) ?? trait;
}
