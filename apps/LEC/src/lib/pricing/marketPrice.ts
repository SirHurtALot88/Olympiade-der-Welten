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
 * Cardmarket-Produktsuche (KONZEPT §7.1): Chris pflegt keine Produkt-Slug-Datenbank, daher verlinkt die App auf die
 * Cardmarket-SUCHE mit Name/Set-Code als `searchString`.
 * WICHTIG (13.12.): NUR `searchString` (+ `category=-1`, wie das Suchformular). Die Verkaeufer-/Sprach-/Zustandsfilter
 * (sellerCountry, language, minCondition, amount) gehoeren zu Angebotslisten von Produktseiten; auf der Suchseite lieferten
 * sie "Keine Ergebnisse", bis Chris im Formular erneut auf Suchen drueckte (das Formular schickt sie nicht mit).
 * Die harten Filter gelten weiter fuer Direktlinks auf Produktseiten (`buildCardmarketUrl`).
 */
export function buildCardmarketSearchUrl(
  nameOrSetCode: string,
  _packQty: number,
  opts: { game?: "YuGiOh" | "Pokemon"; language?: "DE" | "EN" } = {}
): string {
  return `https://www.cardmarket.com/de/${opts.game ?? "YuGiOh"}/Products/Search?category=-1&searchString=${encodeURIComponent(nameOrSetCode)}`;
}

export type MarketStatus = "zu_guenstig" | "im_korridor" | "zu_teuer";

/** Ampel gegen die Zielspanne (25 % bis 33 % Deckungsbeitrag, siehe costEngine.computeTargetRange). */
export function classifyAgainstRange(ownVk: number, range: TargetRange): MarketStatus {
  if (!(ownVk > 0)) return "im_korridor";
  if (ownVk < range.min * (1 - RANGE_TOLERANCE)) return "zu_guenstig";
  if (ownVk > range.opt * (1 + RANGE_TOLERANCE)) return "zu_teuer";
  return "im_korridor";
}
