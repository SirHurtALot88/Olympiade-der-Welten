import { RANGE_TOLERANCE, type TargetRange } from "./costEngine";

/**
 * Cardmarket-Verweise und die Ampel gegen die Zielspanne. Preise kommen aus dem Cardmarket-Preisführer (`market/*`), nicht von Hand
 * eingetragen; ein Provider-Interface gibt es nicht mehr (nie benutzt).
 */

/**
 * Baut den harten Cardmarket-Produkt-URL-Parametersatz (KONZEPT §7.1): nur
 * deutsche Karten/Verkaeufer, Mindestzustand NM, Menge = Pack-Groesse. `base`
 * ist die vom Nutzer/Chris angegebene Produkt-URL-Basis (Set + Kartenname).
 */
export function buildCardmarketUrl(base: string, packQty: number, language: "DE" | "EN" = "DE"): string {
  const params = new URLSearchParams({
    sellerCountry: "7",
    language: language === "EN" ? "1" : "3",
    minCondition: "2",
    amount: String(Math.max(1, packQty)),
  });
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}${params.toString()}`;
}

/**
 * Cardmarket-Produktsuche als Basis-URL fuer `buildCardmarketUrl` (KONZEPT §7.1):
 * Chris pflegt keine Produkt-Slug-Datenbank, daher verlinkt die App auf die
 * Cardmarket-SUCHE mit Name/Set-Code als `searchString` -- Chris klickt sich
 * von dort zum exakten Produkt durch. Die harten DE/DE-Parameter gelten auch
 * fuer die Suchergebnisliste.
 */
export function buildCardmarketSearchUrl(
  nameOrSetCode: string,
  packQty: number,
  opts: { game?: "YuGiOh" | "Pokemon"; language?: "DE" | "EN" } = {}
): string {
  const base = `https://www.cardmarket.com/de/${opts.game ?? "YuGiOh"}/Products/Search?searchString=${encodeURIComponent(nameOrSetCode)}`;
  return buildCardmarketUrl(base, packQty, opts.language ?? "DE");
}

export type MarketStatus = "zu_guenstig" | "im_korridor" | "zu_teuer";

/** Ampel gegen die Zielspanne (25 % bis 33 % Deckungsbeitrag, siehe costEngine.computeTargetRange). */
export function classifyAgainstRange(ownVk: number, range: TargetRange): MarketStatus {
  if (!(ownVk > 0)) return "im_korridor";
  if (ownVk < range.min * (1 - RANGE_TOLERANCE)) return "zu_guenstig";
  if (ownVk > range.opt * (1 + RANGE_TOLERANCE)) return "zu_teuer";
  return "im_korridor";
}
